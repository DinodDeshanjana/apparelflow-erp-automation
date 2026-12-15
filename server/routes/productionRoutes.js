import express from 'express';
import {
  getProductionOrders,
  getProductionOrderById,
  createProductionOrder,
  updateProductionOrder,
  updateProductionStatus,
  issueMaterials,
  deleteProductionOrder,
} from '../controllers/productionController.js';

const router = express.Router();

router.route('/').get(getProductionOrders).post(createProductionOrder);
router.route('/:id').get(getProductionOrderById).put(updateProductionOrder).delete(deleteProductionOrder);
router.patch('/:id/status', updateProductionStatus);
router.post('/:id/issue-materials', issueMaterials);

export default router;
