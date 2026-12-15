import express from 'express';
import {
  getInspections,
  getInspectionById,
  createInspection,
  updateInspectionReviewStatus,
} from '../controllers/qualityController.js';

const router = express.Router();

router.route('/').get(getInspections).post(createInspection);
router.get('/:id', getInspectionById);
router.patch('/:id/review', updateInspectionReviewStatus);

export default router;
