import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { getJwtSecret } from '../middleware/authMiddleware.js';

const signToken = (userId) =>
  jwt.sign({ id: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  department: user.department,
  approvalStatus: user.approvalStatus,
  approvedBy: user.approvedBy,
  approvedAt: user.approvedAt,
  createdAt: user.createdAt,
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, department } = req.body;

  if (!name || !email || !password) {
    throw new ApiError(400, 'Name, email, and password are required');
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  // Self-registered accounts cannot assign themselves Super Admin and start as Pending
  const requestedRole = role === 'Super Admin' ? 'Admin' : role || 'Production Manager';

  const user = await User.create({
    name,
    email,
    password,
    role: requestedRole,
    department: department || 'Operations',
    approvalStatus: 'Pending',
  });

  res.status(201).json({
    success: true,
    message: 'Account created and awaiting Super Admin approval before login.',
    data: {
      requiresApproval: true,
      user: sanitizeUser(user),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, 'Please provide both email and password');
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  if (user.approvalStatus === 'Pending') {
    throw new ApiError(
      403,
      'Your account is pending Super Admin approval. Please wait until an administrator approves your access.'
    );
  }

  if (user.approvalStatus === 'Rejected') {
    throw new ApiError(
      403,
      'Your account registration was rejected by the Super Admin.'
    );
  }

  const token = signToken(user._id);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: req.user,
  });
});
