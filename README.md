# Support Ticket Management System (Mini Helpdesk)

Users raise support tickets; admins triage and resolve them. Built with **Node.js + Express + MongoDB (Mongoose)** and a **React (Vite)** frontend.

## Features
- JWT auth (register/login), roles `user` and `admin`, role-based access control
- Ticket CRUD with title, description, category, priority, status
- Comments by owners and admins; admin dashboard filters (status/priority/category), search, sort, pagination
- **Event-driven workflow**: `ticket.created`, `ticket.updated`, `ticket.status_changed`, `comment.added`, `ticket.resolved` → activity log + in-app notifications
- Dashboard statistics, validation (Zod), centralized error handling, Helmet, CORS, rate limiting
- Automated tests (Jest + Supertest), Docker support, Postman collection

## Tech stack
Node.js, Express, MongoDB/Mongoose, JWT, bcryptjs, Zod, Helmet, React 18 (Vite), Jest/Supertest, Docker.

## Project structure
```
backend/
  src/
    config/        DB connection
    models/        User, Ticket, Comment, ActivityLog, Notification
    controllers/   request handling + business rules
    routes/        REST routes + middleware wiring
    middleware/    auth (JWT/roles), validation, error handling
    events/        event bus + handlers (activity log, notifications)
    utils/         Zod schemas, AppError, asyncHandler
  scripts/seed.js  creates the admin account
  tests/           integration tests
frontend/          React UI (login, tickets, comments, admin controls, dashboard)
postman_collection.json
docker-compose.yml
```

## Setup

### Option A – Docker (easiest)
```bash
docker compose up --build
docker compose exec backend npm run seed     # creates admin
```
Frontend: http://localhost:5173 · API: http://localhost:5000/api

### Option B – Local
Requires Node 18+ and a running MongoDB.
```bash
# backend
cd backend && cp .env.example .env && npm install
npm run seed        # admin: admin@helpdesk.com / Admin@12345 (change in .env)
npm run dev         # http://localhost:5000

# frontend
cd frontend && cp .env.example .env && npm install && npm run dev   # http://localhost:5173

# tests
cd backend && npm test
```

## API documentation
Base URL: `/api` · Auth: `Authorization: Bearer <token>` · Import `postman_collection.json` for ready-made requests (token/ticketId auto-saved).

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | /auth/register | public | Register (always role `user`) |
| POST | /auth/login | public | Login, returns JWT |
| GET | /auth/me | auth | Current user |
| POST | /tickets | auth | Create ticket |
| GET | /tickets | auth | List (users: own, admins: all). Query: `status, priority, category, search, page, limit, sort` |
| GET | /tickets/:id | owner/admin | Ticket + comments |
| PUT | /tickets/:id | owner/admin | Edit (owners: only while `open`) |
| DELETE | /tickets/:id | owner/admin | Delete (owners: only while `open`) |
| PATCH | /tickets/:id/manage | **admin** | Update `status` and/or `priority` |
| GET | /tickets/:id/activity | owner/admin | Activity log from events |
| GET/POST | /tickets/:id/comments | owner/admin | List / add comment |
| GET | /stats | auth | Ticket counts by status/priority/category |
| GET | /notifications | auth | Own notifications |
| PATCH | /notifications/:id/read | auth | Mark as read |

Responses: `{ success, data, ... }`; errors: `{ success:false, message, errors? }` with status 400/401/403/404/409/422/500.

## Database design (MongoDB)
- **User** `{name, email (unique), password (bcrypt, select:false), role: user|admin}`
- **Ticket** `{title, description, category, priority, status, createdBy→User, resolvedAt}`
  Indexes: `createdBy`; compound `status+priority+createdAt` (admin filters); text index on title/description (search).
- **Comment** `{ticket→Ticket (indexed), author→User, message}` – separate collection so threads can grow without bloating the ticket document, and each comment is tied to ticket + user.
- **ActivityLog** `{ticket, actor, event, meta}` – append-only audit trail of events.
- **Notification** `{user, ticket, message, read}` – per-user inbox.

Relationships: User 1─∞ Ticket, Ticket 1─∞ Comment, Ticket 1─∞ ActivityLog, User 1─∞ Notification.

## Event handling
Controllers emit events on a Node `EventEmitter` bus (`events/bus.js`) *after* the DB write succeeds. Handlers (`events/handlers.js`) write an **ActivityLog** entry and create **Notifications** (owner acts → all admins notified; admin acts → ticket owner notified). Handlers are wrapped so a failure never breaks the API response. `ticket.resolved` is the natural hook for email (e.g. nodemailer); swapping the emitter for a queue (BullMQ/RabbitMQ) would not change controllers.

## Implementation decisions & security
- Public registration can **never** create admins (role is forced to `user`); admins are seeded.
- Ownership enforced server-side on every ticket/comment route; list queries are scoped by `createdBy` for non-admins.
- Business rules: owners can edit/delete only `open` tickets; no comments on `closed` tickets.
- Passwords hashed (bcrypt, cost 12); generic login error to avoid user enumeration; JWT secret from env; Helmet, CORS allow-list, body size limit, rate-limit on auth routes; Zod validation with field-level errors.
- Layered design: routes → middleware → controllers → models; events decoupled from controllers.

## Deployment
Backend → Render/Railway (env: `MONGO_URI` from MongoDB Atlas, `JWT_SECRET`, `CLIENT_URL`); frontend → Vercel/Netlify (env: `VITE_API_URL`). Run `npm run seed` once against the deployed DB.

**Live link:** _add here after deploying_
