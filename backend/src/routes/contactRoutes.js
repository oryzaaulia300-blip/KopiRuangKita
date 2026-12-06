import { Router } from 'express';
import {
  createContact,
  getAllContacts,
  updateContactStatus,
  deleteContact,
} from '../controllers/contactController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

// Public: Kirim pesan dari halaman Hubungi Kami
router.post('/', createContact);

// Protected: Hanya Owner dan Staff yang boleh melihat pesan masuk (Admin ditolak)
router.get('/', requireAuth, requireRole('owner', 'staff'), getAllContacts);

// Protected: Owner dan Staff dapat menandai pesan sudah dibaca
router.patch(
  '/:id/status',
  requireAuth,
  requireRole('owner', 'staff'),
  updateContactStatus
);

// Protected: Khusus Owner yang boleh menghapus pesan
router.delete('/:id', requireAuth, requireRole('owner'), deleteContact);

export default router;