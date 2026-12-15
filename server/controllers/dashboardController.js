import Material from '../models/Material.js';
import ProductionOrder from '../models/ProductionOrder.js';
import HelpdeskTicket from '../models/HelpdeskTicket.js';
import QualityInspection from '../models/QualityInspection.js';
import FinishedGood from '../models/FinishedGood.js';
import { asyncHandler } from '../utils/ApiError.js';

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const timeframe = req.query.timeframe || '6m';
  const now = new Date();

  let dateFilter = {};
  if (timeframe === '1m') {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    dateFilter = { plannedStartDate: { $gte: startOfMonth } };
  } else if (timeframe === '6m') {
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    dateFilter = { plannedStartDate: { $gte: sixMonthsAgo } };
  }

  const [
    materials,
    productionOrders,
    openTicketCount,
    recentProductionOrders,
    recentTickets,
    flaggedInspectionCount,
    finishedGoodsCount,
  ] = await Promise.all([
    Material.find().lean(),
    ProductionOrder.find(dateFilter).lean(),
    HelpdeskTicket.countDocuments({ status: { $in: ['Open', 'In Progress', 'Pending'] } }),
    ProductionOrder.find(dateFilter).sort({ createdAt: -1 }).limit(5).lean(),
    HelpdeskTicket.find().sort({ createdDate: -1 }).limit(5).lean(),
    QualityInspection.countDocuments({ flaggedForReview: true, reviewStatus: 'Flagged for Review' }),
    FinishedGood.countDocuments(),
  ]);

  const totalRawMaterials = materials.length;
  const totalInventoryValue = Number(
    materials.reduce((sum, m) => sum + (m.quantity || 0) * (m.unitCost || 0), 0).toFixed(2)
  );
  const lowStockCount = materials.filter((m) => m.quantity <= m.reorderLevel).length;

  const activeStatuses = new Set(['Pending', 'Materials Issued', 'In Progress', 'Quality Inspection']);
  const activeProductionOrders = productionOrders.filter((o) =>
    activeStatuses.has(o.productionStatus)
  ).length;
  const completedProductionOrders = productionOrders.filter(
    (o) => o.productionStatus === 'Completed'
  ).length;

  // Chart 1: Monthly production overview (1 month or last 6 months)
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlyMap = new Map();
  const monthsBack = timeframe === '1m' ? 0 : 5;
  for (let i = monthsBack; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthlyMap.set(key, {
      month: `${monthNames[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
      plannedQty: 0,
      completedQty: 0,
      orders: 0,
    });
  }

  for (const order of productionOrders) {
    const d = new Date(order.plannedStartDate || order.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthlyMap.has(key)) {
      const entry = monthlyMap.get(key);
      entry.plannedQty += order.orderQuantity || 0;
      if (order.productionStatus === 'Completed') {
        entry.completedQty += order.orderQuantity || 0;
      }
      entry.orders += 1;
    }
  }
  const monthlyProductionOverview = Array.from(monthlyMap.values());

  // Chart 2: Inventory stock overview by category
  const categoryMap = new Map();
  for (const m of materials) {
    if (!categoryMap.has(m.category)) {
      categoryMap.set(m.category, {
        category: m.category,
        totalQuantity: 0,
        itemCount: 0,
        lowStockCount: 0,
      });
    }
    const entry = categoryMap.get(m.category);
    entry.totalQuantity += m.quantity || 0;
    entry.itemCount += 1;
    if (m.quantity <= m.reorderLevel) {
      entry.lowStockCount += 1;
    }
  }
  const inventoryStockOverview = Array.from(categoryMap.values());

  // Chart 3: Production order status distribution
  const statusMap = new Map();
  for (const order of productionOrders) {
    statusMap.set(order.productionStatus, (statusMap.get(order.productionStatus) || 0) + 1);
  }
  const productionStatusDistribution = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  res.status(200).json({
    success: true,
    data: {
      metrics: {
        totalRawMaterials,
        totalInventoryValue,
        lowStockCount,
        activeProductionOrders,
        completedProductionOrders,
        openHelpdeskTickets: openTicketCount,
        flaggedInspections: flaggedInspectionCount,
        finishedGoodsBatches: finishedGoodsCount,
      },
      charts: {
        monthlyProductionOverview,
        inventoryStockOverview,
        productionStatusDistribution,
      },
      recentProductionOrders,
      recentTickets,
    },
  });
});
