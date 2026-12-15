import { useEffect, useState, useCallback } from 'react';
import { Plus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { qualityApi, productionApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import { formatDate, formatNumber } from '../utils/formatters';

const REVIEW_FILTERS = ['All', 'Approved', 'Flagged for Review', 'Reviewed'];

export default function QualityControlPage() {
  const [inspections, setInspections] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [reviewFilter, setReviewFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    inspectionId: '',
    productionOrder: '',
    inspectedQuantity: '',
    passedQuantity: '',
    rejectedQuantity: '0',
    defectDescription: '',
    inspectionDate: new Date().toISOString().split('T')[0],
    inspector: '',
  });

  const fetchInspections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await qualityApi.getAll({
        search: search || undefined,
        reviewStatus: reviewFilter !== 'All' ? reviewFilter : undefined,
      });
      setInspections(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load quality inspections');
    } finally {
      setLoading(false);
    }
  }, [search, reviewFilter]);

  useEffect(() => {
    fetchInspections();
  }, [fetchInspections]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const openCreateModal = async () => {
    setFormError('');
    try {
      const res = await productionApi.getAll();
      const eligible = (res.data || []).filter((o) => o.productionStatus !== 'Cancelled');
      setOrders(eligible);
      const first = eligible[0];
      setFormData({
        inspectionId: '',
        productionOrder: first?._id || '',
        inspectedQuantity: first ? String(first.orderQuantity) : '',
        passedQuantity: first ? String(first.orderQuantity) : '',
        rejectedQuantity: '0',
        defectDescription: '',
        inspectionDate: new Date().toISOString().split('T')[0],
        inspector: '',
      });
      setModalOpen(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const selectedOrder = orders.find((o) => o._id === formData.productionOrder);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const inspected = Number(formData.inspectedQuantity);
    const passed = Number(formData.passedQuantity);
    const rejected = Number(formData.rejectedQuantity);

    if (passed + rejected !== inspected) {
      setFormError('Passed Quantity + Rejected Quantity must equal Inspected Quantity.');
      return;
    }

    if (selectedOrder && inspected > selectedOrder.orderQuantity) {
      setFormError(
        `Inspected quantity (${inspected}) cannot exceed production order quantity (${selectedOrder.orderQuantity}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        inspectedQuantity: inspected,
        passedQuantity: passed,
        rejectedQuantity: rejected,
      };
      if (!payload.inspectionId.trim()) delete payload.inspectionId;
      const res = await qualityApi.create(payload);
      showToast(res.message || 'Inspection recorded');
      setModalOpen(false);
      fetchInspections();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkReviewed = async (row) => {
    try {
      await qualityApi.updateReview(row._id, { reviewStatus: 'Reviewed' });
      showToast(`Inspection ${row.inspectionId} marked as Reviewed`);
      fetchInspections();
    } catch (err) {
      setError(err.message);
    }
  };

  const columns = [
    {
      key: 'inspectionId',
      header: 'Inspection ID',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-navy-900">{row.inspectionId}</span>
          {row.flaggedForReview && row.reviewStatus === 'Flagged for Review' && (
            <AlertTriangle className="h-4 w-4 text-rose-600" title="Flagged for Review" />
          )}
        </div>
      ),
    },
    {
      key: 'productionOrderId',
      header: 'Production Order',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.productionOrderId}</div>
          <div className="text-xs text-slate-500">{row.productName}</div>
        </div>
      ),
    },
    {
      key: 'inspectedQuantity',
      header: 'Inspected',
      render: (row) => `${formatNumber(row.inspectedQuantity)} pcs`,
    },
    {
      key: 'passedQuantity',
      header: 'Passed / Rejected',
      render: (row) => (
        <div className="text-xs">
          <span className="text-emerald-700 font-semibold">
            {formatNumber(row.passedQuantity)} passed
          </span>
          <span className="mx-1 text-slate-400">/</span>
          <span className={row.rejectedQuantity > 0 ? 'text-rose-700 font-semibold' : 'text-slate-500'}>
            {formatNumber(row.rejectedQuantity)} rejected
          </span>
        </div>
      ),
    },
    {
      key: 'inspector',
      header: 'Inspector',
      render: (row) => (
        <div>
          <div className="text-slate-900">{row.inspector}</div>
          <div className="text-xs text-slate-500">{formatDate(row.inspectionDate)}</div>
        </div>
      ),
    },
    {
      key: 'defectDescription',
      header: 'Defects / Notes',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.defectDescription || 'None reported'}
        </span>
      ),
    },
    {
      key: 'reviewStatus',
      header: 'Status',
      render: (row) => <StatusBadge status={row.reviewStatus} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) =>
        row.reviewStatus === 'Flagged for Review' ? (
          <button
            type="button"
            onClick={() => handleMarkReviewed(row)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Mark Reviewed
          </button>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Inspect completed production batches and flag defective garments for review
        </p>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
        >
          <Plus className="h-4 w-4" />
          Record Inspection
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
          placeholder="Search by inspection ID, order ID, product, or inspector..."
          className="w-full md:w-80"
        />
        <select
          value={reviewFilter}
          onChange={(e) => setReviewFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
        >
          {REVIEW_FILTERS.map((f) => (
            <option key={f} value={f}>
              {f === 'All' ? 'All Review Statuses' : f}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        data={inspections}
        loading={loading}
        emptyMessage="No quality inspections recorded."
      />

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Quality Inspection"
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Inspection ID"
              name="inspectionId"
              value={formData.inspectionId}
              onChange={(e) => setFormData({ ...formData, inspectionId: e.target.value })}
              placeholder="Auto-generated if left blank"
            />
            <FormInput
              label="Production Order"
              name="productionOrder"
              type="select"
              value={formData.productionOrder}
              onChange={(e) => {
                const ord = orders.find((o) => o._id === e.target.value);
                setFormData({
                  ...formData,
                  productionOrder: e.target.value,
                  inspectedQuantity: ord ? String(ord.orderQuantity) : '',
                  passedQuantity: ord ? String(ord.orderQuantity) : '',
                  rejectedQuantity: '0',
                });
              }}
              options={orders.map((o) => ({
                value: o._id,
                label: `${o.productionOrderId} — ${o.productName} (${o.orderQuantity} pcs)`,
              }))}
              required
            />
            <FormInput
              label="Inspected Quantity"
              name="inspectedQuantity"
              type="number"
              min="1"
              max={selectedOrder?.orderQuantity}
              value={formData.inspectedQuantity}
              onChange={(e) =>
                setFormData({ ...formData, inspectedQuantity: e.target.value })
              }
              helperText={
                selectedOrder ? `Max order qty: ${selectedOrder.orderQuantity} pcs` : ''
              }
              required
            />
            <FormInput
              label="Inspection Date"
              name="inspectionDate"
              type="date"
              value={formData.inspectionDate}
              onChange={(e) => setFormData({ ...formData, inspectionDate: e.target.value })}
              required
            />
            <FormInput
              label="Passed Quantity"
              name="passedQuantity"
              type="number"
              min="0"
              value={formData.passedQuantity}
              onChange={(e) => {
                const passed = Number(e.target.value || 0);
                const inspected = Number(formData.inspectedQuantity || 0);
                const rejected = Math.max(0, inspected - passed);
                setFormData({
                  ...formData,
                  passedQuantity: e.target.value,
                  rejectedQuantity: String(rejected),
                });
              }}
              required
            />
            <FormInput
              label="Rejected Quantity"
              name="rejectedQuantity"
              type="number"
              min="0"
              value={formData.rejectedQuantity}
              onChange={(e) =>
                setFormData({ ...formData, rejectedQuantity: e.target.value })
              }
              required
            />
            <FormInput
              label="Inspector Name"
              name="inspector"
              value={formData.inspector}
              onChange={(e) => setFormData({ ...formData, inspector: e.target.value })}
              placeholder="e.g., Ayesha Perera"
              required
            />
          </div>

          <FormInput
            label="Defect Description"
            name="defectDescription"
            type="textarea"
            value={formData.defectDescription}
            onChange={(e) =>
              setFormData({ ...formData, defectDescription: e.target.value })
            }
            placeholder="Describe stitching, sizing, fabric, or color defects if any..."
          />

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || orders.length === 0}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Submit Inspection'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
