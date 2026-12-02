import ApiError from '../utils/ApiError.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PHONE_REGEX = /^0\d{9}$/;

export const validateRegister = (req, _res, next) => {
  const { name, email, phone, password } = req.body || {};
  const errors = [];

  if (!name || typeof name !== 'string' || !name.trim()) {
    errors.push('Name is required');
  }

  if (!email && !phone) {
    errors.push('Either email or a 10-digit phone number is required');
  }

  if (email && !EMAIL_REGEX.test(String(email).trim())) {
    errors.push('Invalid email address');
  }

  if (phone && !PHONE_REGEX.test(String(phone).trim())) {
    errors.push('Phone number must be a valid 10-digit Sri Lankan number (e.g. 0771234567)');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

export const validateLogin = (req, _res, next) => {
  const { identifier, email, phone, password } = req.body || {};
  const errors = [];

  if (!identifier && !email && !phone) {
    errors.push('Email or phone number is required');
  }

  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

export const validateGoogleAuth = (req, _res, next) => {
  const { idToken, accessToken } = req.body || {};

  if (!idToken && !accessToken) {
    return next(new ApiError(400, 'Google idToken or accessToken is required'));
  }

  next();
};

export const validateChangePassword = (req, _res, next) => {
  const { newPassword } = req.body || {};

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    return next(new ApiError(400, 'New password must be at least 6 characters'));
  }

  next();
};

export const validateGoogleDriveConnect = (req, _res, next) => {
  const { accessToken, code } = req.body || {};

  if (!accessToken && !code) {
    return next(
      new ApiError(400, 'Google Drive accessToken or authorization code is required')
    );
  }

  next();
};
