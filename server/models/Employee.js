import mongoose from 'mongoose';

export const EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract'];

export const EMPLOYEE_STATUSES = ['Active', 'On Leave', 'Inactive'];

export const EMPLOYEE_DEPARTMENTS = [
  'Cutting Department',
  'Sewing Line A',
  'Sewing Line B',
  'Quality Assurance',
  'Inventory & Warehouse',
  'Finance & Admin',
  'Export & Logistics',
  'Executive & IT',
];

const employeeSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
    },
    employmentType: {
      type: String,
      required: true,
      enum: {
        values: EMPLOYMENT_TYPES,
        message: 'Invalid employment type: {VALUE}',
      },
      default: 'Full-Time',
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: EMPLOYEE_STATUSES,
        message: 'Invalid status: {VALUE}',
      },
      default: 'Active',
    },
    joinDate: {
      type: Date,
      default: Date.now,
    },
    salary: {
      type: Number,
      default: 0,
      min: [0, 'Salary cannot be negative'],
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const Employee = mongoose.model('Employee', employeeSchema);

export default Employee;
