import express from 'express';
import * as orderController from '../controllers/orderController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { orderLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Public: Buat pesanan baru oleh pelanggan (dengan anti-spam rate limiter)
router.post('/', orderLimiter, orderController.createOrder);

// Protected: Ambil daftar antrean pesanan (Kasir / Admin / Owner)
router.get('/', requireAuth, requireRole('owner', 'admin', 'staff'), orderController.getOrders);

// Protected: Ambil detail spesifik pesanan (Kasir / Admin / Owner)
router.get('/:id', requireAuth, requireRole('owner', 'admin', 'staff'), orderController.getOrderById);

// Protected: Update status pesanan (PENDING -> PAID -> COMPLETED / CANCELLED)
router.patch(
  '/:id/status',
  requireAuth,
  requireRole('owner', 'admin', 'staff'),
  orderController.updateOrderStatus
);

// Protected: Upload / perbarui bukti pembayaran oleh staf
router.post(
  '/:id/payment-proof',
  requireAuth,
  requireRole('owner', 'admin', 'staff'),
  orderController.uploadPaymentProof
);

export default router;