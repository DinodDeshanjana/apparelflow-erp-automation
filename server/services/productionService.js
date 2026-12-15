import ProductionOrder from '../models/ProductionOrder.js';
import Material from '../models/Material.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithOptionalTransaction } from '../utils/dbTransaction.js';
import { recordStockMovement } from './inventoryService.js';

/**
 * Issues required materials to a production order:
 * 1. Validates order eligibility and requested quantities
 * 2. Validates available stock for every item
 * 3. Deducts inventory quantities atomically and creates InventoryTransaction records
 * 4. Updates production order issuedMaterials and status
 */
export const issueMaterialsToOrder = async (orderId, items, performedBy = 'Production Supervisor') => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'At least one material item must be provided to issue');
  }

  // Merge duplicate material entries in the same request
  const aggregatedMap = new Map();
  for (const item of items) {
    const qty = Number(item.quantity);
    if (!item.materialId) {
      throw new ApiError(400, 'Each material item requires a materialId');
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new ApiError(400, 'Issued quantity must be greater than zero');
    }
    aggregatedMap.set(
      String(item.materialId),
      (aggregatedMap.get(String(item.materialId)) || 0) + qty
    );
  }

  const normalizedItems = Array.from(aggregatedMap.entries()).map(([materialId, quantity]) => ({
    materialId,
    quantity,
  }));

  return runWithOptionalTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};

    const order = await ProductionOrder.findById(orderId, null, sessionOpt);
    if (!order) {
      throw new ApiError(404, 'Production order not found');
    }

    if (['Completed', 'Cancelled'].includes(order.productionStatus)) {
      throw new ApiError(
        400,
        `Cannot issue materials to a ${order.productionStatus.toLowerCase()} production order`
      );
    }

    // Pre-validate all materials and stock before performing deductions
    for (const item of normalizedItems) {
      const mat = await Material.findById(item.materialId, null, sessionOpt);
      if (!mat) {
        throw new ApiError(404, `Material not found: ${item.materialId}`);
      }
      if (mat.quantity < item.quantity) {
        throw new ApiError(
          400,
          `Insufficient stock for ${mat.materialCode} (${mat.materialName}). Available: ${mat.quantity} ${mat.unit}, Requested: ${item.quantity} ${mat.unit}`
        );
      }
    }

    const transactions = [];
    const newlyIssued = [];

    for (const item of normalizedItems) {
      const { material, transaction } = await recordStockMovement({
        materialId: item.materialId,
        type: 'PRODUCTION_ISSUE',
        quantity: item.quantity,
        referenceType: 'PRODUCTION_ORDER',
        referenceId: order.productionOrderId,
        notes: `Issued to production order ${order.productionOrderId} (${order.productName})`,
        performedBy,
        session,
      });

      transactions.push(transaction);
      newlyIssued.push({
        material: material._id,
        materialCode: material.materialCode,
        materialName: material.materialName,
        quantityIssued: item.quantity,
        unit: material.unit,
        issuedAt: new Date(),
      });
    }

    order.issuedMaterials.push(...newlyIssued);
    order.materialsIssuedAt = order.materialsIssuedAt || new Date();
    if (order.productionStatus === 'Pending') {
      order.productionStatus = 'Materials Issued';
    }

    await order.save(sessionOpt);

    return { order, transactions };
  });
};
