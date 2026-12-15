import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';

export const getJwtSecret = () =>
  process.env.JWT_SECRET || 'apparelflow_erp_fallback_secret';

export const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required. Please log in.');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token is missing.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    throw new ApiError(401, 'Invalid or expired session token.');
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    throw new ApiError(401, 'User account no longer exists.');
  }

  if (user.approvalStatus !== 'Approved') {
    throw new ApiError(403, 'Account is not approved for access.');
  }

  req.user = user;
  next();
});

export const requireSuperAdmin = (req, _res, next) => {
  if (!req.user || req.user.role !== 'Super Admin') {
    return next(new ApiError(403, 'Access denied. Super Admin privileges required.'));
  }
  next();
};
