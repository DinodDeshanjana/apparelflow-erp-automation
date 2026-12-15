import { useEffect, useState, useCallback } from 'react';
import { Plus, Eye, Pencil, Trash2 } from 'lucide-react';
import { helpdeskApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import ConfirmationDialog from '../components/ConfirmationDialog';
import { formatDate } from '../utils/formatters';

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const DEPARTMENTS = [
  'Cutting Department',
  'Sewing Line A',
  'Sewing Line B',
  'Quality Assurance',
  'Inventory & Warehouse',
  'Finance & Admin',
  'IT Operations',
];

const INITIAL_CREATE = {
  ticketId: '',
  issueTitle: '',
  issueDescription: '',
  reportedBy: '',
  department: 'Sewing Line A',
  priority: 'Medium',
  assignedTo: 'Unassigned',
};

export default function HelpdeskPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE);
  const [manageTicket, setManageTicket] = useState(null);
  const [manageForm, setManageForm] = useState({
    assignedTo: '',
    priority: 'Medium',
    status: 'Open',
    resolutionNotes: '',
  });
  const [detailTicket, setDetailTicket] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await helpdeskApi.getAll({
        search: search || undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
        priority: priorityFilter !== 'All' ? priorityFilter : undefined,
      });
      setTickets(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load helpdesk tickets');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, priorityFilter]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = { ...createForm };
      if (!payload.ticketId.trim()) delete payload.ticketId;
      await helpdeskApi.create(payload);
      showToast('Support ticket created');
      setCreateOpen(false);
      setCreateForm(INITIAL_CREATE);
      fetchTickets();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openManageModal = (ticket) => {
    setManageTicket(ticket);
    setManageForm({
      assignedTo: ticket.assignedTo || 'Unassigned',
      priority: ticket.priority,
      status: ticket.status,
      resolutionNotes: ticket.resolutionNotes || '',
    });
    setFormError('');
  };

  const handleManageSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await helpdeskApi.update(manageTicket._id, manageForm);
      showToast(`Updated ticket ${manageTicket.ticketId}`);
      setManageTicket(null);
      fetchTickets();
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
      await helpdeskApi.remove(deleteTarget._id);
      showToast(`Deleted ticket ${deleteTarget.ticketId}`);
      setDeleteTarget(null);
      fetchTickets();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'ticketId',
      header: 'Ticket ID',
      render: (row) => <span className="font-semibold text-navy-900">{row.ticketId}</span>,
    },
    {
      key: 'issueTitle',
      header: 'Issue',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.issueTitle}</div>
          <div className="text-xs text-slate-500">
            {row.department} • Reported by {row.reportedBy}
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <StatusBadge status={row.priority} />,
    },
    {
      key: 'assignedTo',
      header: 'Assigned To',
      render: (row) => <span className="text-slate-700">{row.assignedTo}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'createdDate',
      header: 'Created',
      render: (row) => <span className="text-xs text-slate-500">{formatDate(row.createdDate)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="View Ticket"
            onClick={() => setDetailTicket(row)}
            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Assign / Update"
            onClick={() => openManageModal(row)}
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
          Log, assign, and resolve IT & manufacturing floor support requests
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
          New Support Ticket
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
          placeholder="Search by ticket ID, title, reporter, or assignee..."
          className="w-full md:w-80"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={tickets}
        loading={loading}
        emptyMessage="No support tickets match the current filters."
      />

      {/* Create Ticket Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create IT Helpdesk Ticket"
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
              label="Ticket ID"
              name="ticketId"
              value={createForm.ticketId}
              onChange={(e) => setCreateForm({ ...createForm, ticketId: e.target.value })}
              placeholder="Auto-generated if left blank"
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
              label="Reported By"
              name="reportedBy"
              value={createForm.reportedBy}
              onChange={(e) => setCreateForm({ ...createForm, reportedBy: e.target.value })}
              placeholder="e.g., Kamal Silva"
              required
            />
            <FormInput
              label="Priority"
              name="priority"
              type="select"
              value={createForm.priority}
              onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}
              options={PRIORITIES}
              required
            />
          </div>
          <FormInput
            label="Issue Title"
            name="issueTitle"
            value={createForm.issueTitle}
            onChange={(e) => setCreateForm({ ...createForm, issueTitle: e.target.value })}
            placeholder="e.g., Barcode scanner offline at Packing Station 2"
            required
          />
          <FormInput
            label="Issue Description"
            name="issueDescription"
            type="textarea"
            value={createForm.issueDescription}
            onChange={(e) =>
              setCreateForm({ ...createForm, issueDescription: e.target.value })
            }
            placeholder="Provide steps to reproduce, workstation ID, or error messages..."
            required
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
              {submitting ? 'Submitting...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign / Update Ticket Modal */}
      <Modal
        isOpen={Boolean(manageTicket)}
        onClose={() => setManageTicket(null)}
        title={`Update Ticket — ${manageTicket?.ticketId || ''}`}
        subtitle={manageTicket?.issueTitle}
        size="md"
      >
        <form onSubmit={handleManageSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <FormInput
            label="Assigned Support Personnel"
            name="assignedTo"
            value={manageForm.assignedTo}
            onChange={(e) => setManageForm({ ...manageForm, assignedTo: e.target.value })}
            placeholder="e.g., Nimal Fernando (IT Support)"
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Priority"
              name="priority"
              type="select"
              value={manageForm.priority}
              onChange={(e) => setManageForm({ ...manageForm, priority: e.target.value })}
              options={PRIORITIES}
              required
            />
            <FormInput
              label="Status"
              name="status"
              type="select"
              value={manageForm.status}
              onChange={(e) => setManageForm({ ...manageForm, status: e.target.value })}
              options={STATUSES}
              required
            />
          </div>
          <FormInput
            label="Resolution Notes"
            name="resolutionNotes"
            type="textarea"
            value={manageForm.resolutionNotes}
            onChange={(e) =>
              setManageForm({ ...manageForm, resolutionNotes: e.target.value })
            }
            placeholder="Document troubleshooting steps and root cause resolution..."
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setManageTicket(null)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Save Ticket'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Ticket Modal */}
      <Modal
        isOpen={Boolean(detailTicket)}
        onClose={() => setDetailTicket(null)}
        title={detailTicket ? `${detailTicket.ticketId} — ${detailTicket.issueTitle}` : 'Ticket'}
        size="md"
      >
        {detailTicket && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-medium text-navy-900">{detailTicket.department}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reported By</p>
                <p className="font-medium text-navy-900">{detailTicket.reportedBy}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Priority</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailTicket.priority} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailTicket.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Assigned To</p>
                <p className="font-medium text-navy-900">{detailTicket.assignedTo}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Created Date</p>
                <p className="font-medium text-navy-900">{formatDate(detailTicket.createdDate)}</p>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Issue Description
              </p>
              <p className="text-slate-700 whitespace-pre-line">{detailTicket.issueDescription}</p>
            </div>
            {detailTicket.resolutionNotes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Resolution Notes
                </p>
                <p className="text-slate-700 bg-emerald-50 border border-emerald-200 p-3 rounded-md">
                  {detailTicket.resolutionNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Support Ticket"
        message={`Are you sure you want to delete ticket ${deleteTarget?.ticketId}?`}
        confirmLabel="Delete Ticket"
        loading={submitting}
      />
    </div>
  );
}
