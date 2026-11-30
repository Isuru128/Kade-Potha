import { OAuth2Client } from 'google-auth-library';
import env from '../config/env.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';

const DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const BACKUP_FOLDER_NAME = 'Kade Potha Backups';

const createOAuthClient = (redirectUri) => {
  const { webClientId, clientSecret, clientIds } = env.google;
  if (clientIds.length === 0) {
    throw new ApiError(500, 'Google OAuth client IDs are not configured on the server');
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
    throw new ApiError(401, 'Failed to verify Google account for Drive backup');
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
    throw new ApiError(502, 'Could not access Google Drive. Please grant Drive permission again.');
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
    throw new ApiError(502, 'Could not create Kade Potha Backups folder in Google Drive.');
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
    const client = createOAuthClient();
    client.setCredentials({ refresh_token: drive.refreshToken });
    const { credentials } = await client.refreshAccessToken();

    if (credentials?.access_token) {
      user.googleDrive.accessToken = credentials.access_token;
      user.googleDrive.tokenExpiry = credentials.expiry_date
        ? new Date(credentials.expiry_date)
        : new Date(Date.now() + 3500 * 1000);
      await user.save();
      return credentials.access_token;
    }
  }

  throw new ApiError(
    401,
    'Google Drive session expired. Please reconnect Google Drive backup.'
  );
};

export const connectGoogleDrive = async (userId, { accessToken, code, redirectUri }) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'User not found');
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
      throw new ApiError(401, 'Failed to exchange Google authorization code');
    }
  }

  if (!resolvedAccessToken) {
    throw new ApiError(400, 'Google Drive accessToken or authorization code is required');
  }

  const client = createOAuthClient();
  let tokenInfo;
  try {
    tokenInfo = await client.getTokenInfo(resolvedAccessToken);
  } catch {
    throw new ApiError(401, 'Invalid or expired Google Drive access token');
  }

  const scopes = tokenInfo.scopes || [];
  if (!scopes.includes(DRIVE_FILE_SCOPE)) {
    throw new ApiError(
      403,
      'Google Drive backup permission (drive.file scope) was not granted'
    );
  }

  if (tokenInfo.expiry_date && !resolvedExpiry) {
    resolvedExpiry = new Date(tokenInfo.expiry_date);
  }

  const profile = await fetchGoogleDriveUserInfo(resolvedAccessToken);
  const driveEmail = (profile.email || tokenInfo.email || '').toLowerCase();

  if (user.email && driveEmail && user.email !== driveEmail) {
    throw new ApiError(
      400,
      `Please authorize Google Drive using your registered Google account (${user.email}).`
    );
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

  if (!user.email && driveEmail) {
    const emailTaken = await User.findOne({ email: driveEmail, _id: { $ne: user._id } });
    if (!emailTaken) {
      user.email = driveEmail;
    }
  }

  await user.save();

  return {
    drive: formatDriveStatus(user.googleDrive),
    user: user.toJSON(),
  };
};

export const getGoogleDriveStatus = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return formatDriveStatus(user.googleDrive);
};

export const backupToGoogleDrive = async (userId, { accessToken, snapshot = {} } = {}) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (!user.googleDrive?.connected) {
    throw new ApiError(400, 'Google Drive backup is not connected');
  }

  const validToken = await resolveValidAccessToken(user, accessToken);
  const folderId = user.googleDrive.folderId || (await ensureBackupFolder(validToken));

  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-');
  const fileName = `kade-potha-backup-${timestamp}.json`;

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
    data: snapshot,
  };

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

  const uploadRes = await fetch(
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

  if (!uploadRes.ok) {
    throw new ApiError(
      uploadRes.status === 401 ? 401 : 502,
      uploadRes.status === 401
        ? 'Google Drive token expired. Please reconnect Google Drive backup.'
        : 'Failed to upload backup to Google Drive.'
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
    drive: formatDriveStatus(user.googleDrive),
  };
};

export const disconnectGoogleDrive = async (userId) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'User not found');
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
    throw new ApiError(404, 'User not found');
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
