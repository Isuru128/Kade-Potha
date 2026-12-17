import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';
import { verifyGoogleCredentials } from './googleAuth.service.js';

const buildAuthResponse = (user) => {
  const token = signToken({
    sub: user._id.toString(),
    role: user.role,
  });

  return {
    user: user.toJSON(),
    token,
  };
};

export const registerUser = async ({ name, email, phone, password }) => {
  const normalizedEmail = email?.trim().toLowerCase() || undefined;
  const normalizedPhone = phone?.trim() || undefined;

  const existingConditions = [];
  if (normalizedEmail) existingConditions.push({ email: normalizedEmail });
  if (normalizedPhone) existingConditions.push({ phone: normalizedPhone });

  const existingUser = await User.findOne({ $or: existingConditions });
  if (existingUser) {
    if (normalizedEmail && existingUser.email === normalizedEmail) {
      throw new ApiError(409, 'This email is already registered. Please sign in instead.');
    }
    throw new ApiError(409, 'This phone number is already registered. Please sign in instead.');
  }

  const user = await User.create({
    name: name.trim(),
    ...(normalizedEmail && { email: normalizedEmail }),
    ...(normalizedPhone && { phone: normalizedPhone }),
    password,
    authProvider: 'local',
  });

  return buildAuthResponse(user);
};

export const loginUser = async ({ identifier, email, phone, password }) => {
  const loginValue = (identifier || email || phone || '').trim();
  const isEmail = loginValue.includes('@');

  const query = isEmail
    ? { email: loginValue.toLowerCase() }
    : { phone: loginValue };

  const user = await User.findOne(query).select('+password');
  if (!user) {
    throw new ApiError(401, 'Incorrect email/phone number or password. Please check and try again.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your shop account has been deactivated. Please contact support.');
  }

  if (!user.password) {
    throw new ApiError(400, 'This account uses Google Sign-In. Please sign in with Google.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Incorrect email/phone number or password. Please check and try again.');
  }

  return buildAuthResponse(user);
};

export const authenticateWithGoogle = async ({ idToken, accessToken }) => {
  const googleProfile = await verifyGoogleCredentials({ idToken, accessToken });

  let user = await User.findOne({
    $or: [{ googleId: googleProfile.googleId }, { email: googleProfile.email }],
  }).select('+password');

  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    user = await User.create({
      name: googleProfile.name,
      email: googleProfile.email,
      googleId: googleProfile.googleId,
      avatar: googleProfile.avatar,
      authProvider: 'google',
    });
  } else {
    if (!user.isActive) {
      throw new ApiError(403, 'Your shop account has been deactivated. Please contact support.');
    }

    let shouldSave = false;

    if (!user.googleId) {
      user.googleId = googleProfile.googleId;
      user.authProvider = user.password ? 'both' : 'google';
      shouldSave = true;
    }

    if (!user.avatar && googleProfile.avatar) {
      user.avatar = googleProfile.avatar;
      shouldSave = true;
    }

    if (shouldSave) {
      await user.save();
    }
  }

  return {
    ...buildAuthResponse(user),
    isNewUser,
  };
};

export const getUserProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }
  return user;
};

export const updateUserProfile = async (userId, updates) => {
  const user = await User.findById(userId).select(
    '+googleDrive.accessToken +googleDrive.refreshToken'
  );
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }

  const previousEmail = (user.email || '').toLowerCase();

  const allowedFields = ['name', 'email', 'phone', 'shopName', 'shopAddress'];
  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      const value = typeof updates[field] === 'string' ? updates[field].trim() : updates[field];
      if ((field === 'email' || field === 'phone') && value === '') {
        user[field] = undefined;
      } else {
        user[field] = field === 'email' ? value.toLowerCase() : value;
      }
    }
  }

  if (!user.email && !user.phone) {
    throw new ApiError(400, 'Please keep at least an email address or a phone number on your shop account.');
  }

  const nextEmail = (user.email || '').toLowerCase();
  if (
    previousEmail !== nextEmail &&
    user.googleDrive?.connected &&
    user.googleDrive.email &&
    user.googleDrive.email.toLowerCase() !== nextEmail
  ) {
    user.googleDrive = {
      connected: false,
      email: '',
      folderId: '',
      accessToken: '',
      refreshToken: '',
      tokenExpiry: null,
      connectedAt: null,
      lastBackupAt: user.googleDrive?.lastBackupAt || null,
      promptDismissed: Boolean(user.googleDrive?.promptDismissed),
    };
  }

  await user.save();
  return user;
};

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new ApiError(404, 'Your shop account could not be found. Please sign in again.');
  }

  if (user.password) {
    if (!currentPassword) {
      throw new ApiError(400, 'Please enter your current password.');
    }
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(401, 'Your current password is incorrect. Please try again.');
    }
  }

  user.password = newPassword;
  if (user.googleId) {
    user.authProvider = 'both';
  }
  await user.save();
};
