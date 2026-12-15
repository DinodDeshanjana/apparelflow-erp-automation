import FinishedGood from '../models/FinishedGood.js';
import ProductionOrder from '../models/ProductionOrder.js';
import QualityInspection from '../models/QualityInspection.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';

export const getFinishedGoods = asyncHandler(async (req, res) => {
  const { search } = req.query;
  const filter = {};

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { productCode: regex },
      { productName: regex },
      { productionOrderId: regex },
      { warehouseLocation: regex },
    ];
  }

  const items = await FinishedGood.find(filter)
    .populate('productionOrder', 'productionOrderId productCategory orderQuantity productionStatus')
    .sort({ dateReceived: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    count: items.length,
    data: items,
  });
});

export const getFinishedGoodById = asyncHandler(async (req, res) => {
  const item = await FinishedGood.findById(req.params.id).populate('productionOrder');
  if (!item) {
    throw new ApiError(404, 'Finished good record not found');
  }

  res.status(200).json({
    success: true,
    data: item,
  });
});

export const createFinishedGood = asyncHandler(async (req, res) => {
  const {
    productCode,
    productionOrder: productionOrderMongoId,
    warehouseLocation = 'FG Warehouse A',
    dateReceived,
    notes = '',
  } = req.body;

  const order = await ProductionOrder.findById(productionOrderMongoId);
  if (!order) {
    throw new ApiError(404, 'Production order not found');
  }

  if (order.productionStatus === 'Cancelled') {
    throw new ApiError(400, 'Cannot add finished goods for a cancelled production order');
  }

  // Prevent duplicate finished-goods posting for the same production order
  const existing = await FinishedGood.findOne({ productionOrder: order._id });
  if (order.finishedGoodsPosted || existing) {
    throw new ApiError(
      409,
      `Finished goods have already been posted for production order ${order.productionOrderId}`
    );
  }

  // Enforce that only quality-approved quantities can be added
  const latestInspection = await QualityInspection.findOne({ productionOrder: order._id }).sort({
    createdAt: -1,
  });

  if (!latestInspection) {
    throw new ApiError(
      400,
      `No quality inspection found for ${order.productionOrderId}. Complete quality inspection first.`
    );
  }

  if (latestInspection.passedQuantity <= 0) {
    throw new ApiError(
      400,
      `Production order ${order.productionOrderId} has 0 quality-approved units.`
    );
  }

  const finishedGood = await FinishedGood.create({
    productCode: productCode || generateCode('FG'),
    productName: order.productName,
    productionOrder: order._id,
    productionOrderId: order.productionOrderId,
    availableQuantity: latestInspection.passedQuantity,
    passedQuantity: latestInspection.passedQuantity,
    warehouseLocation,
    dateReceived: dateReceived || new Date(),
    notes,
  });

  order.finishedGoodsPosted = true;
  if (order.productionStatus !== 'Completed') {
    order.productionStatus = 'Completed';
    order.completedAt = order.completedAt || new Date();
  }
  await order.save();

  res.status(201).json({
    success: true,
    message: 'Quality-approved finished goods added successfully',
    data: finishedGood,
  });
});

export const updateFinishedGood = asyncHandler(async (req, res) => {
  const item = await FinishedGood.findById(req.params.id);
  if (!item) {
    throw new ApiError(404, 'Finished good record not found');
  }

  const { availableQuantity, warehouseLocation, notes } = req.body;

  if (availableQuantity !== undefined) {
    const qty = Number(availableQuantity);
    if (!Number.isFinite(qty) || qty < 0) {
      throw new ApiError(400, 'Available quantity cannot be negative');
    }
    if (qty > item.passedQuantity) {
      throw new ApiError(
        400,
        `Available quantity (${qty}) cannot exceed quality-passed quantity (${item.passedQuantity})`
      );
    }
    item.availableQuantity = qty;
  }

  if (warehouseLocation !== undefined) item.warehouseLocation = warehouseLocation;
  if (notes !== undefined) item.notes = notes;

  await item.save();

  res.status(200).json({
    success: true,
    message: 'Finished good record updated successfully',
    data: item,
  });
});
