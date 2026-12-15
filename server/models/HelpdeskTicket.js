import mongoose from 'mongoose';

export const TICKET_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const TICKET_STATUSES = ['Open', 'In Progress', 'Pending', 'Resolved', 'Closed'];

const helpdeskTicketSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: [true, 'Ticket ID is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    issueTitle: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
    },
    issueDescription: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
    },
    reportedBy: {
      type: String,
      required: [true, 'Reported by is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    priority: {
      type: String,
      required: true,
      enum: {
        values: TICKET_PRIORITIES,
        message: 'Invalid priority: {VALUE}',
      },
      default: 'Medium',
    },
    assignedTo: {
      type: String,
      default: 'Unassigned',
      trim: true,
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: TICKET_STATUSES,
        message: 'Invalid status: {VALUE}',
      },
      default: 'Open',
    },
    createdDate: {
      type: Date,
      default: Date.now,
    },
    resolutionNotes: {
      type: String,
      default: '',
      trim: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const HelpdeskTicket = mongoose.model('HelpdeskTicket', helpdeskTicketSchema);
export default HelpdeskTicket;
