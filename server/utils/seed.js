import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Material from '../models/Material.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import ProductionOrder from '../models/ProductionOrder.js';
import QualityInspection from '../models/QualityInspection.js';
import FinishedGood from '../models/FinishedGood.js';
import HelpdeskTicket from '../models/HelpdeskTicket.js';

dotenv.config();

const seedData = async () => {
  await connectDB();

  console.log('Clearing existing ApparelFlow ERP collections...');
  await Promise.all([
    User.deleteMany({}),
    Material.deleteMany({}),
    InventoryTransaction.deleteMany({}),
    ProductionOrder.deleteMany({}),
    QualityInspection.deleteMany({}),
    FinishedGood.deleteMany({}),
    HelpdeskTicket.deleteMany({}),
  ]);

  console.log('Seeding ERP users...');
  await User.create([
    {
      name: process.env.SUPER_ADMIN_NAME || 'Super Admin',
      email: process.env.SUPER_ADMIN_EMAIL || 'superadmin@apparelflow.com',
      password: process.env.SUPER_ADMIN_PASSWORD || 'Password123!',
      role: 'Super Admin',
      department: 'Executive & IT',
      approvalStatus: 'Approved',
      approvedBy: 'System',
      approvedAt: new Date(),
    },
    {
      name: 'Dinod Perera',
      email: 'admin@apparelflow.com',
      password: 'Password123!',
      role: 'Admin',
      department: 'Operations',
      approvalStatus: 'Approved',
      approvedBy: 'Super Admin',
      approvedAt: new Date(),
    },
    {
      name: 'Kamal Silva',
      email: 'production@apparelflow.com',
      password: 'Password123!',
      role: 'Production Manager',
      department: 'Sewing Line A',
      approvalStatus: 'Approved',
      approvedBy: 'Super Admin',
      approvedAt: new Date(),
    },
    {
      name: 'Nimali Fernando',
      email: 'nimali@apparelflow.com',
      password: 'Password123!',
      role: 'Quality Inspector',
      department: 'Quality Assurance',
      approvalStatus: 'Pending',
    },
  ]);

  console.log('Seeding raw materials...');
  const materials = await Material.insertMany([
    {
      materialCode: 'FAB-001',
      materialName: 'Cotton Fabric',
      category: 'Fabric',
      description: '100% Combed Ring-Spun Cotton Jersey, 180 GSM, Navy & White',
      quantity: 500,
      unit: 'Metres',
      reorderLevel: 100,
      unitCost: 4.5,
      warehouseLocation: 'Rack A-01',
    },
    {
      materialCode: 'FAB-002',
      materialName: 'Polyester Fabric',
      category: 'Fabric',
      description: 'Breathable Pique Knit Polyester Blend, 200 GSM',
      quantity: 300,
      unit: 'Metres',
      reorderLevel: 100,
      unitCost: 3.8,
      warehouseLocation: 'Rack A-02',
    },
    {
      materialCode: 'THR-001',
      materialName: 'Sewing Thread',
      category: 'Sewing Thread',
      description: '40/2 Spun Polyester Core-Spun Thread (Navy/White)',
      quantity: 80,
      unit: 'Rolls',
      reorderLevel: 100,
      unitCost: 2.25,
      warehouseLocation: 'Bin B-04',
    },
    {
      materialCode: 'BTN-001',
      materialName: 'Buttons',
      category: 'Buttons',
      description: '18L 4-Hole Matte Resin Collar & Placket Buttons',
      quantity: 2000,
      unit: 'Units',
      reorderLevel: 500,
      unitCost: 0.05,
      warehouseLocation: 'Bin C-01',
    },
    {
      materialCode: 'ZIP-001',
      materialName: 'Zippers',
      category: 'Zippers',
      description: 'YKK #3 Nylon Coil Invisible & Placket Zippers',
      quantity: 600,
      unit: 'Units',
      reorderLevel: 200,
      unitCost: 0.45,
      warehouseLocation: 'Bin C-03',
    },
    {
      materialCode: 'LBL-001',
      materialName: 'Woven Brand & Care Labels',
      category: 'Labels',
      description: 'High-definition woven neck & wash-care satin labels',
      quantity: 1200,
      unit: 'Units',
      reorderLevel: 400,
      unitCost: 0.08,
      warehouseLocation: 'Bin D-02',
    },
    {
      materialCode: 'PKG-001',
      materialName: 'Garment Polybags & Export Cartons',
      category: 'Packaging Materials',
      description: 'Biodegradable individual polybags with size stickers',
      quantity: 150,
      unit: 'Boxes',
      reorderLevel: 50,
      unitCost: 6.5,
      warehouseLocation: 'Zone E-01',
    },
  ]);

  const byCode = Object.fromEntries(materials.map((m) => [m.materialCode, m]));

  console.log('Seeding inventory transactions...');
  await InventoryTransaction.insertMany([
    {
      transactionId: 'TXN-SEED-001',
      material: byCode['FAB-001']._id,
      materialCode: 'FAB-001',
      materialName: 'Cotton Fabric',
      type: 'STOCK_IN',
      quantity: 500,
      previousQuantity: 0,
      newQuantity: 500,
      referenceType: 'MANUAL',
      notes: 'Opening warehouse balance',
      performedBy: 'Inventory Manager',
    },
    {
      transactionId: 'TXN-SEED-002',
      material: byCode['THR-001']._id,
      materialCode: 'THR-001',
      materialName: 'Sewing Thread',
      type: 'PRODUCTION_ISSUE',
      quantity: 40,
      previousQuantity: 120,
      newQuantity: 80,
      referenceType: 'PRODUCTION_ORDER',
      referenceId: 'PO-2026-001',
      notes: 'Issued to PO-2026-001 (Crew Neck T-Shirts)',
      performedBy: 'Production Supervisor',
    },
  ]);

  console.log('Seeding production orders...');
  const now = Date.now();
  const day = 86400000;

  const orders = await ProductionOrder.insertMany([
    {
      productionOrderId: 'PO-2026-001',
      productName: 'Classic Crew Neck T-Shirts (Navy)',
      productCategory: 'T-Shirts',
      orderQuantity: 500,
      plannedStartDate: new Date(now - 20 * day),
      expectedCompletionDate: new Date(now - 5 * day),
      productionStatus: 'Completed',
      assignedDepartment: 'Sewing Line A',
      notes: 'Export batch #104 — 180 GSM combed cotton',
      issuedMaterials: [
        {
          material: byCode['FAB-001']._id,
          materialCode: 'FAB-001',
          materialName: 'Cotton Fabric',
          quantityIssued: 650,
          unit: 'Metres',
          issuedAt: new Date(now - 19 * day),
        },
        {
          material: byCode['THR-001']._id,
          materialCode: 'THR-001',
          materialName: 'Sewing Thread',
          quantityIssued: 40,
          unit: 'Rolls',
          issuedAt: new Date(now - 19 * day),
        },
      ],
      materialsIssuedAt: new Date(now - 19 * day),
      completedAt: new Date(now - 4 * day),
      finishedGoodsPosted: true,
    },
    {
      productionOrderId: 'PO-2026-002',
      productName: 'Corporate Pique Polo Shirts',
      productCategory: 'Polo Shirts',
      orderQuantity: 350,
      plannedStartDate: new Date(now - 10 * day),
      expectedCompletionDate: new Date(now + 3 * day),
      productionStatus: 'Quality Inspection',
      assignedDepartment: 'Sewing Line B',
      notes: '3-button placket with embroidered crest',
      issuedMaterials: [
        {
          material: byCode['FAB-002']._id,
          materialCode: 'FAB-002',
          materialName: 'Polyester Fabric',
          quantityIssued: 420,
          unit: 'Metres',
          issuedAt: new Date(now - 9 * day),
        },
        {
          material: byCode['BTN-001']._id,
          materialCode: 'BTN-001',
          materialName: 'Buttons',
          quantityIssued: 1050,
          unit: 'Units',
          issuedAt: new Date(now - 9 * day),
        },
      ],
      materialsIssuedAt: new Date(now - 9 * day),
    },
    {
      productionOrderId: 'PO-2026-003',
      productName: 'Slim Fit Oxford Casual Shirts',
      productCategory: 'Casual Shirts',
      orderQuantity: 250,
      plannedStartDate: new Date(now - 3 * day),
      expectedCompletionDate: new Date(now + 10 * day),
      productionStatus: 'In Progress',
      assignedDepartment: 'Sewing Line A',
      notes: 'Long sleeve button-down collar',
    },
    {
      productionOrderId: 'PO-2026-004',
      productName: 'Athletic Dry-Fit T-Shirts',
      productCategory: 'T-Shirts',
      orderQuantity: 400,
      plannedStartDate: new Date(now + 2 * day),
      expectedCompletionDate: new Date(now + 14 * day),
      productionStatus: 'Pending',
      assignedDepartment: 'Cutting Department',
      notes: 'Awaiting fabric allocation from Rack A-02',
    },
  ]);

  const orderByCode = Object.fromEntries(orders.map((o) => [o.productionOrderId, o]));

  console.log('Seeding quality inspections...');
  await QualityInspection.insertMany([
    {
      inspectionId: 'QC-2026-001',
      productionOrder: orderByCode['PO-2026-001']._id,
      productionOrderId: 'PO-2026-001',
      productName: 'Classic Crew Neck T-Shirts (Navy)',
      inspectedQuantity: 500,
      passedQuantity: 492,
      rejectedQuantity: 8,
      defectDescription: 'Minor neckline rib tension variance on 8 units',
      inspectionDate: new Date(now - 4 * day),
      inspector: 'Ayesha Perera',
      flaggedForReview: true,
      reviewStatus: 'Reviewed',
    },
    {
      inspectionId: 'QC-2026-002',
      productionOrder: orderByCode['PO-2026-002']._id,
      productionOrderId: 'PO-2026-002',
      productName: 'Corporate Pique Polo Shirts',
      inspectedQuantity: 350,
      passedQuantity: 332,
      rejectedQuantity: 18,
      defectDescription: 'Placket button alignment and loose hem stitching',
      inspectionDate: new Date(now - 1 * day),
      inspector: 'Ruwan Jayasinghe',
      flaggedForReview: true,
      reviewStatus: 'Flagged for Review',
    },
  ]);

  console.log('Seeding finished goods...');
  await FinishedGood.insertMany([
    {
      productCode: 'FG-TSH-001',
      productName: 'Classic Crew Neck T-Shirts (Navy)',
      productionOrder: orderByCode['PO-2026-001']._id,
      productionOrderId: 'PO-2026-001',
      availableQuantity: 492,
      passedQuantity: 492,
      warehouseLocation: 'FG Warehouse A - Bay 2',
      dateReceived: new Date(now - 4 * day),
      notes: 'Packed in 20 export cartons',
    },
  ]);

  console.log('Seeding IT helpdesk tickets...');
  await HelpdeskTicket.insertMany([
    {
      ticketId: 'TKT-2026-001',
      issueTitle: 'Barcode label printer offline at Finishing Bay 1',
      issueDescription: 'Zebra thermal printer not responding to print queue from ERP terminal.',
      reportedBy: 'Kamal Silva',
      department: 'Inventory & Warehouse',
      priority: 'High',
      assignedTo: 'Nimal Fernando',
      status: 'Open',
      createdDate: new Date(now - 1 * day),
    },
    {
      ticketId: 'TKT-2026-002',
      issueTitle: 'Sewing Line B tablet Wi-Fi intermittent drop',
      issueDescription: 'Production floor tablet disconnects every 30 minutes near pillar 4.',
      reportedBy: 'Dilani Rodrigo',
      department: 'Sewing Line B',
      priority: 'Medium',
      assignedTo: 'Sahan Bandara',
      status: 'In Progress',
      createdDate: new Date(now - 2 * day),
    },
    {
      ticketId: 'TKT-2026-003',
      issueTitle: 'QC scale USB serial driver update',
      issueDescription: 'Digital GSM scale driver needed reinstallation after Windows update.',
      reportedBy: 'Ayesha Perera',
      department: 'Quality Assurance',
      priority: 'Low',
      assignedTo: 'Nimal Fernando',
      status: 'Resolved',
      createdDate: new Date(now - 5 * day),
      resolutionNotes: 'Reinstalled FTDI VCP driver and verified scale readings.',
      resolvedAt: new Date(now - 4 * day),
    },
  ]);

  console.log('ApparelFlow ERP database seeded successfully.');
  await mongoose.connection.close();
};

seedData().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
