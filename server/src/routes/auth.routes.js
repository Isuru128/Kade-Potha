import { Router } from 'express';
import {
  register,
  login,
  googleAuth,
  getMe,
  updateMe,
  changePassword,
  connectGoogleDrive,
  getGoogleDriveStatus,
  backupToGoogleDrive,
  disconnectGoogleDrive,
  dismissGoogleDrivePrompt,
} from '../controllers/auth.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import {
  validateRegister,
  validateLogin,
  validateGoogleAuth,
  validateChangePassword,
  validateGoogleDriveConnect,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/google', validateGoogleAuth, googleAuth);

router.get('/me', protect, getMe);
router.put('/me', protect, updateMe);
router.put('/change-password', protect, validateChangePassword, changePassword);

router.post('/google/drive/connect', protect, validateGoogleDriveConnect, connectGoogleDrive);
router.get('/google/drive/status', protect, getGoogleDriveStatus);
router.post('/google/drive/backup', protect, backupToGoogleDrive);
router.delete('/google/drive/disconnect', protect, disconnectGoogleDrive);
router.post('/google/drive/dismiss', protect, dismissGoogleDrivePrompt);

export default router;
