const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const s = require('../utils/schemas');
const auth = require('../controllers/authController');
const tickets = require('../controllers/ticketController');
const comments = require('../controllers/commentController');
const notifications = require('../controllers/notificationController');

router.post('/auth/register', validate(s.register), auth.register);
router.post('/auth/login', validate(s.login), auth.login);
router.get('/auth/me', protect, auth.me);

router.use(protect); // everything below requires a valid JWT

router.get('/stats', tickets.stats);
router.route('/tickets').get(validate(s.listQuery, 'query'), tickets.list).post(validate(s.createTicket), tickets.create);
router.route('/tickets/:id').get(tickets.getOne).put(validate(s.updateTicket), tickets.update).delete(tickets.remove);
router.patch('/tickets/:id/manage', authorize('admin'), validate(s.manageTicket), tickets.manage);
router.get('/tickets/:id/activity', tickets.activity);
router.route('/tickets/:id/comments').get(comments.list).post(validate(s.comment), comments.add);
router.get('/notifications', notifications.list);
router.patch('/notifications/:id/read', notifications.markRead);

module.exports = router;
