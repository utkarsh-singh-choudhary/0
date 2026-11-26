const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const sign = (user) => jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

// Public registration ALWAYS creates a "user" (prevents privilege escalation). Admins come from the seed script.
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const user = await User.create({ name, email, password, role: 'user' });
  res.status(201).json({ success: true, token: sign(user), user: publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(req.body.password))) throw new AppError('Invalid email or password', 401);
  res.json({ success: true, token: sign(user), user: publicUser(user) });
});

exports.me = (req, res) => res.json({ success: true, user: publicUser(req.user) });
