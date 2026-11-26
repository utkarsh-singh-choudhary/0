const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { bus, EVENTS } = require('../events/bus');

// Loads a ticket and enforces ownership (admins can access everything).
async function getAccessibleTicket(req) {
  const ticket = await Ticket.findById(req.params.id).populate('createdBy', 'name email');
  if (!ticket) throw new AppError('Ticket not found', 404);
  if (req.user.role !== 'admin' && String(ticket.createdBy._id) !== String(req.user._id)) throw new AppError('Forbidden', 403);
  return ticket;
}
const emit = (event, ticket, actor, meta) => bus.emit(event, { ticket, actor, meta });

exports.create = asyncHandler(async (req, res) => {
  const ticket = await Ticket.create({ ...req.body, createdBy: req.user._id });
  emit(EVENTS.TICKET_CREATED, ticket, req.user);
  res.status(201).json({ success: true, data: ticket });
});

exports.list = asyncHandler(async (req, res) => {
  const { status, priority, category, search, page, limit, sort } = req.query;
  const filter = {};
  if (req.user.role !== 'admin') filter.createdBy = req.user._id; // data isolation
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (search) filter.$text = { $search: search };

  const dir = sort.startsWith('-') ? -1 : 1;
  const [data, total] = await Promise.all([
    Ticket.find(filter).populate('createdBy', 'name email')
      .sort({ [sort.replace('-', '')]: dir, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Ticket.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

exports.getOne = asyncHandler(async (req, res) => {
  const ticket = await getAccessibleTicket(req);
  const comments = await Comment.find({ ticket: ticket._id }).populate('author', 'name role').sort('createdAt');
  res.json({ success: true, data: { ticket, comments } });
});

// Owner edit/delete: only while the ticket is still "open". Admins are unrestricted.
exports.update = asyncHandler(async (req, res) => {
  const ticket = await getAccessibleTicket(req);
  if (req.user.role !== 'admin' && ticket.status !== 'open') throw new AppError('Only open tickets can be edited', 409);
  Object.assign(ticket, req.body);
  await ticket.save();
  emit(EVENTS.TICKET_UPDATED, ticket, req.user, { fields: Object.keys(req.body) });
  res.json({ success: true, data: ticket });
});

exports.remove = asyncHandler(async (req, res) => {
  const ticket = await getAccessibleTicket(req);
  if (req.user.role !== 'admin' && ticket.status !== 'open') throw new AppError('Only open tickets can be deleted', 409);
  await Promise.all([Comment.deleteMany({ ticket: ticket._id }), ticket.deleteOne()]);
  res.json({ success: true, message: 'Ticket deleted' });
});

// Admin only: change status and/or priority.
exports.manage = asyncHandler(async (req, res) => {
  const ticket = await getAccessibleTicket(req);
  const { status, priority } = req.body;
  const from = ticket.status;
  const oldPriority = ticket.priority;
  const statusChanged = status && status !== from;
  const priorityChanged = priority && priority !== oldPriority;

  if (priorityChanged) ticket.priority = priority;
  if (statusChanged) {
    ticket.status = status;
    ticket.resolvedAt = status === 'resolved' ? new Date() : undefined;
  }
  await ticket.save();

  if (priorityChanged) emit(EVENTS.TICKET_UPDATED, ticket, req.user, { fields: ['priority'], from: oldPriority, to: priority });
  if (statusChanged) {
    emit(EVENTS.STATUS_CHANGED, ticket, req.user, { from, to: status });
    if (status === 'resolved') emit(EVENTS.TICKET_RESOLVED, ticket, req.user);
  }
  res.json({ success: true, data: ticket });
});

exports.activity = asyncHandler(async (req, res) => {
  const ticket = await getAccessibleTicket(req);
  const data = await ActivityLog.find({ ticket: ticket._id }).populate('actor', 'name role').sort('createdAt');
  res.json({ success: true, data });
});

exports.stats = asyncHandler(async (req, res) => {
  const match = req.user.role === 'admin' ? {} : { createdBy: req.user._id };
  const group = (f) => Ticket.aggregate([{ $match: match }, { $group: { _id: `$${f}`, count: { $sum: 1 } } }]);
  const [byStatus, byPriority, byCategory, total] = await Promise.all([group('status'), group('priority'), group('category'), Ticket.countDocuments(match)]);
  const toObj = (arr) => Object.fromEntries(arr.map((x) => [x._id, x.count]));
  res.json({ success: true, data: { total, byStatus: toObj(byStatus), byPriority: toObj(byPriority), byCategory: toObj(byCategory) } });
});
