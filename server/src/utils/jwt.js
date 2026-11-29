import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from './ApiError.js';

const getJwtSecret = () => {
  if (!env.jwtSecret) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server');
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
