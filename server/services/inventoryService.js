import Material from '../models/Material.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import { ApiError } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';
import { emitLowStockAlert } from './automationService.js';

/**
 * Applies a stock-in, stock-out, or production-issue movement atomically
 * and records an immutable InventoryTransaction entry.
 */
export const recordStockMovement = async ({
  materialId,
  type,
  quantity,
  referenceType = 'MANUAL',
  referenceId = '',
  notes = '',
  performedBy = 'Inventory Manager',
  session = null,
}) => {
  const numericQty = Number(quantity);
  if (!Number.isFinite(numericQty) || numericQty <= 0) {
    throw new ApiError(400, 'Quantity must be a positive number');
  }

  const isDeduction = type === 'STOCK_OUT' || type === 'PRODUCTION_ISSUE';
  const sessionOpt = session ? { session } : {};

  const existing = await Material.findById(materialId, null, sessionOpt);
  if (!existing) {
    throw new ApiError(404, 'Material not found');
  }

  if (isDeduction && existing.quantity < numericQty) {
    throw new ApiError(
      400,
      `Insufficient stock for ${existing.materialCode} (${existing.materialName}). Available: ${existing.quantity} ${existing.unit}, Requested: ${numericQty} ${existing.unit}`
    );
  }

  const delta = isDeduction ? -numericQty : numericQty;
  const queryFilter = isDeduction
    ? { _id: materialId, quantity: { $gte: numericQty } }
    : { _id: materialId };

  const updated = await Material.findOneAndUpdate(
    queryFilter,
    { $inc: { quantity: delta } },
    { new: true, runValidators: true, ...sessionOpt }
  );

  if (!updated) {
    throw new ApiError(
      400,
      `Insufficient stock for ${existing.materialCode} (${existing.materialName}) during concurrent update`
    );
  }

  const previousQuantity = Number((updated.quantity - delta).toFixed(4));
  const newQuantity = Number(updated.quantity.toFixed(4));

  const [transaction] = await InventoryTransaction.create(
    [
      {
        transactionId: generateCode('TXN'),
        material: updated._id,
        materialCode: updated.materialCode,
        materialName: updated.materialName,
        type,
        quantity: numericQty,
        previousQuantity,
        newQuantity,
        referenceType,
        referenceId,
        notes,
        performedBy,
      },
    ],
    sessionOpt
  );

  if (updated.quantity <= updated.reorderLevel) {
    await emitLowStockAlert(updated).catch(() => {});
  }

  return { material: updated, transaction };
};
