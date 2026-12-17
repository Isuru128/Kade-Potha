import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from './ApiError.js';

const getJwtSecret = () => {
  if (!env.jwtSecret) {
    console.error('[Config] JWT_SECRET is not configured on the server.');
    throw new ApiError(
      500,
      'Sign-in service is temporarily unavailable. Please try again later.'
    );
  }
  return env.jwtSecret;
};

export const signToken = (payload, options = {}) => {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: env.jwtExpiresIn,
    ...options,
  });
};

export const verifyToken = (token) => {
  return jwt.verify(token, getJwtSecret());
};
