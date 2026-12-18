import Employee, {
  EMPLOYMENT_TYPES,
  EMPLOYEE_STATUSES,
} from '../models/Employee.js';
import LeaveRequest, { LEAVE_TYPES } from '../models/LeaveRequest.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';

/* ---------------------------------- Employees ---------------------------------- */

export const getEmployees = asyncHandler(async (req, res) => {
  const { search, department, status, employmentType } = req.query;
  const filter = {};

  if (department && department !== 'All') filter.department = department;
  if (status && status !== 'All') filter.status = status;
  if (employmentType && employmentType !== 'All') filter.employmentType = employmentType;

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { employeeId: regex },
      { fullName: regex },
      { email: regex },
      { designation: regex },
      { phone: regex },
    ];
  }

  const employees = await Employee.find(filter).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    count: employees.length,
    data: employees,
  });
});

export const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) {
    throw new ApiError(404, 'Employee not found');
  }

  res.status(200).json({
    success: true,
    data: employee,
  });
});

export const createEmployee = asyncHandler(async (req, res) => {
  const {
    employeeId,
    fullName,
    email,
    phone = '',
    department,
    designation,
    employmentType = 'Full-Time',
    status = 'Active',
    joinDate,
    salary = 0,
    notes = '',
  } = req.body;

  if (!EMPLOYMENT_TYPES.includes(employmentType)) {
    throw new ApiError(400, `Invalid employment type: ${employmentType}`);
  }
  if (!EMPLOYEE_STATUSES.includes(status)) {
    throw new ApiError(400, `Invalid status: ${status}`);
  }

  const parsedSalary = Number(salary);
  if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
    throw new ApiError(400, 'Salary must be a non-negative number');
  }

  const employee = await Employee.create({
    employeeId: employeeId || generateCode('EMP'),
    fullName,
    email,
    phone,
    department,
    designation,
    employmentType,
    status,
    joinDate: joinDate || new Date(),
    salary: parsedSalary,
    notes,
  });

  res.status(201).json({
    success: true,
    message: 'Employee created successfully',
    data: employee,
  });
});

export const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) {
    throw new ApiError(404, 'Employee not found');
  }

  const {
    fullName,
    email,
    phone,
    department,
    designation,
    employmentType,
    status,
    joinDate,
    salary,
    notes,
  } = req.body;

  if (employmentType !== undefined) {
    if (!EMPLOYMENT_TYPES.includes(employmentType)) {
      throw new ApiError(400, `Invalid employment type: ${employmentType}`);
    }
    employee.employmentType = employmentType;
  }
  if (status !== undefined) {
    if (!EMPLOYEE_STATUSES.includes(status)) {
      throw new ApiError(400, `Invalid status: ${status}`);
    }
    employee.status = status;
  }
  if (salary !== undefined) {
    const parsedSalary = Number(salary);
    if (!Number.isFinite(parsedSalary) || parsedSalary < 0) {
      throw new ApiError(400, 'Salary must be a non-negative number');
    }
    employee.salary = parsedSalary;
  }

  if (fullName !== undefined) employee.fullName = fullName;
  if (email !== undefined) employee.email = email;
  if (phone !== undefined) employee.phone = phone;
  if (department !== undefined) employee.department = department;
  if (designation !== undefined) employee.designation = designation;
  if (joinDate !== undefined) employee.joinDate = joinDate;
  if (notes !== undefined) employee.notes = notes;

  await employee.save();

  res.status(200).json({
    success: true,
    message: 'Employee updated successfully',
    data: employee,
  });
});

export const deleteEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findByIdAndDelete(req.params.id);
  if (!employee) {
    throw new ApiError(404, 'Employee not found');
  }

  res.status(200).json({
    success: true,
    message: 'Employee deleted successfully',
  });
});

/* -------------------------------- Leave Requests ------------------------------- */

export const getLeaves = asyncHandler(async (req, res) => {
  const { search, status, leaveType, employeeId } = req.query;
  const filter = {};

  if (status && status !== 'All') filter.status = status;
  if (leaveType && leaveType !== 'All') filter.leaveType = leaveType;
  if (employeeId && employeeId !== 'All') filter.employeeId = employeeId;

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { leaveId: regex },
      { employeeId: regex },
      { employeeName: regex },
      { reason: regex },
    ];
  }

  const leaves = await LeaveRequest.find(filter).sort({ appliedDate: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    count: leaves.length,
    data: leaves,
  });
});

export const getLeaveById = asyncHandler(async (req, res) => {
  const leave = await LeaveRequest.findById(req.params.id);
  if (!leave) {
    throw new ApiError(404, 'Leave request not found');
  }

  res.status(200).json({
    success: true,
    data: leave,
  });
});

export const createLeave = asyncHandler(async (req, res) => {
  const { leaveId, employeeId, leaveType = 'Annual', fromDate, toDate, reason } = req.body;

  if (!LEAVE_TYPES.includes(leaveType)) {
    throw new ApiError(400, `Invalid leave type: ${leaveType}`);
  }

  const employee = await Employee.findOne({ employeeId: String(employeeId || '').trim().toUpperCase() });
  if (!employee) {
    throw new ApiError(400, 'Employee not found for the provided employee ID');
  }

  const leave = await LeaveRequest.create({
    leaveId: leaveId || generateCode('LVE'),
    employeeId: employee.employeeId,
    employeeName: employee.fullName,
    leaveType,
    fromDate,
    toDate,
    reason,
    status: 'Pending',
    appliedDate: new Date(),
  });

  res.status(201).json({
    success: true,
    message: 'Leave request created successfully',
    data: leave,
  });
});

export const updateLeave = asyncHandler(async (req, res) => {
  const leave = await LeaveRequest.findById(req.params.id);
  if (!leave) {
    throw new ApiError(404, 'Leave request not found');
  }

  const { leaveType, fromDate, toDate, reason, employeeId } = req.body;

  if (leave.status !== 'Pending') {
    throw new ApiError(400, 'Only pending leave requests can be edited');
  }

  if (leaveType !== undefined) {
    if (!LEAVE_TYPES.includes(leaveType)) {
      throw new ApiError(400, `Invalid leave type: ${leaveType}`);
    }
    leave.leaveType = leaveType;
  }

  if (employeeId !== undefined) {
    const employee = await Employee.findOne({
      employeeId: String(employeeId).trim().toUpperCase(),
    });
    if (!employee) {
      throw new ApiError(400, 'Employee not found for the provided employee ID');
    }
    leave.employeeId = employee.employeeId;
    leave.employeeName = employee.fullName;
  }

  if (fromDate !== undefined) leave.fromDate = fromDate;
  if (toDate !== undefined) leave.toDate = toDate;
  if (reason !== undefined) leave.reason = reason;

  await leave.validate();

  res.status(200).json({
    success: true,
    message: 'Leave request updated successfully',
    data: leave,
  });
});

export const reviewLeave = asyncHandler(async (req, res) => {
  const leave = await LeaveRequest.findById(req.params.id);
  if (!leave) {
    throw new ApiError(404, 'Leave request not found');
  }

  if (leave.status !== 'Pending') {
    throw new ApiError(400, `Leave request has already been ${leave.status.toLowerCase()}`);
  }

  const { status, reviewedBy = '', reviewNotes = '' } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) {
    throw new ApiError(400, 'Review status must be Approved or Rejected');
  }

  leave.status = status;
  leave.reviewedBy = reviewedBy;
  leave.reviewNotes = reviewNotes;
  leave.reviewedAt = new Date();

  await leave.save();

  res.status(200).json({
    success: true,
    message: `Leave request ${status.toLowerCase()} successfully`,
    data: leave,
  });
});

export const deleteLeave = asyncHandler(async (req, res) => {
  const leave = await LeaveRequest.findByIdAndDelete(req.params.id);
  if (!leave) {
    throw new ApiError(404, 'Leave request not found');
  }

  res.status(200).json({
    success: true,
    message: 'Leave request deleted successfully',
  });
});
