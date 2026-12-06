import { Router } from 'express';
import { getReportSummary } from '../controllers/reportController.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

// Protected: Khusus Owner yang dapat melihat laporan omset
router.get('/summary', requireAuth, requireRole('owner'), getReportSummary);

export default router;
