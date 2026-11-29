import { Router } from 'express';
import {
  register,
  login,
  googleAuth,
  getMe,
  updateMe,
  changePassword,
} from '../controllers/auth.controller.js';
import { protect } from '../middlewares/auth.middleware.js';
import {
  validateRegister,
  validateLogin,
  validateGoogleAuth,
  validateChangePassword,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/google', validateGoogleAuth, googleAuth);

router.get('/me', protect, getMe);
router.put('/me', protect, updateMe);
router.put('/change-password', protect, validateChangePassword, changePassword);

export default router;
