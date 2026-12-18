import express from 'express';
import {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getFinancialSummary,
} from '../controllers/financialController.js';

const router = express.Router();

router.route('/').get(getTransactions).post(createTransaction);
router.route('/summary').get(getFinancialSummary);
router.route('/:id').get(getTransactionById).put(updateTransaction).patch(updateTransaction).delete(deleteTransaction);

export default router;
