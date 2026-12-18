import express from 'express';
import {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getLeaves,
  getLeaveById,
  createLeave,
  updateLeave,
  reviewLeave,
  deleteLeave,
} from '../controllers/hrmController.js';

const router = express.Router();

router.route('/employees').get(getEmployees).post(createEmployee);
router
  .route('/employees/:id')
  .get(getEmployeeById)
  .put(updateEmployee)
  .patch(updateEmployee)
  .delete(deleteEmployee);

router.route('/leaves').get(getLeaves).post(createLeave);
router.route('/leaves/:id').get(getLeaveById).put(updateLeave).patch(updateLeave).delete(deleteLeave);
router.route('/leaves/:id/review').patch(reviewLeave);

export default router;
