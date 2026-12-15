import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  PackagePlus,
  Eye,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { productionApi, materialsApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import ConfirmationDialog from '../components/ConfirmationDialog';
import { formatDate, formatDateTime, formatNumber, toDateInputValue } from '../utils/formatters';

const STATUSES = [
  'All',
  'Pending',
  'Materials Issued',
  'In Progress',
  'Quality Inspection',
  'Completed',
  'Cancelled',
];

const DEPARTMENTS = [
  'Cutting Department',
  'Sewing Line A',
  'Sewing Line B',
  'Finishing & Pressing',
  'Quality Assurance',
];

const PRODUCT_CATEGORIES = [
  'T-Shirts',
  'Polo Shirts',
  'Casual Shirts',
  'Trousers',
  'Jackets',
];

const getInitialForm = () => {
  const today = new Date().toISOString().split('T')[0];
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  return {
    productionOrderId: '',
    productName: '',
    productCategory: 'T-Shirts',
    orderQuantity: 100,
    plannedStartDate: today,
    expectedCompletionDate: nextWeek,
    assignedDepartment: 'Sewing Line A',
    notes: '',
  };
};

export default function ProductionPage() {
  const [orders, setOrders] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [formData, setFormData] = useState(getInitialForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [issueModal, setIssueModal] = useState({ open: false, order: null });
  const [issueItems, setIssueItems] = useState([{ materialId: '', quantity: '' }]);
  const [issuedBy, setIssuedBy] = useState('Production Supervisor');

  const [detailOrder, setDetailOrder] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await productionApi.getAll({
        search: search || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setOrders(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load production orders');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const openCreateModal = () => {
    setEditingOrder(null);
    setFormData(getInitialForm());
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (order) => {
    setEditingOrder(order);
    setFormData({
      productionOrderId: order.productionOrderId,
      productName: order.productName,
      productCategory: order.productCategory,
      orderQuantity: order.orderQuantity,
      plannedStartDate: toDateInputValue(order.plannedStartDate),
      expectedCompletionDate: toDateInputValue(order.expectedCompletionDate),
      assignedDepartment: order.assignedDepartment,
      notes: order.notes || '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (new Date(formData.expectedCompletionDate) < new Date(formData.plannedStartDate)) {
      setFormError('Expected completion date cannot be earlier than planned start date.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingOrder) {
        await productionApi.update(editingOrder._id, {
          ...formData,
          orderQuantity: Number(formData.orderQuantity),
        });
        showToast(`Updated production order ${editingOrder.productionOrderId}`);
      } else {
        const payload = {
          ...formData,
          orderQuantity: Number(formData.orderQuantity),
        };
        if (!payload.productionOrderId.trim()) delete payload.productionOrderId;
        await productionApi.create(payload);
        showToast('Created new production order');
      }
      setFormOpen(false);
      fetchOrders();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (order, newStatus) => {
    try {
      await productionApi.updateStatus(order._id, newStatus);
      showToast(`Order ${order.productionOrderId} status updated to ${newStatus}`);
      fetchOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  const openIssueModal = async (order) => {
    setFormError('');
    try {
      const res = await materialsApi.getAll();
      const mats = res.data || [];
      setMaterials(mats);
      setIssueItems([{ materialId: mats[0]?._id || '', quantity: '' }]);
      setIssueModal({ open: true, order });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleIssueSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    for (const item of issueItems) {
      if (!item.materialId || !Number(item.quantity) || Number(item.quantity) <= 0) {
        setFormError('Each row must have a selected material and a positive quantity.');
        return;
      }
      const mat = materials.find((m) => m._id === item.materialId);
      if (mat && Number(item.quantity) > mat.quantity) {
        setFormError(
          `Insufficient stock for ${mat.materialCode}: requested ${item.quantity}, available ${mat.quantity} ${mat.unit}.`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      await productionApi.issueMaterials(issueModal.order._id, {
        items: issueItems.map((i) => ({
          materialId: i.materialId,
          quantity: Number(i.quantity),
        })),
        performedBy: issuedBy,
      });
      showToast(`Materials issued to ${issueModal.order.productionOrderId}`);
      setIssueModal({ open: false, order: null });
      fetchOrders();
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
      await productionApi.remove(deleteTarget._id);
      showToast(`Deleted production order ${deleteTarget.productionOrderId}`);
      setDeleteTarget(null);
      fetchOrders();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'productionOrderId',
      header: 'Order ID',
      render: (row) => (
        <span className="font-semibold text-navy-900">{row.productionOrderId}</span>
      ),
    },
    {
      key: 'productName',
      header: 'Product',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.productName}</div>
          <div className="text-xs text-slate-500">{row.productCategory}</div>
        </div>
      ),
    },
    {
      key: 'orderQuantity',
      header: 'Qty',
      render: (row) => <span className="font-medium">{formatNumber(row.orderQuantity)} pcs</span>,
    },
    { key: 'assignedDepartment', header: 'Department' },
    {
      key: 'expectedCompletionDate',
      header: 'Schedule',
      render: (row) => (
        <div className="text-xs text-slate-600">
          <div>Start: {formatDate(row.plannedStartDate)}</div>
          <div>Due: {formatDate(row.expectedCompletionDate)}</div>
        </div>
      ),
    },
    {
      key: 'productionStatus',
      header: 'Status',
      render: (row) => (
        <div className="flex items-center gap-2">
          <StatusBadge status={row.productionStatus} />
          {row.productionStatus !== 'Completed' && row.productionStatus !== 'Cancelled' && (
            <select
              aria-label={`Change status for ${row.productionOrderId}`}
              value={row.productionStatus}
              onChange={(e) => handleStatusChange(row, e.target.value)}
              className="text-xs border border-slate-200 rounded px-1.5 py-1 bg-white text-slate-700"
            >
              {STATUSES.filter((s) => s !== 'All').map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          {!['Completed', 'Cancelled'].includes(row.productionStatus) && (
            <button
              type="button"
              title="Issue Materials"
              onClick={() => openIssueModal(row)}
              className="p-1.5 text-indigo-700 hover:bg-indigo-50 rounded"
            >
              <PackagePlus className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            title="View Details"
            onClick={() => setDetailOrder(row)}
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Manage garment production batches, material issuing, and floor progress
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" />
          New Production Order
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

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by order ID, product, or department..."
          className="w-full md:w-80"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Statuses' : s}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        data={orders}
        loading={loading}
        emptyMessage="No production orders found."
      />

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={
          editingOrder
            ? `Edit Order (${editingOrder.productionOrderId})`
            : 'Create Production Order'
        }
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
              label="Production Order ID"
              name="productionOrderId"
              value={formData.productionOrderId}
              onChange={(e) => setFormData({ ...formData, productionOrderId: e.target.value })}
              placeholder="Auto-generated if left blank"
              disabled={Boolean(editingOrder)}
            />
            <FormInput
              label="Product Name"
              name="productName"
              value={formData.productName}
              onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
              placeholder="e.g., Classic Crew Neck T-Shirt"
              required
            />
            <FormInput
              label="Product Category"
              name="productCategory"
              type="select"
              value={formData.productCategory}
              onChange={(e) => setFormData({ ...formData, productCategory: e.target.value })}
              options={PRODUCT_CATEGORIES}
              required
            />
            <FormInput
              label="Order Quantity"
              name="orderQuantity"
              type="number"
              min="1"
              value={formData.orderQuantity}
              onChange={(e) => setFormData({ ...formData, orderQuantity: e.target.value })}
              required
            />
            <FormInput
              label="Planned Start Date"
              name="plannedStartDate"
              type="date"
              value={formData.plannedStartDate}
              onChange={(e) => setFormData({ ...formData, plannedStartDate: e.target.value })}
              required
            />
            <FormInput
              label="Expected Completion Date"
              name="expectedCompletionDate"
              type="date"
              value={formData.expectedCompletionDate}
              onChange={(e) =>
                setFormData({ ...formData, expectedCompletionDate: e.target.value })
              }
              required
            />
            <FormInput
              label="Assigned Department"
              name="assignedDepartment"
              type="select"
              value={formData.assignedDepartment}
              onChange={(e) => setFormData({ ...formData, assignedDepartment: e.target.value })}
              options={DEPARTMENTS}
              required
            />
          </div>
          <FormInput
            label="Production Notes"
            name="notes"
            type="textarea"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Sizing breakdown, fabric GSM, priority instructions..."
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingOrder ? 'Save Changes' : 'Create Order'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Issue Materials Modal */}
      <Modal
        isOpen={issueModal.open}
        onClose={() => setIssueModal({ open: false, order: null })}
        title={`Issue Materials — ${issueModal.order?.productionOrderId || ''}`}
        subtitle={`${issueModal.order?.productName || ''} (${formatNumber(issueModal.order?.orderQuantity || 0)} pcs)`}
        size="lg"
      >
        <form onSubmit={handleIssueSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}

          <div className="space-y-3">
            {issueItems.map((item, idx) => {
              const selectedMat = materials.find((m) => m._id === item.materialId);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/80"
                >
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Raw Material
                    </label>
                    <select
                      value={item.materialId}
                      onChange={(e) => {
                        const next = [...issueItems];
                        next[idx].materialId = e.target.value;
                        setIssueItems(next);
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400"
                    >
                      {materials.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.materialCode} — {m.materialName} (Avail: {m.quantity} {m.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Quantity ({selectedMat?.unit || 'Units'})
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      max={selectedMat?.quantity}
                      value={item.quantity}
                      onChange={(e) => {
                        const next = [...issueItems];
                        next[idx].quantity = e.target.value;
                        setIssueItems(next);
                      }}
                      required
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    {issueItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setIssueItems(issueItems.filter((_, i) => i !== idx))}
                        className="p-2 text-rose-600 hover:bg-rose-50 rounded"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() =>
              setIssueItems([
                ...issueItems,
                { materialId: materials[0]?._id || '', quantity: '' },
              ])
            }
            className="text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            + Add Another Material
          </button>

          <FormInput
            label="Issued By"
            name="issuedBy"
            value={issuedBy}
            onChange={(e) => setIssuedBy(e.target.value)}
            required
          />

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIssueModal({ open: false, order: null })}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || materials.length === 0}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Issuing...' : 'Confirm & Deduct Stock'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Order Details Modal */}
      <Modal
        isOpen={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={
          detailOrder
            ? `${detailOrder.productionOrderId} — ${detailOrder.productName}`
            : 'Order Details'
        }
        size="lg"
      >
        {detailOrder && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Category</p>
                <p className="font-medium text-navy-900">{detailOrder.productCategory}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Order Quantity</p>
                <p className="font-medium text-navy-900">
                  {formatNumber(detailOrder.orderQuantity)} pcs
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailOrder.productionStatus} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-medium text-navy-900">{detailOrder.assignedDepartment}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Planned Start</p>
                <p className="font-medium text-navy-900">
                  {formatDate(detailOrder.plannedStartDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Expected Completion</p>
                <p className="font-medium text-navy-900">
                  {formatDate(detailOrder.expectedCompletionDate)}
                </p>
              </div>
            </div>

            {detailOrder.notes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Notes
                </p>
                <p className="text-slate-700">{detailOrder.notes}</p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Issued Materials ({detailOrder.issuedMaterials?.length || 0})
              </p>
              <div className="border border-slate-200 rounded-md divide-y divide-slate-200">
                {!detailOrder.issuedMaterials || detailOrder.issuedMaterials.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    No materials have been issued to this order yet.
                  </p>
                ) : (
                  detailOrder.issuedMaterials.map((m, idx) => (
                    <div key={idx} className="px-3 py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-navy-900">{m.materialCode}</span>
                        <span className="ml-2 text-slate-700">{m.materialName}</span>
                      </div>
                      <div className="text-slate-600">
                        <span className="font-medium">
                          {formatNumber(m.quantityIssued)} {m.unit}
                        </span>
                        <span className="ml-2 text-slate-400">
                          ({formatDateTime(m.issuedAt)})
                        </span>
                      </div>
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
        title="Delete Production Order"
        message={`Delete production order ${deleteTarget?.productionOrderId}? Orders with issued materials cannot be deleted unless cancelled.`}
        confirmLabel="Delete Order"
        loading={submitting}
      />
    </div>
  );
}
