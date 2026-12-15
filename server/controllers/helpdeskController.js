import HelpdeskTicket, { TICKET_PRIORITIES, TICKET_STATUSES } from '../models/HelpdeskTicket.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';
import { emitHelpdeskTicketCreated } from '../services/automationService.js';

export const getTickets = asyncHandler(async (req, res) => {
  const { search, status, priority, department } = req.query;
  const filter = {};

  if (status && status !== 'All') filter.status = status;
  if (priority && priority !== 'All') filter.priority = priority;
  if (department && department !== 'All') filter.department = department;

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { ticketId: regex },
      { issueTitle: regex },
      { issueDescription: regex },
      { reportedBy: regex },
      { assignedTo: regex },
    ];
  }

  const tickets = await HelpdeskTicket.find(filter).sort({ createdDate: -1, createdAt: -1 });

  res.status(200).json({
    success: true,
    count: tickets.length,
    data: tickets,
  });
});

export const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await HelpdeskTicket.findById(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Helpdesk ticket not found');
  }

  res.status(200).json({
    success: true,
    data: ticket,
  });
});

export const createTicket = asyncHandler(async (req, res) => {
  const {
    ticketId,
    issueTitle,
    issueDescription,
    reportedBy,
    department,
    priority = 'Medium',
    assignedTo = 'Unassigned',
  } = req.body;

  const ticket = await HelpdeskTicket.create({
    ticketId: ticketId || generateCode('TKT'),
    issueTitle,
    issueDescription,
    reportedBy,
    department,
    priority,
    assignedTo,
    status: 'Open',
    createdDate: new Date(),
  });

  await emitHelpdeskTicketCreated(ticket).catch(() => {});

  res.status(201).json({
    success: true,
    message: 'Helpdesk ticket created successfully',
    data: ticket,
  });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await HelpdeskTicket.findById(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Helpdesk ticket not found');
  }

  const { priority, status, assignedTo, resolutionNotes, issueTitle, issueDescription } = req.body;

  if (priority !== undefined) {
    if (!TICKET_PRIORITIES.includes(priority)) {
      throw new ApiError(400, `Invalid priority: ${priority}`);
    }
    ticket.priority = priority;
  }

  if (status !== undefined) {
    if (!TICKET_STATUSES.includes(status)) {
      throw new ApiError(400, `Invalid status: ${status}`);
    }
    ticket.status = status;
    if (['Resolved', 'Closed'].includes(status) && !ticket.resolvedAt) {
      ticket.resolvedAt = new Date();
    }
  }

  if (assignedTo !== undefined) ticket.assignedTo = assignedTo;
  if (resolutionNotes !== undefined) ticket.resolutionNotes = resolutionNotes;
  if (issueTitle !== undefined) ticket.issueTitle = issueTitle;
  if (issueDescription !== undefined) ticket.issueDescription = issueDescription;

  await ticket.save();

  res.status(200).json({
    success: true,
    message: 'Helpdesk ticket updated successfully',
    data: ticket,
  });
});

export const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await HelpdeskTicket.findByIdAndDelete(req.params.id);
  if (!ticket) {
    throw new ApiError(404, 'Helpdesk ticket not found');
  }

  res.status(200).json({
    success: true,
    message: 'Helpdesk ticket deleted successfully',
  });
});
