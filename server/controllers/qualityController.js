import QualityInspection from '../models/QualityInspection.js';
import ProductionOrder from '../models/ProductionOrder.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';
import { emitQualityRejectionAlert } from '../services/automationService.js';

export const getInspections = asyncHandler(async (req, res) => {
  const { search, reviewStatus } = req.query;
  const filter = {};

  if (reviewStatus && reviewStatus !== 'All') {
    filter.reviewStatus = reviewStatus;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { inspectionId: regex },
      { productionOrderId: regex },
      { productName: regex },
      { inspector: regex },
    ];
  }

  const inspections = await QualityInspection.find(filter)
    .populate('productionOrder', 'productionOrderId orderQuantity productionStatus finishedGoodsPosted')
    .sort({ inspectionDate: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    count: inspections.length,
    data: inspections,
  });
});

export const getInspectionById = asyncHandler(async (req, res) => {
  const inspection = await QualityInspection.findById(req.params.id).populate('productionOrder');
  if (!inspection) {
    throw new ApiError(404, 'Quality inspection not found');
  }

  res.status(200).json({
    success: true,
    data: inspection,
  });
});

export const createInspection = asyncHandler(async (req, res) => {
  const {
    inspectionId,
    productionOrder: productionOrderMongoId,
    inspectedQuantity,
    passedQuantity,
    rejectedQuantity,
    defectDescription = '',
    inspectionDate,
    inspector,
  } = req.body;

  const order = await ProductionOrder.findById(productionOrderMongoId);
  if (!order) {
    throw new ApiError(404, 'Referenced production order not found');
  }

  if (order.productionStatus === 'Cancelled') {
    throw new ApiError(400, 'Cannot inspect a cancelled production order');
  }

  const inspected = Number(inspectedQuantity);
  const passed = Number(passedQuantity);
  const rejected = Number(rejectedQuantity);

  if (!Number.isFinite(inspected) || inspected < 1) {
    throw new ApiError(400, 'Inspected quantity must be at least 1');
  }

  if (passed + rejected !== inspected) {
    throw new ApiError(400, 'Passed Quantity + Rejected Quantity must equal Inspected Quantity');
  }

  if (inspected > order.orderQuantity) {
    throw new ApiError(
      400,
      `Inspected quantity (${inspected}) cannot exceed production order quantity (${order.orderQuantity})`
    );
  }

  const flaggedForReview = rejected > 0;
  const reviewStatus = flaggedForReview ? 'Flagged for Review' : 'Approved';

  const inspection = await QualityInspection.create({
    inspectionId: inspectionId || generateCode('QC'),
    productionOrder: order._id,
    productionOrderId: order.productionOrderId,
    productName: order.productName,
    inspectedQuantity: inspected,
    passedQuantity: passed,
    rejectedQuantity: rejected,
    defectDescription,
    inspectionDate: inspectionDate || new Date(),
    inspector,
    flaggedForReview,
    reviewStatus,
  });

  if (['Pending', 'Materials Issued', 'In Progress'].includes(order.productionStatus)) {
    order.productionStatus = 'Quality Inspection';
    await order.save();
  }

  if (flaggedForReview) {
    await emitQualityRejectionAlert(inspection).catch(() => {});
  }

  res.status(201).json({
    success: true,
    message: flaggedForReview
      ? 'Quality inspection recorded and flagged for review due to rejected garments'
      : 'Quality inspection recorded and approved',
    data: inspection,
  });
});

export const updateInspectionReviewStatus = asyncHandler(async (req, res) => {
  const { reviewStatus, defectDescription } = req.body;
  const allowed = ['Approved', 'Flagged for Review', 'Reviewed'];
  if (!allowed.includes(reviewStatus)) {
    throw new ApiError(400, `Invalid review status: ${reviewStatus}`);
  }

  const inspection = await QualityInspection.findById(req.params.id);
  if (!inspection) {
    throw new ApiError(404, 'Quality inspection not found');
  }

  inspection.reviewStatus = reviewStatus;
  if (defectDescription !== undefined) {
    inspection.defectDescription = defectDescription;
  }
  await inspection.save();

  res.status(200).json({
    success: true,
    message: 'Inspection review status updated',
    data: inspection,
  });
});
