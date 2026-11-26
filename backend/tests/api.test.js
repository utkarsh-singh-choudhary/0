process.env.JWT_SECRET = 'test_secret';
process.env.NODE_ENV = 'test';
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');

let mongod, userToken, adminToken, ticketId;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await User.create({ name: 'Admin', email: 'admin@test.com', password: 'Admin@12345', role: 'admin' });
  const a = await request(app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'Admin@12345' });
  adminToken = a.body.token;
});
afterAll(async () => { await mongoose.disconnect(); await mongod.stop(); });

test('register cannot self-assign admin role', async () => {
  const r = await request(app).post('/api/auth/register')
    .send({ name: 'Bob', email: 'bob@test.com', password: 'password123', role: 'admin' });
  expect(r.status).toBe(201);
  expect(r.body.user.role).toBe('user');
  userToken = r.body.token;
});

test('validation rejects bad ticket', async () => {
  const r = await request(app).post('/api/tickets').set('Authorization', `Bearer ${userToken}`).send({ title: 'x' });
  expect(r.status).toBe(422);
});

test('user creates ticket, comments; admin resolves; events logged', async () => {
  const c = await request(app).post('/api/tickets').set('Authorization', `Bearer ${userToken}`)
    .send({ title: 'Login broken', description: 'I cannot log in to my account' });
  expect(c.status).toBe(201);
  ticketId = c.body.data._id;

  const cm = await request(app).post(`/api/tickets/${ticketId}/comments`).set('Authorization', `Bearer ${userToken}`).send({ message: 'Please help' });
  expect(cm.status).toBe(201);

  const m = await request(app).patch(`/api/tickets/${ticketId}/manage`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'resolved', priority: 'high' });
  expect(m.body.data.status).toBe('resolved');

  await new Promise((r) => setTimeout(r, 300));
  const log = await request(app).get(`/api/tickets/${ticketId}/activity`).set('Authorization', `Bearer ${adminToken}`);
  const events = log.body.data.map((l) => l.event);
  expect(events).toEqual(expect.arrayContaining(['ticket.created', 'comment.added', 'ticket.status_changed', 'ticket.resolved']));
});

test('user cannot use admin endpoint or see others tickets', async () => {
  const m = await request(app).patch(`/api/tickets/${ticketId}/manage`).set('Authorization', `Bearer ${userToken}`).send({ status: 'closed' });
  expect(m.status).toBe(403);
  const o = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@test.com', password: 'password123' });
  const g = await request(app).get(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${o.body.token}`);
  expect(g.status).toBe(403);
});
