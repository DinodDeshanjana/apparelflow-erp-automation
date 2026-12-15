import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  ArrowUpCircle,
  ArrowDownCircle,
  Eye,
  Pencil,
  Trash2,
  History,
  Boxes,
} from 'lucide-react';
import { materialsApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import ConfirmationDialog from '../components/ConfirmationDialog';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/formatters';

const CATEGORIES = [
  'All',
  'Fabric',
  'Sewing Thread',
  'Buttons',
  'Zippers',
  'Labels',
  'Packaging Materials',
];

const INITIAL_FORM = {
  materialCode: '',
  materialName: '',
  category: 'Fabric',
  description: '',
  quantity: 0,
  unit: 'Metres',
  reorderLevel: 100,
  unitCost: 0,
  warehouseLocation: 'Main Warehouse',
};

export default function InventoryPage() {
  const [activeTab, setActiveTab] = useState('materials');
  const [materials, setMaterials] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [stockModal, setStockModal] = useState({ open: false, type: 'IN', material: null });
  const [stockQty, setStockQty] = useState('');
  const [stockNotes, setStockNotes] = useState('');
  const [stockUser, setStockUser] = useState('Inventory Manager');

  const [detailModal, setDetailModal] = useState({ open: false, material: null, txns: [] });
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchMaterials = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await materialsApi.getAll({
        search: search || undefined,
        category: categoryFilter !== 'All' ? categoryFilter : undefined,
        lowStockOnly: lowStockOnly ? 'true' : undefined,
      });
      setMaterials(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load materials');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, lowStockOnly]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await materialsApi.getTransactions({ limit: 100 });
      setTransactions(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'materials') {
      fetchMaterials();
    } else {
      fetchTransactions();
    }
  }, [activeTab, fetchMaterials, fetchTransactions]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const openCreateModal = () => {
    setEditingMaterial(null);
    setFormData(INITIAL_FORM);
    setFormError('');
    setFormModalOpen(true);
  };

  const openEditModal = (mat) => {
    setEditingMaterial(mat);
    setFormData({
      materialCode: mat.materialCode,
      materialName: mat.materialName,
      category: mat.category,
      description: mat.description || '',
      quantity: mat.quantity,
      unit: mat.unit,
      reorderLevel: mat.reorderLevel,
      unitCost: mat.unitCost || 0,
      warehouseLocation: mat.warehouseLocation || 'Main Warehouse',
    });
    setFormError('');
    setFormModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (Number(formData.quantity) < 0 || Number(formData.reorderLevel) < 0 || Number(formData.unitCost) < 0) {
      setFormError('Quantity, reorder level, and unit cost must be non-negative.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingMaterial) {
        await materialsApi.update(editingMaterial._id, {
          ...formData,
          reorderLevel: Number(formData.reorderLevel),
          unitCost: Number(formData.unitCost),
        });
        showToast(`Updated material ${formData.materialCode}`);
      } else {
        await materialsApi.create({
          ...formData,
          quantity: Number(formData.quantity),
          reorderLevel: Number(formData.reorderLevel),
          unitCost: Number(formData.unitCost),
        });
        showToast(`Added material ${formData.materialCode}`);
      }
      setFormModalOpen(false);
      fetchMaterials();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openStockModal = (type, material) => {
    setStockModal({ open: true, type, material });
    setStockQty('');
    setStockNotes('');
    setFormError('');
  };

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const qty = Number(stockQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Please enter a valid positive quantity.');
      return;
    }
    if (stockModal.type === 'OUT' && qty > stockModal.material.quantity) {
      setFormError(
        `Cannot issue more than available stock (${stockModal.material.quantity} ${stockModal.material.unit}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = { quantity: qty, notes: stockNotes, performedBy: stockUser };
      if (stockModal.type === 'IN') {
        await materialsApi.stockIn(stockModal.material._id, payload);
        showToast(`Stock-in recorded for ${stockModal.material.materialCode}`);
      } else {
        await materialsApi.stockOut(stockModal.material._id, payload);
        showToast(`Stock-out recorded for ${stockModal.material.materialCode}`);
      }
      setStockModal({ open: false, type: 'IN', material: null });
      fetchMaterials();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openDetails = async (mat) => {
    try {
      const res = await materialsApi.getById(mat._id);
      setDetailModal({
        open: true,
        material: res.data.material,
        txns: res.data.transactions || [],
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await materialsApi.remove(deleteTarget._id);
      showToast(`Deleted material ${deleteTarget.materialCode}`);
      setDeleteTarget(null);
      fetchMaterials();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const materialColumns = [
    {
      key: 'materialCode',
      header: 'Code',
      render: (row) => (
        <span className="font-semibold text-navy-900">{row.materialCode}</span>
      ),
    },
    {
      key: 'materialName',
      header: 'Material Name',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.materialName}</div>
          <div className="text-xs text-slate-500">{row.warehouseLocation}</div>
        </div>
      ),
    },
    { key: 'category', header: 'Category' },
    {
      key: 'quantity',
      header: 'Available Stock',
      render: (row) => (
        <span className="font-medium">
          {formatNumber(row.quantity)} {row.unit}
        </span>
      ),
    },
    {
      key: 'reorderLevel',
      header: 'Reorder Level',
      render: (row) => `${formatNumber(row.reorderLevel)} ${row.unit}`,
    },
    {
      key: 'unitCost',
      header: 'Unit Cost',
      render: (row) => formatCurrency(row.unitCost),
    },
    {
      key: 'stockStatus',
      header: 'Status',
      render: (row) => <StatusBadge status={row.stockStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Stock In"
            onClick={() => openStockModal('IN', row)}
            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
          >
            <ArrowUpCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Stock Out"
            onClick={() => openStockModal('OUT', row)}
            className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
          >
            <ArrowDownCircle className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="View Details"
            onClick={() => openDetails(row)}
            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Edit"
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

  const transactionColumns = [
    {
      key: 'transactionId',
      header: 'Transaction ID',
      render: (row) => <span className="font-mono text-xs font-semibold text-navy-900">{row.transactionId}</span>,
    },
    {
      key: 'materialCode',
      header: 'Material',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">{row.materialCode}</span>
          <span className="text-slate-500 ml-1.5 text-xs">{row.materialName}</span>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Movement',
      render: (row) => <StatusBadge status={row.type} />,
    },
    {
      key: 'quantity',
      header: 'Quantity',
      render: (row) => <span className="font-medium">{formatNumber(row.quantity)}</span>,
    },
    {
      key: 'balance',
      header: 'Stock Change',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {formatNumber(row.previousQuantity)} → {formatNumber(row.newQuantity)}
        </span>
      ),
    },
    {
      key: 'referenceId',
      header: 'Reference',
      render: (row) => row.referenceId || row.referenceType,
    },
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (row) => <span className="text-xs text-slate-500">{formatDateTime(row.createdAt)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab('materials')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
              activeTab === 'materials'
                ? 'bg-gradient-to-r from-orange-500 to-orange-400 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            Materials Catalog
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('transactions')}
            className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
              activeTab === 'transactions'
                ? 'bg-gradient-to-r from-orange-500 to-orange-400 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Transaction History
          </button>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" />
          Add Material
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

      {activeTab === 'materials' ? (
        <>
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search by code, name, or warehouse..."
              className="w-full md:w-80"
            />
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Low Stock Only
              </label>
            </div>
          </div>

          <DataTable
            columns={materialColumns}
            data={materials}
            loading={loading}
            emptyMessage="No materials match the current filters."
          />
        </>
      ) : (
        <DataTable
          columns={transactionColumns}
          data={transactions}
          loading={loading}
          emptyMessage="No inventory transactions recorded yet."
        />
      )}

      {/* Add / Edit Material Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingMaterial ? `Edit Material (${editingMaterial.materialCode})` : 'Add New Material'}
        size="lg"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Material Code"
              name="materialCode"
              value={formData.materialCode}
              onChange={(e) => setFormData({ ...formData, materialCode: e.target.value })}
              placeholder="e.g., FAB-001"
              required
              disabled={Boolean(editingMaterial)}
            />
            <FormInput
              label="Material Name"
              name="materialName"
              value={formData.materialName}
              onChange={(e) => setFormData({ ...formData, materialName: e.target.value })}
              placeholder="e.g., Cotton Fabric"
              required
            />
            <FormInput
              label="Category"
              name="category"
              type="select"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              options={CATEGORIES.filter((c) => c !== 'All')}
              required
            />
            <FormInput
              label="Unit"
              name="unit"
              value={formData.unit}
              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
              placeholder="e.g., Metres, Rolls, Units"
              required
            />
            <FormInput
              label="Initial Quantity"
              name="quantity"
              type="number"
              min="0"
              step="any"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              disabled={Boolean(editingMaterial)}
              helperText={editingMaterial ? 'Use Stock-In / Stock-Out to adjust stock' : ''}
              required
            />
            <FormInput
              label="Reorder Level"
              name="reorderLevel"
              type="number"
              min="0"
              step="any"
              value={formData.reorderLevel}
              onChange={(e) => setFormData({ ...formData, reorderLevel: e.target.value })}
              required
            />
            <FormInput
              label="Unit Cost (USD)"
              name="unitCost"
              type="number"
              min="0"
              step="0.01"
              value={formData.unitCost}
              onChange={(e) => setFormData({ ...formData, unitCost: e.target.value })}
            />
            <FormInput
              label="Warehouse Location"
              name="warehouseLocation"
              value={formData.warehouseLocation}
              onChange={(e) => setFormData({ ...formData, warehouseLocation: e.target.value })}
              placeholder="e.g., Rack A-01"
            />
          </div>
          <FormInput
            label="Description"
            name="description"
            type="textarea"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Material specifications, GSM, color, supplier notes..."
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingMaterial ? 'Save Changes' : 'Create Material'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock In / Out Modal */}
      <Modal
        isOpen={stockModal.open}
        onClose={() => setStockModal({ open: false, type: 'IN', material: null })}
        title={stockModal.type === 'IN' ? 'Record Stock-In' : 'Record Stock-Out'}
        subtitle={
          stockModal.material
            ? `${stockModal.material.materialCode} — ${stockModal.material.materialName} (Available: ${stockModal.material.quantity} ${stockModal.material.unit})`
            : ''
        }
        size="sm"
      >
        <form onSubmit={handleStockSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <FormInput
            label={`Quantity (${stockModal.material?.unit || 'Units'})`}
            name="stockQty"
            type="number"
            min="0.01"
            step="any"
            value={stockQty}
            onChange={(e) => setStockQty(e.target.value)}
            required
          />
          <FormInput
            label="Performed By"
            name="stockUser"
            value={stockUser}
            onChange={(e) => setStockUser(e.target.value)}
            required
          />
          <FormInput
            label="Notes"
            name="stockNotes"
            type="textarea"
            value={stockNotes}
            onChange={(e) => setStockNotes(e.target.value)}
            placeholder="Purchase order #, delivery note, or reason..."
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setStockModal({ open: false, type: 'IN', material: null })}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-5 py-2.5 text-xs font-semibold text-white rounded-full shadow-md disabled:opacity-50 ${
                stockModal.type === 'IN'
                  ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20'
                  : 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20'
              }`}
            >
              {submitting ? 'Processing...' : stockModal.type === 'IN' ? 'Confirm Stock-In' : 'Confirm Stock-Out'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Material Detail Modal */}
      <Modal
        isOpen={detailModal.open}
        onClose={() => setDetailModal({ open: false, material: null, txns: [] })}
        title={
          detailModal.material
            ? `${detailModal.material.materialCode} — ${detailModal.material.materialName}`
            : 'Material Details'
        }
        size="lg"
      >
        {detailModal.material && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 text-sm">
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="font-medium text-navy-900">{detailModal.material.category}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Available Stock</p>
                <p className="font-medium text-navy-900">
                  {formatNumber(detailModal.material.quantity)} {detailModal.material.unit}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reorder Level</p>
                <p className="font-medium text-navy-900">
                  {formatNumber(detailModal.material.reorderLevel)} {detailModal.material.unit}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailModal.material.stockStatus} />
                </div>
              </div>
            </div>
            {detailModal.material.description && (
              <p className="text-sm text-slate-600">{detailModal.material.description}</p>
            )}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Recent Stock Movements
              </h3>
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200 max-h-60 overflow-y-auto">
                {detailModal.txns.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">No transactions recorded.</p>
                ) : (
                  detailModal.txns.map((t) => (
                    <div key={t._id} className="px-3 py-2 flex items-center justify-between text-xs">
                      <div>
                        <StatusBadge status={t.type} />
                        <span className="ml-2 font-medium text-slate-800">
                          {formatNumber(t.quantity)} ({formatNumber(t.previousQuantity)} →{' '}
                          {formatNumber(t.newQuantity)})
                        </span>
                        {t.notes && <span className="ml-2 text-slate-500">— {t.notes}</span>}
                      </div>
                      <span className="text-slate-400">{formatDateTime(t.createdAt)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Material"
        message={`Are you sure you want to delete ${deleteTarget?.materialCode} (${deleteTarget?.materialName})? This action cannot be undone.`}
        confirmLabel="Delete Material"
        loading={submitting}
      />
    </div>
  );
}
