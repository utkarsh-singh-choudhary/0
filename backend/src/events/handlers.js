const { bus, EVENTS } = require('./bus');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const User = require('../models/User');

// Handler failures must never break the request that emitted the event.
const safe = (fn) => async (payload) => {
  try { await fn(payload); } catch (e) { console.error('[event-handler]', e.message); }
};

async function log(event, { ticket, actor, meta }) {
  await ActivityLog.create({ ticket: ticket._id, actor: actor._id, event, meta });
}

// Notify the ticket owner (if someone else acted) or all admins (if the owner acted).
async function notify({ ticket, actor }, message) {
  const ownerId = String(ticket.createdBy._id || ticket.createdBy);
  if (String(actor._id) !== ownerId) {
    await Notification.create({ user: ownerId, ticket: ticket._id, message });
  } else {
    const admins = await User.find({ role: 'admin' }).select('_id');
    if (admins.length) await Notification.insertMany(admins.map((a) => ({ user: a._id, ticket: ticket._id, message })));
  }
}

function register() {
  bus.removeAllListeners();
  bus.on(EVENTS.TICKET_CREATED, safe(async (p) => { await log(EVENTS.TICKET_CREATED, p); await notify(p, `New ticket: "${p.ticket.title}"`); }));
  bus.on(EVENTS.TICKET_UPDATED, safe(async (p) => { await log(EVENTS.TICKET_UPDATED, p); await notify(p, `Ticket "${p.ticket.title}" was updated`); }));
  bus.on(EVENTS.STATUS_CHANGED, safe(async (p) => { await log(EVENTS.STATUS_CHANGED, p); await notify(p, `Status of "${p.ticket.title}" changed to ${p.meta.to}`); }));
  bus.on(EVENTS.COMMENT_ADDED, safe(async (p) => { await log(EVENTS.COMMENT_ADDED, p); await notify(p, `New comment on "${p.ticket.title}"`); }));
  bus.on(EVENTS.TICKET_RESOLVED, safe(async (p) => {
    await log(EVENTS.TICKET_RESOLVED, p);
    await notify(p, `Ticket "${p.ticket.title}" has been resolved`);
    // Extension point: send email here (e.g. nodemailer).
  }));
}
module.exports = { register };
