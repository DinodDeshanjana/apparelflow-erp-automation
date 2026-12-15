import ProductionOrder, { PRODUCTION_STATUSES } from '../models/ProductionOrder.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';
import { issueMaterialsToOrder } from '../services/productionService.js';
import { emitProductionOrderCreated, emitProductionCompleted } from '../services/automationService.js';

export const getProductionOrders = asyncHandler(async (req, res) => {
  const { search, status, department } = req.query;
  const filter = {};

  if (status && status !== 'All') {
    filter.productionStatus = status;
  }

  if (department && department !== 'All') {
    filter.assignedDepartment = department;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { productionOrderId: regex },
      { productName: regex },
      { productCategory: regex },
      { assignedDepartment: regex },
    ];
  }

  const orders = await ProductionOrder.find(filter).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: orders.length,
    data: orders,
  });
});

export const getProductionOrderById = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id).populate(
    'issuedMaterials.material',
    'materialCode materialName unit quantity'
  );
  if (!order) {
    throw new ApiError(404, 'Production order not found');
  }

  res.status(200).json({
    success: true,
    data: order,
  });
});

export const createProductionOrder = asyncHandler(async (req, res) => {
  const {
    productionOrderId,
    productName,
    productCategory,
    orderQuantity,
    plannedStartDate,
    expectedCompletionDate,
    productionStatus = 'Pending',
    assignedDepartment,
    notes = '',
  } = req.body;

  if (new Date(expectedCompletionDate) < new Date(plannedStartDate)) {
    throw new ApiError(400, 'Expected completion date cannot be earlier than planned start date');
  }

  const order = await ProductionOrder.create({
    productionOrderId: productionOrderId || generateCode('PO'),
    productName,
    productCategory,
    orderQuantity: Number(orderQuantity),
    plannedStartDate,
    expectedCompletionDate,
    productionStatus,
    assignedDepartment,
    notes,
  });

  await emitProductionOrderCreated(order).catch(() => {});

  res.status(201).json({
    success: true,
    message: 'Production order created successfully',
    data: order,
  });
});

export const updateProductionOrder = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    throw new ApiError(404, 'Production order not found');
  }

  const editableFields = [
    'productName',
    'productCategory',
    'orderQuantity',
    'plannedStartDate',
    'expectedCompletionDate',
    'assignedDepartment',
    'notes',
  ];

  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      order[field] = req.body[field];
    }
  }

  if (new Date(order.expectedCompletionDate) < new Date(order.plannedStartDate)) {
    throw new ApiError(400, 'Expected completion date cannot be earlier than planned start date');
  }

  await order.save();

  res.status(200).json({
    success: true,
    message: 'Production order updated successfully',
    data: order,
  });
});

export const updateProductionStatus = asyncHandler(async (req, res) => {
  const { productionStatus } = req.body;
  if (!PRODUCTION_STATUSES.includes(productionStatus)) {
    throw new ApiError(400, `Invalid production status: ${productionStatus}`);
  }

  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    throw new ApiError(404, 'Production order not found');
  }

  if (order.productionStatus === 'Completed' && productionStatus !== 'Completed') {
    throw new ApiError(400, 'Completed production orders cannot be reverted to an earlier status');
  }

  order.productionStatus = productionStatus;
  if (productionStatus === 'Completed' && !order.completedAt) {
    order.completedAt = new Date();
  }

  await order.save();

  if (productionStatus === 'Completed') {
    await emitProductionCompleted(order).catch(() => {});
  }

  res.status(200).json({
    success: true,
    message: `Production status updated to ${productionStatus}`,
    data: order,
  });
});

export const issueMaterials = asyncHandler(async (req, res) => {
  const { items, performedBy } = req.body;
  const result = await issueMaterialsToOrder(req.params.id, items, performedBy);

  res.status(200).json({
    success: true,
    message: 'Materials issued to production order successfully',
    data: result,
  });
});

export const deleteProductionOrder = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    throw new ApiError(404, 'Production order not found');
  }

  if (order.issuedMaterials.length > 0 && order.productionStatus !== 'Cancelled') {
    throw new ApiError(
      400,
      'Cannot delete an order with issued materials. Cancel the order instead.'
    );
  }

  await order.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Production order deleted successfully',
  });
});
