import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.N8N_WEBHOOK_SECRET = 'test_n8n_secret';

const { default: app } = await import('../server.js');
const { default: User } = await import('../models/User.js');

let mongoServer;
let server;
let n8nMockServer;
let baseUrl;
const receivedN8nEvents = [];

before(async () => {
  n8nMockServer = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      const parsed = raw ? JSON.parse(raw) : {};
      receivedN8nEvents.push({
        url: req.url,
        secret: req.headers['x-apparelflow-secret'],
        body: parsed,
      });

      if (req.url === '/webhook/apparelflow-inventory-report') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            totalInventoryMaterials: parsed.data?.summary?.totalInventoryMaterials ?? 0,
            healthyStockCount: parsed.data?.summary?.healthyStockCount ?? 0,
            lowStockCount: parsed.data?.summary?.lowStockCount ?? 0,
            outOfStockCount: parsed.data?.summary?.outOfStockCount ?? 0,
            inventoryRisks: ['Sewing Thread below reorder threshold'],
            replenishmentRecommendations: ['Reorder 100 Rolls of THR-001'],
            executiveSummary: 'Mock Gemini inventory summary generated.',
            googleSheetsUrl: 'https://docs.google.com/spreadsheets/d/mock-sheet-id',
          })
        );
        return;
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });

  await new Promise((resolve) => {
    n8nMockServer.listen(0, '127.0.0.1', () => {
      const { port } = n8nMockServer.address();
      process.env.N8N_WEBHOOK_BASE_URL = `http://127.0.0.1:${port}/webhook`;
      resolve();
    });
  });

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

after(async () => {
  await mongoose.connection.close();
  if (mongoServer) await mongoServer.stop();
  if (server) server.close();
  if (n8nMockServer) n8nMockServer.close();
});

let authToken = '';

const request = async (path, options = {}) => {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (authToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });
  const body = await res.json();
  return { status: res.status, body };
};

describe('ApparelFlow ERP API Integration Tests', () => {
  let cottonId;
  let threadId;
  let orderId;

  it('GET /api/health returns 200', async () => {
    const { status, body } = await request('/health');
    assert.equal(status, 200);
    assert.equal(body.success, true);
  });

  it('Auth & User Management: requires Super Admin approval before login', async () => {
    const unauth = await request('/materials');
    assert.equal(unauth.status, 401);

    // Seed a Super Admin directly in DB
    await User.create({
      name: 'Super Admin',
      email: 'superadmin@apparelflow.com',
      password: 'Password123!',
      role: 'Super Admin',
      approvalStatus: 'Approved',
    });

    // Self-registration starts as Pending
    const reg = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Operator',
        email: 'operator@apparelflow.com',
        password: 'Password123!',
        role: 'Production Manager',
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.data.requiresApproval, true);
    assert.equal(reg.body.data.user.approvalStatus, 'Pending');
    const newUserId = reg.body.data.user._id;

    // Pending user cannot log in yet
    const pendingLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'operator@apparelflow.com',
        password: 'Password123!',
      }),
    });
    assert.equal(pendingLogin.status, 403);

    // Super Admin logs in and approves user
    const saLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'superadmin@apparelflow.com',
        password: 'Password123!',
      }),
    });
    assert.equal(saLogin.status, 200);
    authToken = saLogin.body.data.token;

    const approveRes = await request(`/users/${newUserId}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus: 'Approved' }),
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.approvalStatus, 'Approved');

    // Approved user can now log in
    const approvedLogin = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'operator@apparelflow.com',
        password: 'Password123!',
      }),
    });
    assert.equal(approvedLogin.status, 200);
    assert.ok(approvedLogin.body.data.token);

    const me = await request('/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, 'superadmin@apparelflow.com');
  });

  it('Inventory: creates materials, flags low stock, and prevents negative stock-out', async () => {
    const cotton = await request('/materials', {
      method: 'POST',
      body: JSON.stringify({
        materialCode: 'FAB-001',
        materialName: 'Cotton Fabric',
        category: 'Fabric',
        quantity: 500,
        unit: 'Metres',
        reorderLevel: 100,
        unitCost: 4.5,
      }),
    });
    assert.equal(cotton.status, 201);
    cottonId = cotton.body.data._id;
    assert.equal(cotton.body.data.stockStatus, 'In Stock');

    const thread = await request('/materials', {
      method: 'POST',
      body: JSON.stringify({
        materialCode: 'THR-001',
        materialName: 'Sewing Thread',
        category: 'Sewing Thread',
        quantity: 80,
        unit: 'Rolls',
        reorderLevel: 100,
        unitCost: 2.25,
      }),
    });
    assert.equal(thread.status, 201);
    threadId = thread.body.data._id;
    assert.equal(thread.body.data.stockStatus, 'Low Stock');

    // Attempt over-deduction
    const badOut = await request(`/materials/${threadId}/stock-out`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 200 }),
    });
    assert.equal(badOut.status, 400);

    // Valid stock-in
    const goodIn = await request(`/materials/${cottonId}/stock-in`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 100, notes: 'Restock' }),
    });
    assert.equal(goodIn.status, 200);
    assert.equal(goodIn.body.data.material.quantity, 600);
  });

  it('Production: creates order, issues materials atomically, and blocks over-issuing', async () => {
    const created = await request('/production', {
      method: 'POST',
      body: JSON.stringify({
        productionOrderId: 'PO-TEST-001',
        productName: 'Classic T-Shirt',
        productCategory: 'T-Shirts',
        orderQuantity: 200,
        plannedStartDate: '2026-12-01',
        expectedCompletionDate: '2026-12-10',
        assignedDepartment: 'Sewing Line A',
      }),
    });
    assert.equal(created.status, 201);
    orderId = created.body.data._id;

    // Over-issue should fail and leave stock unchanged
    const overIssue = await request(`/production/${orderId}/issue-materials`, {
      method: 'POST',
      body: JSON.stringify({
        items: [{ materialId: cottonId, quantity: 9999 }],
      }),
    });
    assert.equal(overIssue.status, 400);

    // Valid issue
    const validIssue = await request(`/production/${orderId}/issue-materials`, {
      method: 'POST',
      body: JSON.stringify({
        items: [{ materialId: cottonId, quantity: 250 }],
      }),
    });
    assert.equal(validIssue.status, 200);
    assert.equal(validIssue.body.data.order.productionStatus, 'Materials Issued');

    const matCheck = await request(`/materials/${cottonId}`);
    assert.equal(matCheck.body.data.material.quantity, 350);
  });

  it('Quality Control: enforces quantity rules and flags rejections', async () => {
    // Mismatch passed + rejected !== inspected
    const mismatch = await request('/quality', {
      method: 'POST',
      body: JSON.stringify({
        productionOrder: orderId,
        inspectedQuantity: 200,
        passedQuantity: 190,
        rejectedQuantity: 5,
        inspector: 'Ayesha',
      }),
    });
    assert.equal(mismatch.status, 400);

    // Exceeds orderQuantity
    const exceed = await request('/quality', {
      method: 'POST',
      body: JSON.stringify({
        productionOrder: orderId,
        inspectedQuantity: 250,
        passedQuantity: 250,
        rejectedQuantity: 0,
        inspector: 'Ayesha',
      }),
    });
    assert.equal(exceed.status, 400);

    // Valid with rejections -> flagged
    const validQC = await request('/quality', {
      method: 'POST',
      body: JSON.stringify({
        productionOrder: orderId,
        inspectedQuantity: 200,
        passedQuantity: 192,
        rejectedQuantity: 8,
        defectDescription: 'Stitching defect',
        inspector: 'Ayesha',
      }),
    });
    assert.equal(validQC.status, 201);
    assert.equal(validQC.body.data.flaggedForReview, true);
    assert.equal(validQC.body.data.reviewStatus, 'Flagged for Review');
  });

  it('Finished Goods: posts quality-approved quantity and blocks duplicate posting', async () => {
    const fg = await request('/finished-goods', {
      method: 'POST',
      body: JSON.stringify({
        productCode: 'FG-TEST-001',
        productionOrder: orderId,
        warehouseLocation: 'FG Warehouse A',
      }),
    });
    assert.equal(fg.status, 201);
    assert.equal(fg.body.data.passedQuantity, 192);
    assert.equal(fg.body.data.availableQuantity, 192);

    // Duplicate posting must fail with 409
    const dup = await request('/finished-goods', {
      method: 'POST',
      body: JSON.stringify({
        productCode: 'FG-TEST-002',
        productionOrder: orderId,
        warehouseLocation: 'FG Warehouse A',
      }),
    });
    assert.equal(dup.status, 409);
  });

  it('Helpdesk & Dashboard: creates/updates ticket and aggregates live dashboard summary', async () => {
    const tkt = await request('/helpdesk', {
      method: 'POST',
      body: JSON.stringify({
        issueTitle: 'Printer offline',
        issueDescription: 'Label printer not responding',
        reportedBy: 'Kamal',
        department: 'Inventory & Warehouse',
        priority: 'High',
      }),
    });
    assert.equal(tkt.status, 201);
    const ticketId = tkt.body.data._id;

    const updated = await request(`/helpdesk/${ticketId}`, {
      method: 'PUT',
      body: JSON.stringify({
        assignedTo: 'Nimal',
        status: 'Resolved',
        resolutionNotes: 'Restarted print spooler',
      }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.status, 'Resolved');

    const dash = await request('/dashboard/summary');
    assert.equal(dash.status, 200);
    assert.equal(dash.body.data.metrics.totalRawMaterials, 2);
    assert.equal(dash.body.data.metrics.lowStockCount, 1);
    assert.equal(dash.body.data.metrics.completedProductionOrders, 1);
  });

  it('Financial: records income/expense, validates categories, and aggregates summary', async () => {
    const badCategory = await request('/financial', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Expense',
        category: 'Sales Revenue',
        amount: 100,
      }),
    });
    assert.equal(badCategory.status, 400);

    const badAmount = await request('/financial', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Income',
        category: 'Sales Revenue',
        amount: -50,
      }),
    });
    assert.equal(badAmount.status, 400);

    const income = await request('/financial', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Income',
        category: 'Sales Revenue',
        amount: 5000,
        transactionDate: '2026-12-10',
        department: 'Export & Logistics',
        reference: 'INV-TEST-001',
        description: 'Export settlement',
        recordedBy: 'Thilini',
      }),
    });
    assert.equal(income.status, 201);
    const incomeId = income.body.data._id;

    const expense = await request('/financial', {
      method: 'POST',
      body: JSON.stringify({
        type: 'Expense',
        category: 'Utilities',
        amount: 1250,
        transactionDate: '2026-12-11',
        description: 'Electricity bill',
      }),
    });
    assert.equal(expense.status, 201);

    const updated = await request(`/financial/${incomeId}`, {
      method: 'PUT',
      body: JSON.stringify({ amount: 5500 }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.amount, 5500);

    const summary = await request('/financial/summary');
    assert.equal(summary.status, 200);
    assert.equal(summary.body.data.totalIncome, 5500);
    assert.equal(summary.body.data.totalExpense, 1250);
    assert.equal(summary.body.data.netBalance, 4250);

    const filtered = await request('/financial?type=Expense');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.count, 1);
  });

  it('HRM: manages employees and leave requests with approval workflow', async () => {
    const emp = await request('/hrm/employees', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Test Operator',
        email: 'test.operator@apparelflow.com',
        department: 'Sewing Line A',
        designation: 'Machine Operator',
        employmentType: 'Full-Time',
        status: 'Active',
        joinDate: '2026-01-05',
        salary: 750,
      }),
    });
    assert.equal(emp.status, 201);
    assert.ok(emp.body.data.employeeId.startsWith('EMP-'));
    const employeeId = emp.body.data.employeeId;

    // Leave for unknown employee must fail
    const badLeave = await request('/hrm/leaves', {
      method: 'POST',
      body: JSON.stringify({
        employeeId: 'EMP-DOES-NOT-EXIST',
        leaveType: 'Annual',
        fromDate: '2026-12-20',
        toDate: '2026-12-24',
        reason: 'Vacation',
      }),
    });
    assert.equal(badLeave.status, 400);

    const leave = await request('/hrm/leaves', {
      method: 'POST',
      body: JSON.stringify({
        employeeId,
        leaveType: 'Annual',
        fromDate: '2026-12-20',
        toDate: '2026-12-24',
        reason: 'Family vacation',
      }),
    });
    assert.equal(leave.status, 201);
    assert.equal(leave.body.data.employeeName, 'Test Operator');
    assert.equal(leave.body.data.days, 5);
    assert.equal(leave.body.data.status, 'Pending');
    const leaveId = leave.body.data._id;

    // Backwards date range must fail
    const badRange = await request('/hrm/leaves', {
      method: 'POST',
      body: JSON.stringify({
        employeeId,
        leaveType: 'Sick',
        fromDate: '2026-12-24',
        toDate: '2026-12-20',
        reason: 'Flu',
      }),
    });
    assert.equal(badRange.status, 400);

    const review = await request(`/hrm/leaves/${leaveId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'Approved',
        reviewedBy: 'Kamal Silva',
        reviewNotes: 'Coverage arranged',
      }),
    });
    assert.equal(review.status, 200);
    assert.equal(review.body.data.status, 'Approved');
    assert.ok(review.body.data.reviewedAt);

    // Already-reviewed requests cannot be reviewed again
    const again = await request(`/hrm/leaves/${leaveId}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Rejected', reviewedBy: 'Kamal Silva' }),
    });
    assert.equal(again.status, 400);

    // Reviewed requests cannot be edited
    const editReviewed = await request(`/hrm/leaves/${leaveId}`, {
      method: 'PUT',
      body: JSON.stringify({ reason: 'Updated reason' }),
    });
    assert.equal(editReviewed.status, 400);

    const empUpdate = await request(`/hrm/employees/${emp.body.data._id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'On Leave', salary: 800 }),
    });
    assert.equal(empUpdate.status, 200);
    assert.equal(empUpdate.body.data.status, 'On Leave');
    assert.equal(empUpdate.body.data.salary, 800);

    const empList = await request('/hrm/employees?search=Test%20Operator');
    assert.equal(empList.status, 200);
    assert.equal(empList.body.count, 1);
  });

  it('n8n Integration: AI report, threshold-crossing low-stock deduplication, and production order notification', async () => {
    // 1. AI Inventory Summary Report (Feature 1)
    const aiRes = await request('/dashboard/ai-inventory-report', { method: 'POST' });
    assert.equal(aiRes.status, 200);
    assert.equal(aiRes.body.data.requiresHumanApproval, true);
    assert.equal(
      aiRes.body.data.googleSheetsUrl,
      'https://docs.google.com/spreadsheets/d/mock-sheet-id'
    );
    assert.equal(aiRes.body.data.summary.totalInventoryMaterials, 2);

    // 2. Low-Stock Alert Threshold Crossing & Deduplication (Feature 2)
    const matRes = await request('/materials', {
      method: 'POST',
      body: JSON.stringify({
        materialCode: 'BTN-ALERT',
        materialName: 'Pearl Buttons',
        category: 'Buttons',
        quantity: 150,
        unit: 'Units',
        reorderLevel: 100,
      }),
    });
    assert.equal(matRes.status, 201);
    const matId = matRes.body.data._id;

    receivedN8nEvents.length = 0;

    // Cross from 150 -> 80 (<= 100): should emit 1 alert
    await request(`/materials/${matId}/stock-out`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 70 }),
    });
    await new Promise((r) => setTimeout(r, 80));
    const firstAlerts = receivedN8nEvents.filter((e) => e.url === '/webhook/apparelflow-low-stock');
    assert.equal(firstAlerts.length, 1);
    assert.equal(firstAlerts[0].secret, 'test_n8n_secret');
    assert.equal(firstAlerts[0].body.data.previousStock, 150);
    assert.equal(firstAlerts[0].body.data.currentStock, 80);

    // Further deduction 80 -> 40: should NOT emit duplicate alert
    await request(`/materials/${matId}/stock-out`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 40 }),
    });
    await new Promise((r) => setTimeout(r, 80));
    const afterSecondOut = receivedN8nEvents.filter(
      (e) => e.url === '/webhook/apparelflow-low-stock'
    );
    assert.equal(afterSecondOut.length, 1);

    // Replenish 40 -> 140 (> 100) then drop 140 -> 90: should emit a 2nd alert
    await request(`/materials/${matId}/stock-in`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 100 }),
    });
    await request(`/materials/${matId}/stock-out`, {
      method: 'POST',
      body: JSON.stringify({ quantity: 50 }),
    });
    await new Promise((r) => setTimeout(r, 80));
    const afterReplenishAndDrop = receivedN8nEvents.filter(
      (e) => e.url === '/webhook/apparelflow-low-stock'
    );
    assert.equal(afterReplenishAndDrop.length, 2);

    // 3. Production Order Notification (Feature 3)
    const poRes = await request('/production', {
      method: 'POST',
      body: JSON.stringify({
        productionOrderId: 'PO-N8N-001',
        productName: 'Oxford Shirt',
        productCategory: 'Casual Shirts',
        orderQuantity: 120,
        plannedStartDate: '2026-12-16',
        expectedCompletionDate: '2026-12-24',
        assignedDepartment: 'Sewing Line B',
      }),
    });
    assert.equal(poRes.status, 201);
    await new Promise((r) => setTimeout(r, 80));
    const poEvents = receivedN8nEvents.filter(
      (e) => e.url === '/webhook/apparelflow-production-order'
    );
    assert.ok(poEvents.length >= 1);
    assert.equal(poEvents[0].body.data.productionOrderId, 'PO-N8N-001');
  });
});
