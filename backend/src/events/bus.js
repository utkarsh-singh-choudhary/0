const { EventEmitter } = require('events');
const EVENTS = Object.freeze({
  TICKET_CREATED: 'ticket.created',
  TICKET_UPDATED: 'ticket.updated',
  STATUS_CHANGED: 'ticket.status_changed',
  COMMENT_ADDED: 'comment.added',
  TICKET_RESOLVED: 'ticket.resolved',
});
const bus = new EventEmitter();
module.exports = { bus, EVENTS };
