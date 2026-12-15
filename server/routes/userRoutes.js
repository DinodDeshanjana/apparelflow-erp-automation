import express from 'express';
import {
  getUsers,
  updateUserApproval,
  updateUserRole,
  deleteUser,
} from '../controllers/userController.js';
import { protect, requireSuperAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, requireSuperAdmin);

router.get('/', getUsers);
router.patch('/:id/approval', updateUserApproval);
router.patch('/:id/role', updateUserRole);
router.delete('/:id', deleteUser);

export default router;
