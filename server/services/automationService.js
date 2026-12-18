import { ApiError } from '../utils/ApiError.js';

/**
 * Reusable n8n Webhook Automation Service
 *
 * Handles authenticated HTTP webhook communication with n8n (default http://localhost:5678/webhook).
 * Keeps n8n decoupled from core ERP database transactions and never blocks or rolls back
 * successful MongoDB operations when n8n is offline or returns an error.
 */

const DEFAULT_TIMEOUT_MS = Number(process.env.N8N_WEBHOOK_TIMEOUT_MS) || 20000;

const resolveWebhookUrl = (overrideEnvKey, pathSlug) => {
  const override = process.env[overrideEnvKey];
  if (override && override.trim()) {
    return override.trim();
  }
  const baseUrl = (process.env.N8N_WEBHOOK_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) return '';
  return `${baseUrl}/${pathSlug}`;
};

const buildPayload = (event, data) => {
  if (!event || typeof event !== 'string') {
    throw new Error('Webhook event name is required');
  }
  if (!data || typeof data !== 'object') {
    throw new Error('Webhook data payload must be an object');
  }
  return {
    event,
    timestamp: new Date().toISOString(),
    source: 'apparelflow-erp',
    data,
  };
};

/**
 * Sends an HTTP POST request to an n8n webhook with timeout and optional shared-secret header.
 */
const postToN8n = async (url, payload, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) => {
  if (!url) {
    return {
      ok: false,
      dispatched: false,
      reason: 'n8n webhook URL is not configured',
      payload,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    'Content-Type': 'application/json',
  };
  const secret = (process.env.N8N_WEBHOOK_SECRET || '').trim();
  if (secret) {
    headers['X-ApparelFlow-Secret'] = secret;
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsedBody = null;
    if (rawText) {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        parsedBody = { raw: rawText };
      }
    }

    if (!response.ok) {
      return {
        ok: false,
        dispatched: false,
        status: response.status,
        reason: parsedBody?.message || `n8n webhook responded with HTTP ${response.status}`,
        body: parsedBody,
        payload,
      };
    }

    return {
      ok: true,
      dispatched: true,
      status: response.status,
      body: parsedBody,
      payload,
    };
  } catch (error) {
    const isTimeout = error?.name === 'AbortError';
    return {
      ok: false,
      dispatched: false,
      timedOut: isTimeout,
      reason: isTimeout
        ? `n8n webhook timed out after ${timeoutMs}ms`
        : error?.message || 'Failed to reach n8n webhook',
      payload,
    };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Fire-and-forget helper for event notifications. Never throws.
 */
const dispatchEvent = async (overrideEnvKey, pathSlug, eventName, data) => {
  try {
    const url = resolveWebhookUrl(overrideEnvKey, pathSlug);
    const payload = buildPayload(eventName, data);
    const result = await postToN8n(url, payload, { timeoutMs: 8000 });
    if (!result.dispatched && url) {
      console.warn(`[n8n:${eventName}] ${result.reason}`);
    }
    return result;
  } catch (err) {
    console.warn(`[n8n:${eventName}] Unexpected dispatch error: ${err.message}`);
    return { dispatched: false, reason: err.message };
  }
};

/**
 * FEATURE 1: Synchronous request to n8n to analyze inventory with Gemini & log to Google Sheets.
 * Validates incoming response from n8n.
 */
export const requestAiInventoryReport = async (inventoryPayload) => {
  const url = resolveWebhookUrl('N8N_AI_INVENTORY_REPORT_URL', 'apparelflow-inventory-report');
  if (!url) {
    throw new ApiError(
      503,
      'n8n AI Inventory Report webhook URL is not configured (N8N_WEBHOOK_BASE_URL / N8N_AI_INVENTORY_REPORT_URL).'
    );
  }

  const payload = buildPayload('inventory.ai_report_requested', inventoryPayload);
  const result = await postToN8n(url, payload, { timeoutMs: DEFAULT_TIMEOUT_MS });

  if (!result.ok) {
    const statusCode = result.timedOut ? 504 : 502;
    throw new ApiError(
      statusCode,
      `n8n AI Inventory Report failed: ${result.reason}. Ensure n8n is running and the workflow is active.`
    );
  }

  const body = result.body;
  if (!body || typeof body !== 'object') {
    throw new ApiError(502, 'Invalid JSON response received from n8n AI Inventory Report workflow.');
  }

  return body;
};

/**
 * FEATURE 2: Low-stock threshold crossing alert.
 */
export const emitLowStockAlert = ({ material, previousQuantity, currentQuantity }) =>
  dispatchEvent('N8N_LOW_STOCK_ALERT_URL', 'apparelflow-low-stock', 'inventory.low_stock', {
    materialId: material._id,
    materialCode: material.materialCode,
    materialName: material.materialName,
    category: material.category,
    previousStock: previousQuantity,
    currentStock: currentQuantity,
    reorderLevel: material.reorderLevel,
    unit: material.unit,
    warehouseLocation: material.warehouseLocation,
    purchasingEmail: process.env.PURCHASING_ALERT_EMAIL || 'purchasing@apparelflow.com',
  });

/**
 * FEATURE 3: Production order created notification.
 */
export const emitProductionOrderCreated = (order) =>
  dispatchEvent('N8N_PRODUCTION_ORDER_URL', 'apparelflow-production-order', 'production.order_created', {
    orderId: order._id,
    productionOrderId: order.productionOrderId,
    productName: order.productName,
    productCategory: order.productCategory,
    orderQuantity: order.orderQuantity,
    assignedDepartment: order.assignedDepartment,
    plannedStartDate: order.plannedStartDate,
    expectedCompletionDate: order.expectedCompletionDate,
    productionStatus: order.productionStatus,
    productionManagerEmail:
      process.env.PRODUCTION_MANAGER_EMAIL || 'production@apparelflow.com',
  });

export const emitProductionCompleted = (order) =>
  dispatchEvent('N8N_PRODUCTION_COMPLETED_URL', 'production-completed', 'production.completed', {
    orderId: order._id,
    productionOrderId: order.productionOrderId,
    productName: order.productName,
    orderQuantity: order.orderQuantity,
    completedAt: order.completedAt,
  });

export const emitQualityRejectionAlert = (inspection) =>
  dispatchEvent('N8N_QUALITY_REJECTION_URL', 'quality-rejection', 'quality.rejection_alert', {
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
  dispatchEvent('N8N_HELPDESK_TICKET_URL', 'helpdesk-ticket-created', 'helpdesk.ticket_created', {
    ticketId: ticket.ticketId,
    issueTitle: ticket.issueTitle,
    department: ticket.department,
    priority: ticket.priority,
    reportedBy: ticket.reportedBy,
    status: ticket.status,
  });

export default {
  requestAiInventoryReport,
  emitLowStockAlert,
  emitProductionOrderCreated,
  emitProductionCompleted,
  emitQualityRejectionAlert,
  emitHelpdeskTicketCreated,
};
