import express from 'express';
import * as orderController from '../controllers/orderController.js';

const router = express.Router();

// Buat pesanan baru oleh pelanggan
router.post('/', orderController.createOrder);

// Ambil daftar antrean pesanan (Kasir / Admin)
router.get('/', orderController.getOrders);

// Ambil detail spesifik pesanan
router.get('/:id', orderController.getOrderById);

// Update status pesanan (PENDING -> PAID -> COMPLETED)
router.patch('/:id/status', orderController.updateOrderStatus);

// Upload / simpan bukti pembayaran
router.post('/:id/payment-proof', orderController.uploadPaymentProof);

export default router;