import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';
import * as googleDriveService from '../services/googleDrive.service.js';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerUser(req.body);
  res.status(201).json(new ApiResponse(201, result, 'User registered successfully'));
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json(new ApiResponse(200, result, 'Logged in successfully'));
});

export const googleAuth = asyncHandler(async (req, res) => {
  const result = await authService.authenticateWithGoogle(req.body);
  const statusCode = result.isNewUser ? 201 : 200;
  const message = result.isNewUser
    ? 'Registered and signed in with Google'
    : 'Signed in with Google';

  res.status(statusCode).json(new ApiResponse(statusCode, result, message));
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getUserProfile(req.user._id);
  res.status(200).json(new ApiResponse(200, { user }, 'Profile fetched successfully'));
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateUserProfile(req.user._id, req.body);
  res.status(200).json(new ApiResponse(200, { user }, 'Profile updated successfully'));
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changeUserPassword(req.user._id, req.body);
  res.status(200).json(new ApiResponse(200, null, 'Password updated successfully'));
});

export const connectGoogleDrive = asyncHandler(async (req, res) => {
  const result = await googleDriveService.connectGoogleDrive(req.user._id, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Google Drive backup connected successfully'));
});

export const getGoogleDriveStatus = asyncHandler(async (req, res) => {
  const drive = await googleDriveService.getGoogleDriveStatus(req.user._id);
  res
    .status(200)
    .json(new ApiResponse(200, { drive }, 'Google Drive status fetched successfully'));
});

export const backupToGoogleDrive = asyncHandler(async (req, res) => {
  const result = await googleDriveService.backupToGoogleDrive(req.user._id, req.body);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Shop data backed up to Google Drive'));
});

export const disconnectGoogleDrive = asyncHandler(async (req, res) => {
  const result = await googleDriveService.disconnectGoogleDrive(req.user._id);
  res
    .status(200)
    .json(new ApiResponse(200, result, 'Google Drive backup disconnected'));
});

export const dismissGoogleDrivePrompt = asyncHandler(async (req, res) => {
  const result = await googleDriveService.dismissGoogleDrivePrompt(req.user._id);
  res.status(200).json(new ApiResponse(200, result, 'Google Drive prompt dismissed'));
});
