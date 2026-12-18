import mongoose from 'mongoose';

export const LEAVE_TYPES = ['Annual', 'Sick', 'Casual', 'Unpaid', 'Maternity', 'Paternity'];

export const LEAVE_STATUSES = ['Pending', 'Approved', 'Rejected'];

const leaveRequestSchema = new mongoose.Schema(
  {
    leaveId: {
      type: String,
      required: [true, 'Leave ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      uppercase: true,
      trim: true,
    },
    employeeName: {
      type: String,
      required: [true, 'Employee name is required'],
      trim: true,
    },
    leaveType: {
      type: String,
      required: true,
      enum: {
        values: LEAVE_TYPES,
        message: 'Invalid leave type: {VALUE}',
      },
      default: 'Annual',
    },
    fromDate: {
      type: Date,
      required: [true, 'From date is required'],
    },
    toDate: {
      type: Date,
      required: [true, 'To date is required'],
    },
    days: {
      type: Number,
      required: true,
      min: [1, 'Leave must be at least 1 day'],
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      trim: true,
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: LEAVE_STATUSES,
        message: 'Invalid status: {VALUE}',
      },
      default: 'Pending',
    },
    reviewedBy: {
      type: String,
      default: '',
      trim: true,
    },
    reviewNotes: {
      type: String,
      default: '',
      trim: true,
    },
    appliedDate: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

leaveRequestSchema.pre('validate', function (next) {
  if (this.fromDate && this.toDate && this.toDate < this.fromDate) {
    this.invalidate('toDate', 'To date must be on or after from date');
  }
  if (this.fromDate && this.toDate) {
    const msPerDay = 24 * 60 * 60 * 1000;
    this.days = Math.round((this.toDate - this.fromDate) / msPerDay) + 1;
  }
  next();
});

const LeaveRequest = mongoose.model('LeaveRequest', leaveRequestSchema);

export default LeaveRequest;
