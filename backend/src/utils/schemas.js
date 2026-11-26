const { z } = require('zod');
const category = z.enum(['technical', 'billing', 'account', 'general']);
const priority = z.enum(['low', 'medium', 'high', 'urgent']);
const status = z.enum(['open', 'in_progress', 'resolved', 'closed']);

exports.register = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
});
exports.login = z.object({ email: z.string().trim().email(), password: z.string().min(1) });

exports.createTicket = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(5000),
  category: category.optional(),
  priority: priority.optional(),
});
exports.updateTicket = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  category: category.optional(),
  priority: priority.optional(),
}).refine((o) => Object.keys(o).length > 0, 'Provide at least one field');
exports.manageTicket = z.object({ status: status.optional(), priority: priority.optional() })
  .refine((o) => Object.keys(o).length > 0, 'Provide status and/or priority');
exports.comment = z.object({ message: z.string().trim().min(1).max(2000) });

exports.listQuery = z.object({
  status: status.optional(),
  priority: priority.optional(),
  category: category.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  sort: z.enum(['createdAt', '-createdAt', 'priority', '-priority', 'status', '-status']).default('-createdAt'),
});
