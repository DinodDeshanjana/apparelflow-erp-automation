import express from 'express';
import {
  getMaterials,
  getMaterialById,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  stockInMaterial,
  stockOutMaterial,
  getInventoryTransactions,
} from '../controllers/materialController.js';

const router = express.Router();

router.get('/transactions', getInventoryTransactions);
router.route('/').get(getMaterials).post(createMaterial);
router.route('/:id').get(getMaterialById).put(updateMaterial).delete(deleteMaterial);
router.post('/:id/stock-in', stockInMaterial);
router.post('/:id/stock-out', stockOutMaterial);

export default router;
