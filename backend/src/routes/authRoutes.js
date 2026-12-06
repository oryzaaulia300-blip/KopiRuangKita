import { Router } from 'express';
import {
  login,
  getMe,
  register,
  getManageableUsers,
  changePassword
} from '../controllers/authController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { loginLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Public login endpoint (dengan proteksi anti brute-force)
router.post('/login', loginLimiter, login);

// Protected: Get current user info
router.get('/me', requireAuth, getMe);

// Protected: Register new staff/admin (Owner or Admin only)
router.post('/register', requireAuth, requireRole('owner', 'admin'), register);

// Protected: Daftar akun yang bisa diganti sandinya (Owner & Admin only)
router.get('/users', requireAuth, requireRole('owner', 'admin'), getManageableUsers);

// Protected: Ganti password (Owner & Admin only)
router.patch('/change-password', requireAuth, requireRole('owner', 'admin'), changePassword);

export default router;
