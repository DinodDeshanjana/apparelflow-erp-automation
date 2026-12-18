import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Users,
  UserCheck,
  CalendarDays,
  Banknote,
  ClipboardList,
} from 'lucide-react';
import { hrmApi } from '../services/erpApi';
import DataTable from '../components/DataTable';
import SearchBar from '../components/SearchBar';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import FormInput from '../components/FormInput';
import ConfirmationDialog from '../components/ConfirmationDialog';
import StatCard from '../components/StatCard';
import { formatCurrency, formatDate } from '../utils/formatters';

const EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract'];
const EMPLOYEE_STATUSES = ['Active', 'On Leave', 'Inactive'];
const EMPLOYEE_DEPARTMENTS = [
  'Cutting Department',
  'Sewing Line A',
  'Sewing Line B',
  'Quality Assurance',
  'Inventory & Warehouse',
  'Finance & Admin',
  'Export & Logistics',
  'Executive & IT',
];
const LEAVE_TYPES = ['Annual', 'Sick', 'Casual', 'Unpaid', 'Maternity', 'Paternity'];
const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected'];

const INITIAL_EMPLOYEE = {
  employeeId: '',
  fullName: '',
  email: '',
  phone: '',
  department: 'Sewing Line A',
  designation: '',
  employmentType: 'Full-Time',
  status: 'Active',
  joinDate: new Date().toISOString().split('T')[0],
  salary: '',
  notes: '',
};

const INITIAL_LEAVE = {
  employeeId: '',
  leaveType: 'Annual',
  fromDate: '',
  toDate: '',
  reason: '',
};

export default function HrmPage() {
  const [tab, setTab] = useState('employees');

  const [employees, setEmployees] = useState([]);
  const [employeeOptions, setEmployeeOptions] = useState([]);
  const [empLoading, setEmpLoading] = useState(true);
  const [empError, setEmpError] = useState('');
  const [empSearch, setEmpSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [leaves, setLeaves] = useState([]);
  const [leaveLoading, setLeaveLoading] = useState(true);
  const [leaveError, setLeaveError] = useState('');
  const [leaveSearch, setLeaveSearch] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('All');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState('All');

  const [feedback, setFeedback] = useState('');

  const [employeeModal, setEmployeeModal] = useState(null); // null | 'create' | employee object
  const [employeeForm, setEmployeeForm] = useState(INITIAL_EMPLOYEE);
  const [leaveModal, setLeaveModal] = useState(null); // null | 'create' | leave object
  const [leaveForm, setLeaveForm] = useState(INITIAL_LEAVE);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    status: 'Approved',
    reviewedBy: '',
    reviewNotes: '',
  });
  const [detailEmployee, setDetailEmployee] = useState(null);
  const [detailLeave, setDetailLeave] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind, doc }
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchEmployees = useCallback(async () => {
    setEmpLoading(true);
    setEmpError('');
    try {
      const res = await hrmApi.getEmployees({
        search: empSearch || undefined,
        department: deptFilter !== 'All' ? deptFilter : undefined,
        status: statusFilter !== 'All' ? statusFilter : undefined,
      });
      setEmployees(res.data || []);
    } catch (err) {
      setEmpError(err.message || 'Failed to load employees');
    } finally {
      setEmpLoading(false);
    }
  }, [empSearch, deptFilter, statusFilter]);

  const fetchLeaves = useCallback(async () => {
    setLeaveLoading(true);
    setLeaveError('');
    try {
      const res = await hrmApi.getLeaves({
        search: leaveSearch || undefined,
        status: leaveStatusFilter !== 'All' ? leaveStatusFilter : undefined,
        leaveType: leaveTypeFilter !== 'All' ? leaveTypeFilter : undefined,
      });
      setLeaves(res.data || []);
    } catch (err) {
      setLeaveError(err.message || 'Failed to load leave requests');
    } finally {
      setLeaveLoading(false);
    }
  }, [leaveSearch, leaveStatusFilter, leaveTypeFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  useEffect(() => {
    hrmApi
      .getEmployees()
      .then((res) => setEmployeeOptions(res.data || []))
      .catch(() => setEmployeeOptions([]));
  }, []);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 4000);
  };

  /* ------------------------------- Employees ------------------------------- */

  const openEmployeeCreate = () => {
    setEmployeeForm(INITIAL_EMPLOYEE);
    setFormError('');
    setEmployeeModal('create');
  };

  const openEmployeeEdit = (emp) => {
    setEmployeeForm({
      employeeId: emp.employeeId,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone || '',
      department: emp.department,
      designation: emp.designation,
      employmentType: emp.employmentType,
      status: emp.status,
      joinDate: emp.joinDate ? new Date(emp.joinDate).toISOString().split('T')[0] : '',
      salary: String(emp.salary ?? ''),
      notes: emp.notes || '',
    });
    setFormError('');
    setEmployeeModal(emp);
  };

  const handleEmployeeSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const payload = { ...employeeForm, salary: Number(employeeForm.salary || 0) };
      if (!payload.employeeId.trim()) delete payload.employeeId;
      if (employeeModal === 'create') {
        await hrmApi.createEmployee(payload);
        showToast('Employee added');
      } else {
        await hrmApi.updateEmployee(employeeModal._id, payload);
        showToast(`Updated ${payload.fullName}`);
      }
      setEmployeeModal(null);
      fetchEmployees();
      hrmApi
        .getEmployees()
        .then((res) => setEmployeeOptions(res.data || []))
        .catch(() => {});
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------------------- Leaves -------------------------------- */

  const openLeaveCreate = () => {
    setLeaveForm(INITIAL_LEAVE);
    setFormError('');
    setLeaveModal('create');
  };

  const openLeaveEdit = (leave) => {
    setLeaveForm({
      employeeId: leave.employeeId,
      leaveType: leave.leaveType,
      fromDate: leave.fromDate ? new Date(leave.fromDate).toISOString().split('T')[0] : '',
      toDate: leave.toDate ? new Date(leave.toDate).toISOString().split('T')[0] : '',
      reason: leave.reason,
    });
    setFormError('');
    setLeaveModal(leave);
  };

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (leaveModal === 'create') {
        await hrmApi.createLeave(leaveForm);
        showToast('Leave request submitted');
      } else {
        await hrmApi.updateLeave(leaveModal._id, leaveForm);
        showToast(`Updated leave request ${leaveModal.leaveId}`);
      }
      setLeaveModal(null);
      fetchLeaves();
      fetchEmployees();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openReviewModal = (leave) => {
    setReviewTarget(leave);
    setReviewForm({ status: 'Approved', reviewedBy: '', reviewNotes: '' });
    setFormError('');
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      await hrmApi.reviewLeave(reviewTarget._id, reviewForm);
      showToast(`Leave request ${reviewTarget.leaveId} ${reviewForm.status.toLowerCase()}`);
      setReviewTarget(null);
      fetchLeaves();
      fetchEmployees();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  /* -------------------------------- Delete -------------------------------- */

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      if (deleteTarget.kind === 'employee') {
        await hrmApi.removeEmployee(deleteTarget.doc._id);
        showToast(`Deleted employee ${deleteTarget.doc.employeeId}`);
        fetchEmployees();
        hrmApi
          .getEmployees()
          .then((res) => setEmployeeOptions(res.data || []))
          .catch(() => {});
      } else {
        await hrmApi.removeLeave(deleteTarget.doc._id);
        showToast(`Deleted leave request ${deleteTarget.doc.leaveId}`);
        fetchLeaves();
      }
      setDeleteTarget(null);
    } catch (err) {
      setEmpError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  /* ------------------------------- Columns -------------------------------- */

  const activeCount = employees.filter((e) => e.status === 'Active').length;
  const onLeaveCount = employees.filter((e) => e.status === 'On Leave').length;
  const monthlyPayroll = employees.reduce((sum, e) => sum + Number(e.salary || 0), 0);
  const pendingLeaveCount = leaves.filter((l) => l.status === 'Pending').length;

  const employeeColumns = [
    {
      key: 'employeeId',
      header: 'Employee ID',
      render: (row) => <span className="font-semibold text-navy-900">{row.employeeId}</span>,
    },
    {
      key: 'fullName',
      header: 'Employee',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.fullName}</div>
          <div className="text-xs text-slate-500">{row.designation}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      render: (row) => <span className="text-slate-700">{row.department}</span>,
    },
    {
      key: 'employmentType',
      header: 'Type',
      render: (row) => <span className="text-slate-700">{row.employmentType}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'joinDate',
      header: 'Joined',
      render: (row) => <span className="text-xs text-slate-500">{formatDate(row.joinDate)}</span>,
    },
    {
      key: 'salary',
      header: 'Salary',
      render: (row) => (
        <span className="font-medium text-slate-900">{formatCurrency(row.salary)}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="View Employee"
            onClick={() => setDetailEmployee(row)}
            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Edit Employee"
            onClick={() => openEmployeeEdit(row)}
            className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Delete"
            onClick={() => setDeleteTarget({ kind: 'employee', doc: row })}
            className="p-1.5 text-rose-700 hover:bg-rose-50 rounded"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const leaveColumns = [
    {
      key: 'leaveId',
      header: 'Leave ID',
      render: (row) => <span className="font-semibold text-navy-900">{row.leaveId}</span>,
    },
    {
      key: 'employeeName',
      header: 'Employee',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900">{row.employeeName}</div>
          <div className="text-xs text-slate-500">{row.employeeId}</div>
        </div>
      ),
    },
    {
      key: 'leaveType',
      header: 'Leave Type',
      render: (row) => <span className="text-slate-700">{row.leaveType}</span>,
    },
    {
      key: 'dates',
      header: 'Dates',
      render: (row) => (
        <div className="text-xs text-slate-500">
          <div>
            {formatDate(row.fromDate)} → {formatDate(row.toDate)}
          </div>
          <div className="font-medium text-slate-700">
            {row.days} day{row.days === 1 ? '' : 's'}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'appliedDate',
      header: 'Applied',
      render: (row) => <span className="text-xs text-slate-500">{formatDate(row.appliedDate)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="View Request"
            onClick={() => setDetailLeave(row)}
            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
          >
            <Eye className="h-4 w-4" />
          </button>
          {row.status === 'Pending' && (
            <>
              <button
                type="button"
                title="Review Request"
                onClick={() => openReviewModal(row)}
                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
              >
                <ClipboardList className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Edit Request"
                onClick={() => openLeaveEdit(row)}
                className="p-1.5 text-blue-700 hover:bg-blue-50 rounded"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </>
          )}
          <button
            type="button"
            title="Delete"
            onClick={() => setDeleteTarget({ kind: 'leave', doc: row })}
            className="p-1.5 text-rose-700 hover:bg-rose-50 rounded"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const tabButton = (key, label) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={`px-5 py-2.5 text-xs font-semibold rounded-full transition-colors ${
        tab === key
          ? 'bg-gradient-to-r from-orange-500 to-orange-400 text-white shadow-md shadow-orange-500/20'
          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Manage the factory workforce, employment records, and leave requests
        </p>
        <div className="flex gap-2">
          {tab === 'employees' ? (
            <button
              type="button"
              onClick={openEmployeeCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
            >
              <Plus className="h-4 w-4" />
              Add Employee
            </button>
          ) : (
            <button
              type="button"
              onClick={openLeaveCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-emerald-500 text-white rounded-full hover:bg-emerald-600 shadow-md shadow-emerald-500/20"
            >
              <Plus className="h-4 w-4" />
              New Leave Request
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-md text-sm">
          {feedback}
        </div>
      )}
      {empError && tab === 'employees' && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 rounded-md text-sm">
          {empError}
        </div>
      )}
      {leaveError && tab === 'leaves' && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 rounded-md text-sm">
          {leaveError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Employees" value={employees.length} icon={Users} badgeText="Headcount" tone="navy" />
        <StatCard title="Active" value={activeCount} icon={UserCheck} badgeText="On duty" tone="emerald" />
        <StatCard title="On Leave" value={onLeaveCount} icon={CalendarDays} badgeText="Today" tone="orange" />
        <StatCard
          title="Monthly Payroll"
          value={formatCurrency(monthlyPayroll)}
          icon={Banknote}
          badgeText={`${pendingLeaveCount} pending leave`}
          tone="purple"
        />
      </div>

      <div className="flex gap-2">
        {tabButton('employees', 'Employees')}
        {tabButton('leaves', `Leave Requests${pendingLeaveCount ? ` (${pendingLeaveCount})` : ''}`)}
      </div>

      {tab === 'employees' ? (
        <>
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <SearchBar
              value={empSearch}
              onChange={setEmpSearch}
              placeholder="Search by ID, name, email, or designation..."
              className="w-full md:w-80"
            />
            <div className="flex flex-wrap gap-3">
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
              >
                <option value="All">All Departments</option>
                {EMPLOYEE_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
              >
                <option value="All">All Statuses</option>
                {EMPLOYEE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DataTable
            columns={employeeColumns}
            data={employees}
            loading={empLoading}
            emptyMessage="No employees match the current filters."
          />
        </>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <SearchBar
              value={leaveSearch}
              onChange={setLeaveSearch}
              placeholder="Search by leave ID, employee, or reason..."
              className="w-full md:w-80"
            />
            <div className="flex flex-wrap gap-3">
              <select
                value={leaveTypeFilter}
                onChange={(e) => setLeaveTypeFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
              >
                <option value="All">All Leave Types</option>
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={leaveStatusFilter}
                onChange={(e) => setLeaveStatusFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-700"
              >
                <option value="All">All Statuses</option>
                {LEAVE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DataTable
            columns={leaveColumns}
            data={leaves}
            loading={leaveLoading}
            emptyMessage="No leave requests match the current filters."
          />
        </>
      )}

      {/* Create / Edit Employee Modal */}
      <Modal
        isOpen={Boolean(employeeModal)}
        onClose={() => setEmployeeModal(null)}
        title={employeeModal === 'create' ? 'Add Employee' : `Edit Employee — ${employeeModal?.employeeId || ''}`}
        size="lg"
      >
        <form onSubmit={handleEmployeeSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Employee ID"
              name="employeeId"
              value={employeeForm.employeeId}
              onChange={(e) => setEmployeeForm({ ...employeeForm, employeeId: e.target.value })}
              placeholder="Auto-generated if left blank"
              disabled={employeeModal !== 'create'}
            />
            <FormInput
              label="Full Name"
              name="fullName"
              value={employeeForm.fullName}
              onChange={(e) => setEmployeeForm({ ...employeeForm, fullName: e.target.value })}
              placeholder="e.g., Kamal Silva"
              required
            />
            <FormInput
              label="Email"
              name="email"
              type="email"
              value={employeeForm.email}
              onChange={(e) => setEmployeeForm({ ...employeeForm, email: e.target.value })}
              placeholder="e.g., kamal.silva@apparelflow.com"
              required
            />
            <FormInput
              label="Phone"
              name="phone"
              value={employeeForm.phone}
              onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })}
              placeholder="e.g., +94 77 123 4567"
            />
            <FormInput
              label="Department"
              name="department"
              type="select"
              value={employeeForm.department}
              onChange={(e) => setEmployeeForm({ ...employeeForm, department: e.target.value })}
              options={EMPLOYEE_DEPARTMENTS}
              required
            />
            <FormInput
              label="Designation"
              name="designation"
              value={employeeForm.designation}
              onChange={(e) => setEmployeeForm({ ...employeeForm, designation: e.target.value })}
              placeholder="e.g., Sewing Machine Operator"
              required
            />
            <FormInput
              label="Employment Type"
              name="employmentType"
              type="select"
              value={employeeForm.employmentType}
              onChange={(e) =>
                setEmployeeForm({ ...employeeForm, employmentType: e.target.value })
              }
              options={EMPLOYMENT_TYPES}
              required
            />
            <FormInput
              label="Status"
              name="status"
              type="select"
              value={employeeForm.status}
              onChange={(e) => setEmployeeForm({ ...employeeForm, status: e.target.value })}
              options={EMPLOYEE_STATUSES}
              required
            />
            <FormInput
              label="Join Date"
              name="joinDate"
              type="date"
              value={employeeForm.joinDate}
              onChange={(e) => setEmployeeForm({ ...employeeForm, joinDate: e.target.value })}
              required
            />
            <FormInput
              label="Monthly Salary (USD)"
              name="salary"
              type="number"
              min="0"
              step="0.01"
              value={employeeForm.salary}
              onChange={(e) => setEmployeeForm({ ...employeeForm, salary: e.target.value })}
              placeholder="e.g., 850.00"
              required
            />
          </div>
          <FormInput
            label="Notes"
            name="notes"
            type="textarea"
            value={employeeForm.notes}
            onChange={(e) => setEmployeeForm({ ...employeeForm, notes: e.target.value })}
            placeholder="Skills, certifications, or remarks..."
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEmployeeModal(null)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : employeeModal === 'create' ? 'Add Employee' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Create / Edit Leave Modal */}
      <Modal
        isOpen={Boolean(leaveModal)}
        onClose={() => setLeaveModal(null)}
        title={
          leaveModal === 'create'
            ? 'New Leave Request'
            : `Edit Leave Request — ${leaveModal?.leaveId || ''}`
        }
        size="md"
      >
        <form onSubmit={handleLeaveSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          <FormInput
            label="Employee"
            name="employeeId"
            type="select"
            value={leaveForm.employeeId}
            onChange={(e) => setLeaveForm({ ...leaveForm, employeeId: e.target.value })}
            options={employeeOptions.map((emp) => ({
              value: emp.employeeId,
              label: `${emp.employeeId} — ${emp.fullName}`,
            }))}
            placeholder="Select an employee..."
            required
          />
          <FormInput
            label="Leave Type"
            name="leaveType"
            type="select"
            value={leaveForm.leaveType}
            onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}
            options={LEAVE_TYPES}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="From Date"
              name="fromDate"
              type="date"
              value={leaveForm.fromDate}
              onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
              required
            />
            <FormInput
              label="To Date"
              name="toDate"
              type="date"
              value={leaveForm.toDate}
              min={leaveForm.fromDate || undefined}
              onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
              required
            />
          </div>
          <FormInput
            label="Reason"
            name="reason"
            type="textarea"
            value={leaveForm.reason}
            onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
            placeholder="e.g., Family vacation..."
            required
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setLeaveModal(null)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : leaveModal === 'create' ? 'Submit Request' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Review Leave Modal */}
      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Review Leave — ${reviewTarget?.leaveId || ''}`}
        subtitle={reviewTarget ? `${reviewTarget.employeeName} • ${reviewTarget.leaveType}` : ''}
        size="md"
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          {formError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-xs">
              {formError}
            </div>
          )}
          {reviewTarget && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700 space-y-1">
              <p>
                <span className="text-slate-500">Dates:</span>{' '}
                {formatDate(reviewTarget.fromDate)} → {formatDate(reviewTarget.toDate)} (
                {reviewTarget.days} day{reviewTarget.days === 1 ? '' : 's'})
              </p>
              <p>
                <span className="text-slate-500">Reason:</span> {reviewTarget.reason}
              </p>
            </div>
          )}
          <FormInput
            label="Decision"
            name="status"
            type="select"
            value={reviewForm.status}
            onChange={(e) => setReviewForm({ ...reviewForm, status: e.target.value })}
            options={['Approved', 'Rejected']}
            required
          />
          <FormInput
            label="Reviewed By"
            name="reviewedBy"
            value={reviewForm.reviewedBy}
            onChange={(e) => setReviewForm({ ...reviewForm, reviewedBy: e.target.value })}
            placeholder="e.g., Kamal Silva"
            required
          />
          <FormInput
            label="Review Notes"
            name="reviewNotes"
            type="textarea"
            value={reviewForm.reviewNotes}
            onChange={(e) => setReviewForm({ ...reviewForm, reviewNotes: e.target.value })}
            placeholder="Coverage plan, conditions, or rejection reason..."
          />
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="px-5 py-2.5 text-xs font-semibold text-slate-600 bg-slate-100 rounded-full hover:bg-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-orange-400 rounded-full hover:opacity-95 shadow-md shadow-orange-500/20 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Submit Decision'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Employee Modal */}
      <Modal
        isOpen={Boolean(detailEmployee)}
        onClose={() => setDetailEmployee(null)}
        title={detailEmployee ? `${detailEmployee.employeeId} — ${detailEmployee.fullName}` : 'Employee'}
        size="md"
      >
        {detailEmployee && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-medium text-navy-900">{detailEmployee.department}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Designation</p>
                <p className="font-medium text-navy-900">{detailEmployee.designation}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Employment Type</p>
                <p className="font-medium text-navy-900">{detailEmployee.employmentType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailEmployee.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Join Date</p>
                <p className="font-medium text-navy-900">{formatDate(detailEmployee.joinDate)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Monthly Salary</p>
                <p className="font-medium text-navy-900">{formatCurrency(detailEmployee.salary)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Email</p>
                <p className="font-medium text-navy-900">{detailEmployee.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="font-medium text-navy-900">{detailEmployee.phone || '—'}</p>
              </div>
            </div>
            {detailEmployee.notes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Notes
                </p>
                <p className="text-slate-700 bg-slate-50 border border-slate-200 p-3 rounded-md">
                  {detailEmployee.notes}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* View Leave Modal */}
      <Modal
        isOpen={Boolean(detailLeave)}
        onClose={() => setDetailLeave(null)}
        title={detailLeave ? `${detailLeave.leaveId} — ${detailLeave.leaveType} Leave` : 'Leave Request'}
        size="md"
      >
        {detailLeave && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Employee</p>
                <p className="font-medium text-navy-900">{detailLeave.employeeName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Employee ID</p>
                <p className="font-medium text-navy-900">{detailLeave.employeeId}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">From</p>
                <p className="font-medium text-navy-900">{formatDate(detailLeave.fromDate)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">To</p>
                <p className="font-medium text-navy-900">{formatDate(detailLeave.toDate)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Duration</p>
                <p className="font-medium text-navy-900">
                  {detailLeave.days} day{detailLeave.days === 1 ? '' : 's'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-0.5">
                  <StatusBadge status={detailLeave.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Applied</p>
                <p className="font-medium text-navy-900">{formatDate(detailLeave.appliedDate)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Reviewed By</p>
                <p className="font-medium text-navy-900">{detailLeave.reviewedBy || '—'}</p>
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Reason
              </p>
              <p className="text-slate-700 whitespace-pre-line">{detailLeave.reason}</p>
            </div>
            {detailLeave.reviewNotes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Review Notes
                </p>
                <p className="text-slate-700 bg-emerald-50 border border-emerald-200 p-3 rounded-md">
                  {detailLeave.reviewNotes}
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
        title={deleteTarget?.kind === 'employee' ? 'Delete Employee' : 'Delete Leave Request'}
        message={
          deleteTarget?.kind === 'employee'
            ? `Are you sure you want to delete ${deleteTarget?.doc.fullName} (${deleteTarget?.doc.employeeId})?`
            : `Are you sure you want to delete leave request ${deleteTarget?.doc.leaveId}?`
        }
        confirmLabel="Delete"
        loading={submitting}
      />
    </div>
  );
}
