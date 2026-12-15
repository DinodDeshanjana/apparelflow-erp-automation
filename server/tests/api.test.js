import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

const { default: app } = await import('../server.js');
const { default: User } = await import('../models/User.js');

let mongoServer;
let server;
let baseUrl;

before(async () => {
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
});
