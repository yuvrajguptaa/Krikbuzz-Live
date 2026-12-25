import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { matchSimulator } from '../src/simulator/matchSimulator.js';
import { setupTestDB, clearTestDB, teardownTestDB } from './setup.js';

describe('Authentication & Authorization (M1)', () => {
  const app = createApp();

  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    await matchSimulator.ensureDemoMatch('demo');
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it('GET /api/health returns exact {"status":"ok"}', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('signup succeeds, returns token & user without passwordHash, and forces fan role', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Cricket Fan',
      email: 'fan@example.com',
      password: 'SecurePassword123',
      role: 'admin', // attempted privilege escalation must be ignored
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('fan@example.com');
    expect(res.body.user.role).toBe('fan');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
  });

  it('duplicate email signup is rejected with 409', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Fan One',
      email: 'dup@example.com',
      password: 'SecurePassword123',
    });

    const dup = await request(app).post('/api/auth/signup').send({
      name: 'Fan Two',
      email: 'DUP@example.com',
      password: 'SecurePassword456',
    });
    expect(dup.status).toBe(409);
  });

  it('login succeeds with valid credentials and fails with invalid password', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'SecurePassword123',
    });

    const ok = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'SecurePassword123',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.user.passwordHash).toBeUndefined();

    const bad = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword!',
    });
    expect(bad.status).toBe(401);
  });

  it('invalid JWT is rejected with 401', async () => {
    const res = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', 'Bearer not.a.valid.jwt');
    expect(res.status).toBe(401);
  });

  it('fan cannot access admin simulate endpoint (403) while admin succeeds (200)', async () => {
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Regular Fan',
      email: 'regular@example.com',
      password: 'SecurePassword123',
    });

    const fanAttempt = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${signupRes.body.token}`)
      .send({ count: 1 });
    expect(fanAttempt.status).toBe(403);

    // Seed admin directly
    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    await User.create({
      name: 'Match Admin',
      email: 'admin@example.com',
      passwordHash,
      role: 'admin',
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    expect(adminLogin.body.user.role).toBe('admin');

    const adminSim = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminLogin.body.token}`)
      .send({ count: 2 });
    expect(adminSim.status).toBe(200);
    expect(adminSim.body.simulated).toBe(2);
    expect(adminSim.body.balls).toHaveLength(2);
  });
});
