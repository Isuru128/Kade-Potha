import { OAuth2Client } from 'google-auth-library';
import env from '../config/env.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import Bill from '../models/Bill.js';
import Supplier from '../models/Supplier.js';
import ProductBatch from '../models/ProductBatch.js';
import StockMovement from '../models/StockMovement.js';
import ProductPriceChange from '../models/ProductPriceChange.js';
import ApiError from '../utils/ApiError.js';

const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const BACKUP_FOLDER_NAME = 'Kade Potha Backups';

const createOAuthClient = (redirectUri) => {
  const { webClientId, clientSecret, clientIds } = env.google;
  if (clientIds.length === 0) {
    console.error('[Config] Google OAuth client IDs are not configured on the server.');
    throw new ApiError(
      500,
      'Google Drive backup is temporarily unavailable. Please try again later.'
    );
  }
  return new OAuth2Client(
    webClientId || clientIds[0],
    clientSecret || undefined,
    redirectUri || undefined
  );
};

const formatDriveStatus = (drive = {}) => ({
  connected: Boolean(drive.connected),
  email: drive.email || '',
  folderId: drive.folderId || '',
  connectedAt: drive.connectedAt || null,
  lastBackupAt: drive.lastBackupAt || null,
  promptDismissed: Boolean(drive.promptDismissed),
});

const fetchGoogleDriveUserInfo = async (accessToken) => {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new ApiError(401, 'Could not verify your Google account. Please reconnect Google Drive.');
  }

  return res.json();
};

const ensureBackupFolder = async (accessToken) => {
  const query = encodeURIComponent(
    `name='${BACKUP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&spaces=drive`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!searchRes.ok) {
    throw new ApiError(502, 'Could not open Google Drive. Please reconnect and allow backup permission.');
  }

  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });

  if (!createRes.ok) {
    throw new ApiError(502, 'Could not create the Kade Potha Backups folder in Google Drive. Please try again.');
  }

  const created = await createRes.json();
  return created.id;
};

const resolveValidAccessToken = async (user, providedAccessToken) => {
  if (providedAccessToken) {
    return providedAccessToken;
  }

  const drive = user.googleDrive || {};
  const isNotExpired =
    drive.accessToken &&
    (!drive.tokenExpiry || new Date(drive.tokenExpiry).getTime() > Date.now() + 60_000);

  if (isNotExpired) {
    return drive.accessToken;
  }

  if (drive.refreshToken && env.google.clientSecret) {
    try {
      const client = createOAuthClient();
      client.setCredentials({ refresh_token: drive.refreshToken });
      const { credentials } = await client.refreshAccessToken();

      if (credentials?.access_token) {
        user.googleDrive.accessToken = credentials.access_token;
        user.googleDrive.tokenExpiry = credentials.expiry_date
          ? new Date(credentials.expiry_date)
          : new Date(Date.now() + 55 * 60 * 1000);
        await user.save();
        return credentials.access_token;
      }
    } catch {
      throw new ApiError(
        401,
        'Your Google Drive connection has expired. Please reconnect Google Drive backup.'
      );
    }
  }

  throw new ApiError(
    401,
    'Your Google Drive connection has expired. Please reconnect Google Drive backup.'
  );
};

export const connectGoogleDrive = async (userId, { accessToken, code, redirectUri }) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }

  let resolvedAccessToken = accessToken || '';
  let resolvedRefreshToken = user.googleDrive?.refreshToken || '';
  let resolvedExpiry = null;

  if (!resolvedAccessToken && code) {
    const client = createOAuthClient(redirectUri);
    try {
      const { tokens } = await client.getToken(code);
      resolvedAccessToken = tokens.access_token || '';
      if (tokens.refresh_token) {
        resolvedRefreshToken = tokens.refresh_token;
      }
      if (tokens.expiry_date) {
        resolvedExpiry = new Date(tokens.expiry_date);
      }
    } catch {
      throw new ApiError(401, 'Could not connect to Google Drive. Please try connecting again.');
    }
  }

  if (!resolvedAccessToken) {
    throw new ApiError(400, 'Google Drive connection could not be completed. Please try again.');
  }

  const client = createOAuthClient();
  let tokenInfo;
  try {
    tokenInfo = await client.getTokenInfo(resolvedAccessToken);
  } catch {
    throw new ApiError(401, 'Your Google Drive connection has expired. Please reconnect Google Drive.');
  }

  const scopes = tokenInfo.scopes || [];
  if (!scopes.includes(DRIVE_FILE_SCOPE)) {
    throw new ApiError(
      403,
      'Google Drive backup permission was not allowed. Please allow access so your shop data can be backed up.'
    );
  }

  if (tokenInfo.expiry_date && !resolvedExpiry) {
    resolvedExpiry = new Date(tokenInfo.expiry_date);
  }
  if (!resolvedExpiry) {
    resolvedExpiry = new Date(Date.now() + 55 * 60 * 1000);
  }

  const profile = await fetchGoogleDriveUserInfo(resolvedAccessToken);
  const driveEmail = (profile.email || tokenInfo.email || '').toLowerCase();

  if (user.email && driveEmail && user.email !== driveEmail) {
    throw new ApiError(
      400,
      `Please select your account-linked email (${user.email}) for Google Drive backup.`
    );
  }

  if (!user.email && driveEmail) {
    const emailTaken = await User.findOne({ email: driveEmail, _id: { $ne: user._id } });
    if (emailTaken) {
      throw new ApiError(
        409,
        'This Google account email is already linked to another shop account. Please choose your own Google account.'
      );
    }
    user.email = driveEmail;
  }

  const folderId = await ensureBackupFolder(resolvedAccessToken);

  user.googleDrive = {
    connected: true,
    email: driveEmail || user.email || '',
    folderId,
    accessToken: resolvedAccessToken,
    refreshToken: resolvedRefreshToken,
    tokenExpiry: resolvedExpiry,
    connectedAt: new Date(),
    lastBackupAt: user.googleDrive?.lastBackupAt || null,
    promptDismissed: true,
  };

  await user.save();

  return {
    drive: formatDriveStatus(user.googleDrive),
    user: user.toJSON(),
  };
};

export const getGoogleDriveStatus = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }
  return formatDriveStatus(user.googleDrive);
};

const buildShopBackupSnapshot = async (ownerId, extraSnapshot = {}) => {
  const [products, bills, suppliers, batches, stockMovements, priceChanges] =
    await Promise.all([
      Product.find({ owner: ownerId }).sort({ createdAt: 1 }).lean(),
      Bill.find({ owner: ownerId }).sort({ createdAt: -1 }).lean(),
      Supplier.find({ owner: ownerId }).sort({ name: 1 }).lean(),
      ProductBatch.find({ owner: ownerId }).sort({ receivedAt: 1 }).lean(),
      StockMovement.find({ owner: ownerId }).sort({ createdAt: -1 }).lean(),
      ProductPriceChange.find({ owner: ownerId }).sort({ createdAt: -1 }).lean(),
    ]);

  const summary = {
    products: products.length,
    bills: bills.length,
    suppliers: suppliers.length,
    batches: batches.length,
    stockMovements: stockMovements.length,
    priceChanges: priceChanges.length,
  };

  return {
    summary,
    data: {
      ...(extraSnapshot && typeof extraSnapshot === 'object' ? extraSnapshot : {}),
      products,
      bills,
      suppliers,
      batches,
      stockMovements,
      priceChanges,
    },
  };
};

const uploadBackupFile = async ({ validToken, folderId, fileName, backupPayload }) => {
  const boundary = 'kade_potha_backup_boundary';
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType: 'application/json',
  });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    metadata,
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    JSON.stringify(backupPayload, null, 2),
    `--${boundary}--`,
  ].join('\r\n');

  return fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${validToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
};

export const backupToGoogleDrive = async (userId, { accessToken, snapshot = {} } = {}) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }

  if (!user.googleDrive?.connected) {
    throw new ApiError(400, 'Google Drive backup is not connected yet. Connect it first to back up your shop data.');
  }

  if (
    user.email &&
    user.googleDrive.email &&
    user.email.toLowerCase() !== user.googleDrive.email.toLowerCase()
  ) {
    throw new ApiError(
      400,
      `Your account email changed to ${user.email}. Please reconnect Google Drive backup with that email.`
    );
  }

  const validToken = await resolveValidAccessToken(user, accessToken);
  let folderId = user.googleDrive.folderId || (await ensureBackupFolder(validToken));

  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-');
  const fileName = `kade-potha-backup-${timestamp}.json`;

  const { summary, data } = await buildShopBackupSnapshot(user._id, snapshot);

  const backupPayload = {
    app: 'Kade Potha',
    version: '1.0.0',
    exportedAt: now.toISOString(),
    shop: {
      ownerName: user.name,
      email: user.email || '',
      phone: user.phone || '',
      shopName: user.shopName || '',
      shopAddress: user.shopAddress || '',
    },
    summary,
    data,
  };

  let uploadRes = await uploadBackupFile({
    validToken,
    folderId,
    fileName,
    backupPayload,
  });

  // If the previously saved backup folder was manually deleted in Drive, recreate it and retry once
  if (uploadRes.status === 404) {
    folderId = await ensureBackupFolder(validToken);
    uploadRes = await uploadBackupFile({
      validToken,
      folderId,
      fileName,
      backupPayload,
    });
  }

  if (!uploadRes.ok) {
    throw new ApiError(
      uploadRes.status === 401 ? 401 : 502,
      uploadRes.status === 401
        ? 'Your Google Drive connection expired. Please reconnect Google Drive backup.'
        : 'Could not save the backup to Google Drive. Please check your internet and try again.'
    );
  }

  const uploaded = await uploadRes.json();

  user.googleDrive.folderId = folderId;
  user.googleDrive.lastBackupAt = now;
  await user.save();

  return {
    fileId: uploaded.id,
    fileName: uploaded.name,
    lastBackupAt: now,
    summary,
    drive: formatDriveStatus(user.googleDrive),
  };
};

export const disconnectGoogleDrive = async (userId) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }

  user.googleDrive = {
    connected: false,
    email: '',
    folderId: '',
    accessToken: '',
    refreshToken: '',
    tokenExpiry: null,
    connectedAt: null,
    lastBackupAt: user.googleDrive?.lastBackupAt || null,
    promptDismissed: true,
  };

  await user.save();

  return {
    drive: formatDriveStatus(user.googleDrive),
    user: user.toJSON(),
  };
};

export const dismissGoogleDrivePrompt = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }

  if (!user.googleDrive) {
    user.googleDrive = {};
  }
  user.googleDrive.promptDismissed = true;
  await user.save();

  return {
    drive: formatDriveStatus(user.googleDrive),
    user: user.toJSON(),
  };
};
