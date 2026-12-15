import { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, XCircle, Trash2, ShieldCheck } from 'lucide-react';
import { usersApi } from '../services/erpApi';
import { useAuth } from '../context/AuthContext';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import ConfirmationDialog from '../components/ConfirmationDialog';
import { formatDate } from '../utils/formatters';

const STATUS_FILTERS = ['All', 'Pending', 'Approved', 'Rejected'];
const ROLES = [
  'Super Admin',
  'Admin',
  'Production Manager',
  'Inventory Manager',
  'Quality Inspector',
  'IT Support',
];

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await usersApi.getAll({
        search: search || undefined,
        approvalStatus: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setUsers(res.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load user accounts');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    if (currentUser?.role === 'Super Admin') {
      fetchUsers();
    } else {
      setLoading(false);
    }
  }, [currentUser, fetchUsers]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  const handleApproval = async (row, approvalStatus) => {
    try {
      await usersApi.updateApproval(row._id, approvalStatus);
      showToast(`${row.name} marked as ${approvalStatus}`);
      fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRoleChange = async (row, role) => {
    try {
      await usersApi.updateRole(row._id, { role });
      showToast(`Updated role for ${row.name} to ${role}`);
      fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await usersApi.remove(deleteTarget._id);
      showToast(`Deleted user ${deleteTarget.name}`);
      setDeleteTarget(null);
      fetchUsers();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (currentUser?.role !== 'Super Admin') {
    return (
      <div className="bg-white rounded-2xl p-8 border border-slate-100 text-center shadow-sm">
        <ShieldCheck className="h-10 w-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-base font-bold text-slate-900">Super Admin Access Required</h2>
        <p className="text-xs text-slate-500 mt-1">
          Only a Super Admin can approve, reject, or manage ERP user accounts.
        </p>
      </div>
    );
  }

  const pendingCount = users.filter((u) => u.approvalStatus === 'Pending').length;

  const columns = [
    {
      key: 'name',
      header: 'User',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.name}</div>
          <div className="text-xs text-slate-400">{row.email}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (row) => <span className="text-slate-600">{row.department || 'Operations'}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <select
          value={row.role}
          disabled={String(row._id) === String(currentUser?._id)}
          onChange={(e) => handleRoleChange(row, e.target.value)}
          aria-label={`Change role for ${row.name}`}
          className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 disabled:opacity-60"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'approvalStatus',
      header: 'Approval Status',
      render: (row) => <StatusBadge status={row.approvalStatus} />,
    },
    {
      key: 'createdAt',
      header: 'Registered',
      render: (row) => <span className="text-xs text-slate-500">{formatDate(row.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => {
        const isSelf = String(row._id) === String(currentUser?._id);
        return (
          <div className="flex items-center gap-1.5">
            {row.approvalStatus !== 'Approved' && (
              <button
                type="button"
                title="Approve Account"
                onClick={() => handleApproval(row, 'Approved')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve
              </button>
            )}
            {row.approvalStatus !== 'Rejected' && !isSelf && (
              <button
                type="button"
                title="Reject Account"
                onClick={() => handleApproval(row, 'Rejected')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full hover:bg-amber-100"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </button>
            )}
            {!isSelf && (
              <button
                type="button"
                title="Delete User"
                onClick={() => setDeleteTarget(row)}
                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-full"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">User Management</h1>
          <p className="text-xs text-slate-500">
            Approve new registrations before they can sign in and manage user roles
          </p>
        </div>
        {pendingCount > 0 && (
          <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            {pendingCount} Pending Approval{pendingCount > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 rounded-xl text-sm">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-100 rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-sm">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name, email, role, or department..."
          className="w-full md:w-80"
        />
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                statusFilter === status
                  ? 'bg-gradient-to-r from-orange-500 to-orange-400 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        data={users}
        loading={loading}
        emptyMessage="No user accounts match the current filter."
      />

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete User Account"
        message={`Are you sure you want to permanently delete ${deleteTarget?.name} (${deleteTarget?.email})?`}
        confirmLabel="Delete User"
        loading={submitting}
      />
    </div>
  );
}
