import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil } from 'lucide-react';
import { finishedGoodsApi, productionApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import { formatDate, formatNumber } from '../utils/formatters';

export default function FinishedGoodsPage() {
  const [items, setItems] = useState([]);
  const [eligibleOrders, setEligibleOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [createForm, setCreateForm] = useState({
    productCode: '',
    productionOrder: '',
    warehouseLocation: 'FG Warehouse A',
    dateReceived: new Date().toISOString().split('T')[0],
    notes: '',
  });

  const [editForm, setEditForm] = useState({
    availableQuantity: '',
    warehouseLocation: '',
    notes: '',
  });

  const fetchFinishedGoods = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await finishedGoodsApi.getAll({ search: search || undefined });
      setItems(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load finished goods');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    fetchFinishedGoods();
  }, [fetchFinishedGoods]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const openCreateModal = async () => {
    setFormError('');
    try {
      const res = await productionApi.getAll();
      const eligible = (res.data || []).filter(
        (o) => !o.finishedGoodsPosted && o.productionStatus !== 'Cancelled'
      );
      setEligibleOrders(eligible);
      setCreateForm({
        productCode: '',
        productionOrder: eligible[0]?._id || '',
        warehouseLocation: 'FG Warehouse A',
        dateReceived: new Date().toISOString().split('T')[0],
        notes: '',
      });
      setCreateOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = { ...createForm };
      if (!payload.productCode.trim()) delete payload.productCode;
      await finishedGoodsApi.create(payload);
      showToast('Quality-approved finished goods added to warehouse');
      setCreateOpen(false);
      fetchFinishedGoods();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (row) => {
    setEditItem(row);
    setEditForm({
      availableQuantity: String(row.availableQuantity),
      warehouseLocation: row.warehouseLocation,
      notes: row.notes || '',
    });
    setFormError('');
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const qty = Number(editForm.availableQuantity);
    if (!Number.isFinite(qty) || qty < 0) {
      setFormError('Available quantity cannot be negative.');
      return;
    }
    if (qty > editItem.passedQuantity) {
      setFormError(
        `Available quantity (${qty}) cannot exceed passed quantity (${editItem.passedQuantity}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      await finishedGoodsApi.update(editItem._id, {
        availableQuantity: qty,
        warehouseLocation: editForm.warehouseLocation,
        notes: editForm.notes,
      });
      showToast(`Updated finished good ${editItem.productCode}`);
      setEditItem(null);
      fetchFinishedGoods();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'productCode',
      header: 'Product Code',
      render: (row) => <span className="font-semibold text-navy-900">{row.productCode}</span>,
    },
    {
      key: 'productName',
      header: 'Product Name',
      render: (row) => <span className="font-medium text-slate-900">{row.productName}</span>,
    },
    { key: 'productionOrderId', header: 'Production Order' },
    {
      key: 'availableQuantity',
      header: 'Available / Approved',
      render: (row) => (
        <span className="font-medium text-slate-900">
          {formatNumber(row.availableQuantity)} / {formatNumber(row.passedQuantity)} pcs
        </span>
      ),
    },
    { key: 'warehouseLocation', header: 'Warehouse Location' },
    {
      key: 'dateReceived',
      header: 'Date Received',
      render: (row) => formatDate(row.dateReceived),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <button
          type="button"
          title="Update Stock / Location"
          onClick={() => openEditModal(row)}
          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
        >
          <Pencil className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Track quality-approved finished garments ready for dispatch
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" />
          Add Approved Finished Goods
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

      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by product code, name, order ID, or warehouse..."
          className="w-full md:w-96"
        />
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        emptyMessage="No finished goods batches recorded yet."
      />

      {/* Add Finished Goods Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Post Quality-Approved Finished Goods"
        subtitle="Only quality-inspected passed quantities are added; duplicate order posting is blocked."
        size="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <FormInput
            label="Production Order"
            name="productionOrder"
            type="select"
            value={createForm.productionOrder}
            onChange={(e) => setCreateForm({ ...createForm, productionOrder: e.target.value })}
            options={eligibleOrders.map((o) => ({
              value: o._id,
              label: `${o.productionOrderId} — ${o.productName} (${o.productionStatus})`,
            }))}
            required
          />
          <FormInput
            label="Product Code"
            name="productCode"
            value={createForm.productCode}
            onChange={(e) => setCreateForm({ ...createForm, productCode: e.target.value })}
            placeholder="Auto-generated if left blank (e.g., FG-TSH-001)"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Warehouse Location"
              name="warehouseLocation"
              value={createForm.warehouseLocation}
              onChange={(e) =>
                setCreateForm({ ...createForm, warehouseLocation: e.target.value })
              }
              required
            />
            <FormInput
              label="Date Received"
              name="dateReceived"
              type="date"
              value={createForm.dateReceived}
              onChange={(e) => setCreateForm({ ...createForm, dateReceived: e.target.value })}
              required
            />
          </div>
          <FormInput
            label="Notes"
            name="notes"
            type="textarea"
            value={createForm.notes}
            onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
            placeholder="Carton count, packaging status, dispatch notes..."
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
              disabled={submitting || eligibleOrders.length === 0}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Posting...' : 'Post to Finished Goods'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Finished Goods Modal */}
      <Modal
        isOpen={Boolean(editItem)}
        onClose={() => setEditItem(null)}
        title={`Update Finished Goods (${editItem?.productCode || ''})`}
        size="sm"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <FormInput
            label="Available Quantity"
            name="availableQuantity"
            type="number"
            min="0"
            max={editItem?.passedQuantity}
            value={editForm.availableQuantity}
            onChange={(e) =>
              setEditForm({ ...editForm, availableQuantity: e.target.value })
            }
            helperText={`Approved quantity: ${editItem?.passedQuantity || 0} pcs`}
            required
          />
          <FormInput
            label="Warehouse Location"
            name="warehouseLocation"
            value={editForm.warehouseLocation}
            onChange={(e) =>
              setEditForm({ ...editForm, warehouseLocation: e.target.value })
            }
            required
          />
          <FormInput
            label="Notes"
            name="notes"
            type="textarea"
            value={editForm.notes}
            onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditItem(null)}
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
    </div>
  );
}
