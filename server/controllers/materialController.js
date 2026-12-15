import Material from '../models/Material.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { recordStockMovement } from '../services/inventoryService.js';

export const getMaterials = asyncHandler(async (req, res) => {
  const { search, category, lowStockOnly } = req.query;
  const filter = {};

  if (category && category !== 'All') {
    filter.category = category;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { materialCode: regex },
      { materialName: regex },
      { warehouseLocation: regex },
      { description: regex },
    ];
  }

  let materials = await Material.find(filter).sort({ updatedAt: -1 });

  if (lowStockOnly === 'true') {
    materials = materials.filter((m) => m.quantity <= m.reorderLevel);
  }

  res.status(200).json({
    success: true,
    count: materials.length,
    data: materials,
  });
});

export const getMaterialById = asyncHandler(async (req, res) => {
  const material = await Material.findById(req.params.id);
  if (!material) {
    throw new ApiError(404, 'Material not found');
  }

  const transactions = await InventoryTransaction.find({ material: material._id })
    .sort({ createdAt: -1 })
    .limit(50);

  res.status(200).json({
    success: true,
    data: { material, transactions },
  });
});

export const createMaterial = asyncHandler(async (req, res) => {
  const {
    materialCode,
    materialName,
    category,
    description,
    quantity = 0,
    unit,
    reorderLevel = 0,
    unitCost = 0,
    warehouseLocation = 'Main Warehouse',
  } = req.body;

  if (Number(quantity) < 0 || Number(reorderLevel) < 0 || Number(unitCost) < 0) {
    throw new ApiError(400, 'Quantity, reorder level, and unit cost cannot be negative');
  }

  const material = await Material.create({
    materialCode,
    materialName,
    category,
    description,
    quantity: Number(quantity),
    unit,
    reorderLevel: Number(reorderLevel),
    unitCost: Number(unitCost),
    warehouseLocation,
  });

  if (material.quantity > 0) {
    // Record initial stock-in transaction
    await InventoryTransaction.create({
      transactionId: `TXN-INIT-${material.materialCode}-${Date.now().toString().slice(-4)}`,
      material: material._id,
      materialCode: material.materialCode,
      materialName: material.materialName,
      type: 'STOCK_IN',
      quantity: material.quantity,
      previousQuantity: 0,
      newQuantity: material.quantity,
      referenceType: 'MANUAL',
      notes: 'Initial material stock registration',
      performedBy: 'Inventory Manager',
    });
  }

  res.status(201).json({
    success: true,
    message: 'Material created successfully',
    data: material,
  });
});

export const updateMaterial = asyncHandler(async (req, res) => {
  const material = await Material.findById(req.params.id);
  if (!material) {
    throw new ApiError(404, 'Material not found');
  }

  const allowedFields = [
    'materialCode',
    'materialName',
    'category',
    'description',
    'unit',
    'reorderLevel',
    'unitCost',
    'warehouseLocation',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      material[field] = req.body[field];
    }
  }

  if (Number(material.reorderLevel) < 0 || Number(material.unitCost) < 0) {
    throw new ApiError(400, 'Reorder level and unit cost cannot be negative');
  }

  await material.save();

  res.status(200).json({
    success: true,
    message: 'Material updated successfully',
    data: material,
  });
});

export const deleteMaterial = asyncHandler(async (req, res) => {
  const material = await Material.findByIdAndDelete(req.params.id);
  if (!material) {
    throw new ApiError(404, 'Material not found');
  }

  res.status(200).json({
    success: true,
    message: 'Material deleted successfully',
  });
});

export const stockInMaterial = asyncHandler(async (req, res) => {
  const { quantity, notes, performedBy } = req.body;
  const result = await recordStockMovement({
    materialId: req.params.id,
    type: 'STOCK_IN',
    quantity,
    referenceType: 'MANUAL',
    notes: notes || 'Manual stock-in',
    performedBy: performedBy || 'Inventory Manager',
  });

  res.status(200).json({
    success: true,
    message: 'Stock-in recorded successfully',
    data: result,
  });
});

export const stockOutMaterial = asyncHandler(async (req, res) => {
  const { quantity, notes, performedBy } = req.body;
  const result = await recordStockMovement({
    materialId: req.params.id,
    type: 'STOCK_OUT',
    quantity,
    referenceType: 'MANUAL',
    notes: notes || 'Manual stock-out',
    performedBy: performedBy || 'Inventory Manager',
  });

  res.status(200).json({
    success: true,
    message: 'Stock-out recorded successfully',
    data: result,
  });
});

export const getInventoryTransactions = asyncHandler(async (req, res) => {
  const { materialId, type, limit = 100 } = req.query;
  const filter = {};

  if (materialId) filter.material = materialId;
  if (type && type !== 'All') filter.type = type;

  const transactions = await InventoryTransaction.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 100, 500));

  res.status(200).json({
    success: true,
    count: transactions.length,
    data: transactions,
  });
});
