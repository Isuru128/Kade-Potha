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

export const registerUser = async ({ name, email, phone, password, shopName, shopAddress }) => {
  const normalizedEmail = email?.trim().toLowerCase() || undefined;
  const normalizedPhone = phone?.trim() || undefined;

  const existingConditions = [];
  if (normalizedEmail) existingConditions.push({ email: normalizedEmail });
  if (normalizedPhone) existingConditions.push({ phone: normalizedPhone });

  const existingUser = await User.findOne({ $or: existingConditions });
  if (existingUser) {
    if (normalizedEmail && existingUser.email === normalizedEmail) {
      throw new ApiError(409, 'An account with this email already exists');
    }
    throw new ApiError(409, 'An account with this phone number already exists');
  }

  const user = await User.create({
    name: name.trim(),
    ...(normalizedEmail && { email: normalizedEmail }),
    ...(normalizedPhone && { phone: normalizedPhone }),
    password,
    authProvider: 'local',
    shopName: shopName?.trim() || '',
    shopAddress: shopAddress?.trim() || '',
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
    throw new ApiError(401, 'Invalid credentials');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated');
  }

  if (!user.password) {
    throw new ApiError(400, 'This account uses Google Sign-In. Please sign in with Google.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid credentials');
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
      throw new ApiError(403, 'Account is deactivated');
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
    throw new ApiError(404, 'User not found');
  }
  return user;
};

export const updateUserProfile = async (userId, updates) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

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
    throw new ApiError(400, 'Account must have at least an email or a phone number');
  }

  await user.save();
  return user;
};

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (user.password) {
    if (!currentPassword) {
      throw new ApiError(400, 'Current password is required');
    }
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(401, 'Current password is incorrect');
    }
  }

  user.password = newPassword;
  if (user.googleId) {
    user.authProvider = 'both';
  }
  await user.save();
};
