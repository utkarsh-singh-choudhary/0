const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { bus, EVENTS } = require('../events/bus');

async function accessibleTicket(req) {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) throw new AppError('Ticket not found', 404);
  if (req.user.role !== 'admin' && String(ticket.createdBy) !== String(req.user._id)) throw new AppError('Forbidden', 403);
  return ticket;
}

exports.list = asyncHandler(async (req, res) => {
  const ticket = await accessibleTicket(req);
  const data = await Comment.find({ ticket: ticket._id }).populate('author', 'name role').sort('createdAt');
  res.json({ success: true, data });
});

exports.add = asyncHandler(async (req, res) => {
  const ticket = await accessibleTicket(req);
  if (ticket.status === 'closed') throw new AppError('Cannot comment on a closed ticket', 409);
  const comment = await Comment.create({ ticket: ticket._id, author: req.user._id, message: req.body.message });
  bus.emit(EVENTS.COMMENT_ADDED, { ticket, actor: req.user, meta: { commentId: comment._id } });
  res.status(201).json({ success: true, data: comment });
});
