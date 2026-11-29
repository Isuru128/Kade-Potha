import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { isDBConnected } from '../config/db.js';

export const getHealth = asyncHandler(async (_req, res) => {
  const payload = {
    status: 'ok',
    app: 'Kade Potha API',
    dbConnected: isDBConnected(),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };

  res.status(200).json(new ApiResponse(200, payload, 'Server is healthy'));
});
