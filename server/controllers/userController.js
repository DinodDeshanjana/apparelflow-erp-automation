import User, { USER_ROLES, APPROVAL_STATUSES } from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';

export const getUsers = asyncHandler(async (req, res) => {
  const { search, approvalStatus } = req.query;
  const filter = {};

  if (approvalStatus && approvalStatus !== 'All') {
    filter.approvalStatus = approvalStatus;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { department: regex }, { role: regex }];
  }

  const users = await User.find(filter).select('-password').sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: users.length,
    data: users,
  });
});

export const updateUserApproval = asyncHandler(async (req, res) => {
  const { approvalStatus } = req.body;
  if (!APPROVAL_STATUSES.includes(approvalStatus)) {
    throw new ApiError(400, `Invalid approval status: ${approvalStatus}`);
  }

  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (String(user._id) === String(req.user._id) && approvalStatus !== 'Approved') {
    throw new ApiError(400, 'You cannot revoke your own Super Admin approval');
  }

  user.approvalStatus = approvalStatus;
  if (approvalStatus === 'Approved') {
    user.approvedBy = req.user.name;
    user.approvedAt = new Date();
  }
  await user.save();

  res.status(200).json({
    success: true,
    message: `User ${user.name} marked as ${approvalStatus}`,
    data: user,
  });
});

export const updateUserRole = asyncHandler(async (req, res) => {
  const { role, department } = req.body;
  if (role && !USER_ROLES.includes(role)) {
    throw new ApiError(400, `Invalid role: ${role}`);
  }

  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (String(user._id) === String(req.user._id) && role && role !== 'Super Admin') {
    throw new ApiError(400, 'You cannot downgrade your own Super Admin role');
  }

  if (role) user.role = role;
  if (department !== undefined) user.department = department;
  await user.save();

  res.status(200).json({
    success: true,
    message: `Updated user ${user.name}`,
    data: user,
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot delete your own active account');
  }

  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  res.status(200).json({
    success: true,
    message: `Deleted user ${user.name}`,
  });
});
