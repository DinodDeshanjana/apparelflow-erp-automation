import express from 'express';
import {
  getDashboardSummary,
  generateAiInventoryReport,
} from '../controllers/dashboardController.js';

const router = express.Router();

router.get('/summary', getDashboardSummary);
router.post('/ai-inventory-report', generateAiInventoryReport);

export default router;
