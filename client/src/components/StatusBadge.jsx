const STATUS_STYLES = {
  // Stock statuses
  'In Stock': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Low Stock': 'bg-amber-50 text-amber-700 border-amber-200',
  'Out of Stock': 'bg-rose-50 text-rose-700 border-rose-200',

  // Transaction types
  STOCK_IN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  STOCK_OUT: 'bg-amber-50 text-amber-700 border-amber-200',
  PRODUCTION_ISSUE: 'bg-blue-50 text-blue-700 border-blue-200',
  ADJUSTMENT: 'bg-slate-100 text-slate-700 border-slate-200',

  // Production statuses
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
  'Materials Issued': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  'Quality Inspection': 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',

  // Quality Control
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Flagged for Review': 'bg-rose-50 text-rose-700 border-rose-200',
  Reviewed: 'bg-blue-50 text-blue-700 border-blue-200',

  // Helpdesk Priority
  Low: 'bg-slate-100 text-slate-700 border-slate-200',
  Medium: 'bg-blue-50 text-blue-700 border-blue-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Critical: 'bg-rose-50 text-rose-700 border-rose-200',

  // Helpdesk Status
  Open: 'bg-blue-50 text-blue-700 border-blue-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',

  // User Approval
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  'Super Admin': 'bg-purple-50 text-purple-700 border-purple-200',

  // Finance
  Income: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Expense: 'bg-rose-50 text-rose-700 border-rose-200',

  // HRM
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'On Leave': 'bg-amber-50 text-amber-700 border-amber-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatusBadge({ status }) {
  const style =
    STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style}`}
    >
      {status}
    </span>
  );
}
