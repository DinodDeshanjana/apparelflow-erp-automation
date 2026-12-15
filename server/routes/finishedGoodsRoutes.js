import express from 'express';
import {
  getFinishedGoods,
  getFinishedGoodById,
  createFinishedGood,
  updateFinishedGood,
} from '../controllers/finishedGoodsController.js';

const router = express.Router();

router.route('/').get(getFinishedGoods).post(createFinishedGood);
router.route('/:id').get(getFinishedGoodById).put(updateFinishedGood);

export default router;
