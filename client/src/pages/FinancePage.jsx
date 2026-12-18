import { useEffect, useState, useCallback } from 'react';
import { Plus, Eye, Pencil, Trash2, TrendingUp, TrendingDown, Wallet, Banknote } from 'lucide-react';
import { financialApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import ConfirmationDialog from '../components/ConfirmationDialog';
import StatCard from '../components/StatCard';
import { formatCurrency, formatDate } from '../utils/formatters';

const TYPES = ['Income', 'Expense'];
const INCOME_CATEGORIES = [
  'Sales Revenue',
  'Service Income',
  'Commission',
  'Export Incentive',
  'Other Income',
];
const EXPENSE_CATEGORIES = [
  'Raw Material Purchase',
  'Payroll',
  'Utilities',
  'Rent',
  'Transport & Logistics',
  'Maintenance',
  'Marketing',
  'Other Expense',
];
const DEPARTMENTS = [
  'Finance & Admin',
  'Cutting Department',
  'Sewing Line A',
  'Sewing Line B',
  'Quality Assurance',
  'Inventory & Warehouse',
  'Export & Logistics',
];

const categoriesFor = (type) =>
  type === 'Income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

const INITIAL_CREATE = {
  type: 'Income',
  category: 'Sales Revenue',
  amount: '',
  transactionDate: new Date().toISOString().split('T')[0],
  department: 'Finance & Admin',
  reference: '',
  description: '',
  recordedBy: '',
};

export default function FinancePage() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_CREATE);
  const [detailTxn, setDetailTxn] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, summaryRes] = await Promise.all([
        financialApi.getAll({
          search: search || undefined,
          type: typeFilter !== 'All' ? typeFilter : undefined,
          category: categoryFilter !== 'All' ? categoryFilter : undefined,
        }),
        financialApi.getSummary(),
      ]);
      setTransactions(listRes.data || []);
      setSummary(summaryRes.data || null);
    } catch (err) {
      setError(err.message || 'Failed to load financial transactions');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, categoryFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const toPayload = (form) => ({
    ...form,
    amount: Number(form.amount),
  });

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = toPayload(createForm);
      if (!payload.reference.trim()) delete payload.reference;
      if (!payload.recordedBy.trim()) delete payload.recordedBy;
      await financialApi.create(payload);
      showToast('Transaction recorded');
      setCreateOpen(false);
      setCreateForm(INITIAL_CREATE);
      fetchData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (txn) => {
    setEditTarget(txn);
    setEditForm({
      type: txn.type,
      category: txn.category,
      amount: String(txn.amount),
      transactionDate: txn.transactionDate ? new Date(txn.transactionDate).toISOString().split('T')[0] : '',
      department: txn.department,
      reference: txn.reference || '',
      description: txn.description || '',
      recordedBy: txn.recordedBy || '',
    });
    setFormError('');
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await financialApi.update(editTarget._id, toPayload(editForm));
      showToast(`Updated transaction ${editTarget.transactionId}`);
      setEditTarget(null);
      fetchData();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await financialApi.remove(deleteTarget._id);
      showToast(`Deleted transaction ${deleteTarget.transactionId}`);
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'transactionId',
      header: 'Transaction ID',
      render: (row) => <span className="font-semibold text-navy-900">{row.transactionId}</span>,
    },
    {
      key: 'transactionDate',
      header: 'Date',
      render: (row) => <span className="text-xs text-slate-500">{formatDate(row.transactionDate)}</span>,
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => <StatusBadge status={row.type} />,
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.category}</div>
          <div className="text-xs text-slate-500">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => (
        <div className="max-w-[260px]">
          <div className="text-slate-700 truncate">{row.description || '—'}</div>
          {row.reference && <div className="text-xs text-slate-400">Ref: {row.reference}</div>}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span
          className={`font-semibold ${row.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'}`}
        >
          {row.type === 'Income' ? '+' : '-'}
          {formatCurrency(row.amount)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="View Transaction"
            onClick={() => setDetailTxn(row)}
            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Edit Transaction"
            onClick={() => openEditModal(row)}
            className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Delete"
            onClick={() => setDeleteTarget(row)}
            className="p-1.5 text-rose-700 hover:bg-rose-50 rounded"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Track income and expenses across the factory with a live financial summary
        </p>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" />
          Record Transaction
        </button>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-md text-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 rounded-md text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Income"
          value={formatCurrency(summary?.totalIncome || 0)}
          icon={TrendingUp}
          badgeText={`${summary?.incomeCount || 0} entries`}
          tone="emerald"
        />
        <StatCard
          title="Total Expenses"
          value={formatCurrency(summary?.totalExpense || 0)}
          icon={TrendingDown}
          badgeText={`${summary?.expenseCount || 0} entries`}
          tone="rose"
        />
        <StatCard
          title="Net Balance"
          value={formatCurrency(summary?.netBalance || 0)}
          icon={Wallet}
          badgeText={(summary?.netBalance || 0) >= 0 ? 'Surplus' : 'Deficit'}
          tone="blue"
        />
        <StatCard
          title="Transactions"
          value={summary?.transactionCount || 0}
          icon={Banknote}
          badgeText="All time"
          tone="navy"
        />
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by ID, category, reference, or description..."
          className="w-full md:w-80"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Types</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Categories</option>
            {[...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={transactions}
        loading={loading}
        emptyMessage="No financial transactions match the current filters."
      />

      {/* Create Transaction Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Record Financial Transaction"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Type"
              name="type"
              type="select"
              value={createForm.type}
              onChange={(e) =>
                setCreateForm({
                  ...createForm,
                  type: e.target.value,
                  category:
                    e.target.value === 'Income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                })
              }
              options={TYPES}
              required
            />
            <FormInput
              label="Category"
              name="category"
              type="select"
              value={createForm.category}
              onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
              options={categoriesFor(createForm.type)}
              required
            />
            <FormInput
              label="Amount (USD)"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={createForm.amount}
              onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
              placeholder="e.g., 1250.00"
              required
            />
            <FormInput
              label="Transaction Date"
              name="transactionDate"
              type="date"
              value={createForm.transactionDate}
              onChange={(e) => setCreateForm({ ...createForm, transactionDate: e.target.value })}
              required
            />
            <FormInput
              label="Department"
              name="department"
              type="select"
              value={createForm.department}
              onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
              options={DEPARTMENTS}
              required
            />
            <FormInput
              label="Reference"
              name="reference"
              value={createForm.reference}
              onChange={(e) => setCreateForm({ ...createForm, reference: e.target.value })}
              placeholder="e.g., INV-2026-043"
            />
          </div>
          <FormInput
            label="Description"
            name="description"
            type="textarea"
            value={createForm.description}
            onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
            placeholder="What was this transaction for?"
            required
          />
          <FormInput
            label="Recorded By"
            name="recordedBy"
            value={createForm.recordedBy}
            onChange={(e) => setCreateForm({ ...createForm, recordedBy: e.target.value })}
            placeholder="e.g., Thilini Jayawardena"
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Transaction Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Transaction — ${editTarget?.transactionId || ''}`}
        size="lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Type"
              name="type"
              type="select"
              value={editForm.type}
              onChange={(e) =>
                setEditForm({
                  ...editForm,
                  type: e.target.value,
                  category:
                    e.target.value === 'Income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
                })
              }
              options={TYPES}
              required
            />
            <FormInput
              label="Category"
              name="category"
              type="select"
              value={editForm.category}
              onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
              options={categoriesFor(editForm.type)}
              required
            />
            <FormInput
              label="Amount (USD)"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={editForm.amount}
              onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
              required
            />
            <FormInput
              label="Transaction Date"
              name="transactionDate"
              type="date"
              value={editForm.transactionDate}
              onChange={(e) => setEditForm({ ...editForm, transactionDate: e.target.value })}
              required
            />
            <FormInput
              label="Department"
              name="department"
              type="select"
              value={editForm.department}
              onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
              options={DEPARTMENTS}
              required
            />
            <FormInput
              label="Reference"
              name="reference"
              value={editForm.reference}
              onChange={(e) => setEditForm({ ...editForm, reference: e.target.value })}
              placeholder="e.g., INV-2026-043"
            />
          </div>
          <FormInput
            label="Description"
            name="description"
            type="textarea"
            value={editForm.description}
            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            placeholder="What was this transaction for?"
            required
          />
          <FormInput
            label="Recorded By"
            name="recordedBy"
            value={editForm.recordedBy}
            onChange={(e) => setEditForm({ ...editForm, recordedBy: e.target.value })}
            placeholder="e.g., Thilini Jayawardena"
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Transaction Modal */}
      <Modal
        isOpen={Boolean(detailTxn)}
        onClose={() => setDetailTxn(null)}
        title={detailTxn ? `${detailTxn.transactionId} — ${detailTxn.category}` : 'Transaction'}
        size="md"
      >
        {detailTxn && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Type</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailTxn.type} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Amount</p>
                <p
                  className={`font-semibold ${
                    detailTxn.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {detailTxn.type === 'Income' ? '+' : '-'}
                  {formatCurrency(detailTxn.amount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Date</p>
                <p className="font-medium text-navy-900">{formatDate(detailTxn.transactionDate)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-medium text-navy-900">{detailTxn.department}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reference</p>
                <p className="font-medium text-navy-900">{detailTxn.reference || '—'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Recorded By</p>
                <p className="font-medium text-navy-900">{detailTxn.recordedBy || '—'}</p>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Description
              </p>
              <p className="text-slate-700 whitespace-pre-line">
                {detailTxn.description || '—'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Transaction"
        message={`Are you sure you want to delete transaction ${deleteTarget?.transactionId}?`}
        confirmLabel="Delete Transaction"
        loading={submitting}
      />
    </div>
  );
}
