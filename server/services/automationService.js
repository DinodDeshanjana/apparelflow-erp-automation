/**
 * Automation Service (n8n Integration Preparation)
 *
 * Keeps future webhook automation decoupled from core ERP business logic.
 * Currently operates in dry-run/preparation mode when N8N_WEBHOOK_BASE_URL is unset.
 */

const buildPayload = (event, data) => ({
  event,
  timestamp: new Date().toISOString(),
  source: 'apparelflow-erp',
  data,
});

const dispatchWebhook = async (event, data) => {
  const baseUrl = process.env.N8N_WEBHOOK_BASE_URL;
  const payload = buildPayload(event, data);

  if (!baseUrl) {
    // Prepared hook point: no external call made until N8N_WEBHOOK_BASE_URL is configured.
    return { dispatched: false, reason: 'N8N_WEBHOOK_BASE_URL not configured', payload };
  }

  // Future integration point: authenticated POST to `${baseUrl}/${event}`
  // using N8N_WEBHOOK_SECRET in header (e.g., X-ApparelFlow-Signature).
  return { dispatched: false, reason: 'Webhook transport disabled in prototype mode', payload };
};

export const emitLowStockAlert = (material) =>
  dispatchWebhook('inventory.low_stock', {
    materialId: material._id,
    materialCode: material.materialCode,
    materialName: material.materialName,
    category: material.category,
    quantity: material.quantity,
    reorderLevel: material.reorderLevel,
    unit: material.unit,
    warehouseLocation: material.warehouseLocation,
  });

export const emitProductionOrderCreated = (order) =>
  dispatchWebhook('production.order_created', {
    orderId: order._id,
    productionOrderId: order.productionOrderId,
    productName: order.productName,
    productCategory: order.productCategory,
    orderQuantity: order.orderQuantity,
    assignedDepartment: order.assignedDepartment,
    plannedStartDate: order.plannedStartDate,
    expectedCompletionDate: order.expectedCompletionDate,
  });

export const emitProductionCompleted = (order) =>
  dispatchWebhook('production.completed', {
    orderId: order._id,
    productionOrderId: order.productionOrderId,
    productName: order.productName,
    orderQuantity: order.orderQuantity,
    completedAt: order.completedAt,
  });

export const emitQualityRejectionAlert = (inspection) =>
  dispatchWebhook('quality.rejection_alert', {
    inspectionId: inspection.inspectionId,
    productionOrderId: inspection.productionOrderId,
    productName: inspection.productName,
    inspectedQuantity: inspection.inspectedQuantity,
    passedQuantity: inspection.passedQuantity,
    rejectedQuantity: inspection.rejectedQuantity,
    defectDescription: inspection.defectDescription,
    inspector: inspection.inspector,
  });

export const emitHelpdeskTicketCreated = (ticket) =>
  dispatchWebhook('helpdesk.ticket_created', {
    ticketId: ticket.ticketId,
    issueTitle: ticket.issueTitle,
    department: ticket.department,
    priority: ticket.priority,
    reportedBy: ticket.reportedBy,
    status: ticket.status,
  });

export default {
  emitLowStockAlert,
  emitProductionOrderCreated,
  emitProductionCompleted,
  emitQualityRejectionAlert,
  emitHelpdeskTicketCreated,
};
