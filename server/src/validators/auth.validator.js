import ApiError from '../utils/ApiError.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const PHONE_REGEX = /^0\d{9}$/;

export const validateRegister = (req, _res, next) => {
  const { name, email, phone, password } = req.body || {};
  const errors = [];

  if (!name || typeof name !== 'string' || !name.trim()) {
    errors.push('Please enter the shop owner name.');
  }

  if (!email && !phone) {
    errors.push('Please enter an email address or a 10-digit phone number.');
  }

  if (email && !EMAIL_REGEX.test(String(email).trim())) {
    errors.push('Please enter a valid email address.');
  }

  if (phone && !PHONE_REGEX.test(String(phone).trim())) {
    errors.push('Please enter a valid 10-digit phone number starting with 0 (e.g. 0771234567).');
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long.');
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
    errors.push('Please enter your email or phone number.');
  }

  if (!password || typeof password !== 'string') {
    errors.push('Please enter your password.');
  }

  if (errors.length > 0) {
    return next(new ApiError(400, errors[0], errors));
  }

  next();
};

export const validateGoogleAuth = (req, _res, next) => {
  const { idToken, accessToken } = req.body || {};

  if (!idToken && !accessToken) {
    return next(new ApiError(400, 'Google Sign-In could not be completed. Please try again.'));
  }

  next();
};

export const validateChangePassword = (req, _res, next) => {
  const { newPassword } = req.body || {};

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    return next(new ApiError(400, 'New password must be at least 6 characters long.'));
  }

  next();
};

export const validateGoogleDriveConnect = (req, _res, next) => {
  const { accessToken, code } = req.body || {};

  if (!accessToken && !code) {
    return next(
      new ApiError(400, 'Google Drive connection could not be completed. Please try again.')
    );
  }

  next();
};
