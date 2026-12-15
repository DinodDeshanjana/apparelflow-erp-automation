import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Home,
  Boxes,
  DollarSign,
  AlertTriangle,
  Factory,
  CheckCircle2,
  LifeBuoy,
  Download,
  Calendar,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  ChevronDown,
  Check,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { dashboardApi } from '../services/erpApi';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import { formatCurrency, formatDate, formatNumber } from '../utils/formatters';

const STATUS_CHART_COLORS = {
  Completed: '#10b981',
  'In Progress': '#3b82f6',
  'Quality Inspection': '#8b5cf6',
  'Materials Issued': '#6366f1',
  Pending: '#f97316',
  Cancelled: '#ef4444',
};
const FALLBACK_PIE_COLORS = ['#f97316', '#8b5cf6', '#10b981', '#3b82f6', '#f59e0b', '#ef4444'];

const TIMEFRAME_OPTIONS = [
  { value: '6m', label: 'Last 6 Months' },
  { value: '1m', label: 'This Month' },
  { value: 'all', label: 'All Time' },
];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [timeframe, setTimeframe] = useState('6m');
  const [timeframeOpen, setTimeframeOpen] = useState(false);
  const timeframeRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (timeframeRef.current && !timeframeRef.current.contains(e.target)) {
        setTimeframeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getSummary({ timeframe });
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard summary');
    } finally {
      setLoading(false);
    }
  }, [timeframe]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleDownloadReport = () => {
    if (!data) return;
    const metrics = data.metrics || {};
    const rows = [
      ['Metric', 'Value'],
      ['Total Raw Materials', metrics.totalRawMaterials ?? 0],
      ['Total Inventory Value (USD)', metrics.totalInventoryValue ?? 0],
      ['Low Stock Alerts', metrics.lowStockCount ?? 0],
      ['Active Production Orders', metrics.activeProductionOrders ?? 0],
      ['Completed Production Orders', metrics.completedProductionOrders ?? 0],
      ['Open Helpdesk Tickets', metrics.openHelpdeskTickets ?? 0],
      [],
      ['Recent Production Orders', 'Product', 'Quantity', 'Status', 'Department'],
      ...(data.recentProductionOrders || []).map((o) => [
        o.productionOrderId,
        o.productName,
        o.orderQuantity,
        o.productionStatus,
        o.assignedDepartment,
      ]),
    ];

    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `apparelflow-erp-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return <LoadingSpinner label="Loading ERP analytics..." />;
  }

  if (error) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-6 flex items-center justify-between shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-rose-900">Unable to load dashboard</h2>
          <p className="text-xs text-rose-600 mt-1">{error}</p>
        </div>
        <button
          type="button"
          onClick={fetchDashboard}
          className="px-4 py-2 text-xs font-semibold bg-rose-600 text-white rounded-full hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const charts = data?.charts || {};
  const recentOrders = data?.recentProductionOrders || [];
  const recentTickets = data?.recentTickets || [];

  const totalOrders =
    (metrics.activeProductionOrders || 0) + (metrics.completedProductionOrders || 0);
  const completionRate =
    totalOrders > 0
      ? Math.round(((metrics.completedProductionOrders || 0) / totalOrders) * 100)
      : 0;

  // Semi-circular gauge SVG calculations
  const radius = 74;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-600/20">
            <Home className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
            <p className="text-xs text-slate-400">
              Live manufacturing & inventory analytics
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchDashboard}
            title="Refresh data"
            className="h-10 w-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 shadow-sm"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <div className="relative" ref={timeframeRef}>
            <button
              type="button"
              onClick={() => setTimeframeOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={timeframeOpen}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {TIMEFRAME_OPTIONS.find((o) => o.value === timeframe)?.label || 'Last 6 Months'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                  timeframeOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {timeframeOpen && (
              <div
                role="listbox"
                className="absolute right-0 mt-2 w-44 bg-white rounded-2xl border border-slate-100 shadow-[0_12px_32px_rgba(15,23,42,0.12)] py-1.5 z-40"
              >
                {TIMEFRAME_OPTIONS.map((opt) => {
                  const selected = opt.value === timeframe;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        setTimeframe(opt.value);
                        setTimeframeOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors ${
                        selected
                          ? 'bg-orange-50 text-orange-600 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-orange-500" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-white rounded-full shadow-[0_8px_20px_rgba(16,185,129,0.28)] transition-colors"
          >
            <Download className="h-4 w-4" />
            Download Report
          </button>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Total Raw Materials"
          value={formatNumber(metrics.totalRawMaterials)}
          badgeText="Active SKUs"
          icon={Boxes}
          tone="emerald"
        />
        <StatCard
          title="Total Inventory Value"
          value={formatCurrency(metrics.totalInventoryValue)}
          badgeText={`${formatNumber(metrics.lowStockCount)} Low Stock`}
          icon={DollarSign}
          tone={metrics.lowStockCount > 0 ? 'orange' : 'emerald'}
        />
        <StatCard
          title="Active Production Orders"
          value={formatNumber(metrics.activeProductionOrders)}
          badgeText={`${formatNumber(metrics.completedProductionOrders)} Completed`}
          icon={Factory}
          tone="purple"
        />
      </div>

      {/* Secondary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Low-Stock Alerts"
          value={formatNumber(metrics.lowStockCount)}
          badgeText={metrics.lowStockCount > 0 ? 'Needs Reorder' : 'Healthy'}
          icon={AlertTriangle}
          tone={metrics.lowStockCount > 0 ? 'orange' : 'emerald'}
        />
        <StatCard
          title="Completed Orders"
          value={formatNumber(metrics.completedProductionOrders)}
          badgeText={`${formatNumber(metrics.finishedGoodsBatches)} FG Batches`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Open Helpdesk Tickets"
          value={formatNumber(metrics.openHelpdeskTickets)}
          badgeText="IT Queue"
          icon={LifeBuoy}
          tone={metrics.openHelpdeskTickets > 0 ? 'rose' : 'navy'}
        />
      </div>

      {/* Main Bento Grid: Spline Chart + Insights + Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left 2/3: Monthly Production Overview */}
        <div className="bg-white rounded-2xl p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80 lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Production Output Over Time
              </h2>
              <div className="mt-3 flex items-center gap-4">
                <div className="h-11 w-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-700">
                  <Factory className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Total Active & Completed</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-2xl font-bold text-slate-900">
                      {formatNumber(totalOrders)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600">
                      {metrics.completedProductionOrders || 0} Done
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-600">
                      {metrics.activeProductionOrders || 0} Active
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <Link
              to="/production"
              className="px-4 py-1.5 rounded-full border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 shrink-0"
            >
              View Orders
            </Link>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyProductionOverview || []}>
                <defs>
                  <linearGradient id="orangeArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#94a3b8' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: '#94a3b8' }}
                />
                <Tooltip
                  cursor={{ stroke: '#f97316', strokeWidth: 1, strokeDasharray: '4 4' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #f1f5f9',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="plannedQty"
                  name="Planned Qty"
                  stroke="#f97316"
                  strokeWidth={2.5}
                  fill="url(#orangeArea)"
                />
                <Area
                  type="monotone"
                  dataKey="completedQty"
                  name="Completed Qty"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right 1/3 Column */}
        <div className="space-y-5">
          {/* Promo / Quick Action Card */}
          <div className="bg-white rounded-2xl p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Floor Operations</h3>
              <p className="text-xs text-slate-400 mt-1">
                Issue raw materials & track quality checks in real time.
              </p>
              <Link
                to="/inventory"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-full bg-gradient-to-r from-orange-500 to-orange-400 text-white text-xs font-semibold shadow-md shadow-orange-500/20 hover:opacity-95"
              >
                Manage Stock
              </Link>
            </div>
            <div className="h-14 w-14 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
              <TrendingUp className="h-7 w-7" />
            </div>
          </div>

          {/* Semi-Circular Gauge Card */}
          <div className="bg-white rounded-2xl p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900">Order Completion</h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-600">
                Live Rate
              </span>
            </div>

            <div className="flex flex-col items-center">
              <svg width="190" height="110" viewBox="0 0 190 110" className="overflow-visible">
                <defs>
                  <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="100%" stopColor="#f97316" />
                  </linearGradient>
                </defs>
                <path
                  d="M 21 95 A 74 74 0 0 1 169 95"
                  fill="none"
                  stroke="#fff7ed"
                  strokeWidth="22"
                  strokeLinecap="round"
                />
                <path
                  d="M 21 95 A 74 74 0 0 1 169 95"
                  fill="none"
                  stroke="url(#gaugeGrad)"
                  strokeWidth="22"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="-mt-11 text-center">
                <p className="text-2xl font-bold text-slate-900">{completionRate}%</p>
                <p className="text-[11px] font-semibold text-emerald-600">
                  {metrics.completedProductionOrders || 0} of {totalOrders} orders
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <div>
                <span className="text-slate-400">Active: </span>
                <span className="font-bold text-slate-800">
                  {formatNumber(metrics.activeProductionOrders)}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Flagged QC: </span>
                <span className="font-bold text-slate-800">
                  {formatNumber(metrics.flaggedInspections)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inventory & Status Distribution Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Inventory Stock Overview
              </h2>
              <p className="text-xs text-slate-400">
                Available stock quantities across raw material categories
              </p>
            </div>
            <Link
              to="/inventory"
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
            >
              Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.inventoryStockOverview || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(139, 92, 246, 0.08)', radius: 8 }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #f1f5f9',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                    padding: '8px 12px',
                  }}
                />
                <Bar
                  dataKey="totalQuantity"
                  name="On-Hand Stock"
                  fill="#8b5cf6"
                  activeBar={{ fill: '#7c3aed' }}
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80 flex flex-col justify-between">
          <div className="mb-2">
            <h2 className="text-base font-bold text-slate-900">
              Order Status Mix
            </h2>
            <p className="text-xs text-slate-400">Distribution across stages</p>
          </div>
          {(charts.productionStatusDistribution || []).length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-400">
              No production orders yet
            </div>
          ) : (
            <>
              <div className="h-48 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={charts.productionStatusDistribution}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {charts.productionStatusDistribution.map((entry, idx) => (
                        <Cell
                          key={entry.status}
                          fill={
                            STATUS_CHART_COLORS[entry.status] ||
                            FALLBACK_PIE_COLORS[idx % FALLBACK_PIE_COLORS.length]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      wrapperStyle={{ zIndex: 30 }}
                      formatter={(value, name) => [
                        `${value} ${value === 1 ? 'order' : 'orders'}`,
                        name,
                      ]}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '12px',
                        border: '1px solid #f1f5f9',
                        boxShadow: '0 8px 24px rgba(15,23,42,0.10)',
                        fontSize: '12px',
                        padding: '8px 12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 z-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold text-slate-900 leading-none">
                    {formatNumber(totalOrders)}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 mt-1">
                    Orders
                  </span>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                {charts.productionStatusDistribution.map((entry, idx) => {
                  const color =
                    STATUS_CHART_COLORS[entry.status] ||
                    FALLBACK_PIE_COLORS[idx % FALLBACK_PIE_COLORS.length];
                  return (
                    <div key={entry.status} className="flex items-center gap-1.5 text-xs text-slate-600">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span>{entry.status}</span>
                      <span className="font-semibold text-slate-800">({entry.count})</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Recent Activity Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent Production Orders</h2>
            <Link
              to="/production"
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentOrders.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-slate-400">
                No production orders recorded.
              </p>
            ) : (
              recentOrders.map((order) => (
                <div
                  key={order._id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {order.productionOrderId} — {order.productName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {formatNumber(order.orderQuantity)} pcs • {order.assignedDepartment} • Due{' '}
                      {formatDate(order.expectedCompletionDate)}
                    </p>
                  </div>
                  <StatusBadge status={order.productionStatus} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-[0_4px_20px_rgba(15,23,42,0.03)] border border-slate-100/80 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Recent IT Helpdesk Tickets</h2>
            <Link
              to="/helpdesk"
              className="text-xs font-semibold text-orange-600 hover:text-orange-700 inline-flex items-center gap-1"
            >
              View Queue <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentTickets.length === 0 ? (
              <p className="px-6 py-8 text-center text-sm text-slate-400">
                No support tickets logged.
              </p>
            ) : (
              recentTickets.map((ticket) => (
                <div
                  key={ticket._id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {ticket.ticketId} — {ticket.issueTitle}
                    </p>
                    <p className="text-xs text-slate-400">
                      {ticket.department} • {ticket.reportedBy} • {formatDate(ticket.createdDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={ticket.priority} />
                    <StatusBadge status={ticket.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
