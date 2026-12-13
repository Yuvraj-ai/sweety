import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';

// Point tests at the dedicated sweety_test database before importing app/pool
process.env.DATABASE_URL = 'postgresql://imyuvi@localhost:5432/sweety_test';
process.env.JWT_SECRET = 'test-secret-key';

const { createApp } = await import('../src/app.js');
const { runMigrations } = await import('../src/db/migrate.js');
const { pool } = await import('../src/db/pool.js');
const { getReportDateRanges, formatLocalDate } = await import('../src/utils/dates.js');

const app = createApp();

describe('Sweety API', () => {
  beforeAll(async () => {
    await runMigrations();
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE TABLE readings, users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  async function registerAndLogin(name = 'Test User', email = 'user@example.com') {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name, email, password: 'password123' });
    return res.body;
  }

  describe('Auth & User Isolation', () => {
    it('hashes passwords with bcrypt and allows login', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Aarav',
        email: 'aarav@example.com',
        password: 'mypassword',
      });
      expect(reg.status).toBe(201);
      expect(reg.body.token).toBeTruthy();

      const dbUser = await pool.query(
        'SELECT password_hash FROM users WHERE email = $1',
        ['aarav@example.com']
      );
      expect(dbUser.rows[0].password_hash).not.toBe('mypassword');
      expect(dbUser.rows[0].password_hash.startsWith('$2')).toBe(true);

      const loginOk = await request(app).post('/api/auth/login').send({
        email: 'aarav@example.com',
        password: 'mypassword',
      });
      expect(loginOk.status).toBe(200);
      expect(loginOk.body.token).toBeTruthy();

      const loginBad = await request(app).post('/api/auth/login').send({
        email: 'aarav@example.com',
        password: 'wrongpassword',
      });
      expect(loginBad.status).toBe(401);
    });

    it('isolates readings per user', async () => {
      const userA = await registerAndLogin('User A', 'a@example.com');
      const userB = await registerAndLogin('User B', 'b@example.com');

      const created = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${userA.token}`)
        .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 95 });
      expect(created.status).toBe(201);

      const listB = await request(app)
        .get('/api/readings')
        .set('Authorization', `Bearer ${userB.token}`);
      expect(listB.status).toBe(200);
      expect(listB.body.readings).toHaveLength(0);

      const editB = await request(app)
        .put(`/api/readings/${created.body.reading.id}`)
        .set('Authorization', `Bearer ${userB.token}`)
        .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 110 });
      expect(editB.status).toBe(404);
    });
  });

  describe('Reading Validation Rules', () => {
    it('enforces required value, integer range 40-600, and non-future date', async () => {
      const { token } = await registerAndLogin();

      const missingVal = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: '' });
      expect(missingVal.status).toBe(400);
      expect(missingVal.body.error).toBe('Please enter a glucose value.');

      for (const badValue of [39, 601, 120.5, 'abc']) {
        const res = await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${token}`)
          .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: badValue });
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Value must be between 40 and 600 mg/dl.');
      }

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const futureRes = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({
          date: formatLocalDate(tomorrow),
          slot: 'Morning (fasting)',
          value: 100,
        });
      expect(futureRes.status).toBe(400);
      expect(futureRes.body.error).toBe('Date cannot be in the future.');
    });

    it('enforces one reading per slot per day and max 4 readings per day', async () => {
      const { token } = await registerAndLogin();
      const date = '2026-10-15';

      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date, slot: 'After lunch', value: 140 })
        .expect(201);

      const dupSlot = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date, slot: 'After lunch', value: 145 });
      expect(dupSlot.status).toBe(409);
      expect(dupSlot.body.error).toBe(
        'You already have an After lunch reading for this date.'
      );

      for (const slot of ['Morning (fasting)', 'After breakfast', 'After dinner']) {
        await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${token}`)
          .send({ date, slot, value: 120 })
          .expect(201);
      }

      const fifth = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date, slot: 'Morning (fasting)', value: 110 });
      expect(fifth.status).toBe(400);
      expect(fifth.body.error).toBe('You can add only 4 readings per day.');
    });

    it('supports editing, deleting, and pagination', async () => {
      const { token } = await registerAndLogin();
      const r1 = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2026-10-14', slot: 'Morning (fasting)', value: 92 });
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 98 });

      const updated = await request(app)
        .put(`/api/readings/${r1.body.reading.id}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ date: '2026-10-14', slot: 'After breakfast', value: 131 });
      expect(updated.status).toBe(200);
      expect(updated.body.reading.slot).toBe('After breakfast');
      expect(updated.body.reading.value).toBe(131);

      const page1 = await request(app)
        .get('/api/readings?page=1&limit=1')
        .set('Authorization', `Bearer ${token}`);
      expect(page1.status).toBe(200);
      expect(page1.body.readings).toHaveLength(1);
      expect(page1.body.pagination).toEqual({
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
      });

      const del = await request(app)
        .delete(`/api/readings/${r1.body.reading.id}`)
        .set('Authorization', `Bearer ${token}`);
      expect(del.status).toBe(200);
    });
  });

  describe('Reports', () => {
    it('computes daily, month-to-date, and previous monthly ranges including Jan->Dec', () => {
      expect(getReportDateRanges('2026-10-15')).toEqual({
        daily: { start: '2026-10-15', end: '2026-10-15' },
        monthToDate: { start: '2026-10-01', end: '2026-10-15' },
        monthly: { start: '2026-09-01', end: '2026-09-30' },
      });

      expect(getReportDateRanges('2026-01-10')).toEqual({
        daily: { start: '2026-01-10', end: '2026-01-10' },
        monthToDate: { start: '2026-01-01', end: '2026-01-10' },
        monthly: { start: '2025-12-01', end: '2025-12-31' },
      });
    });

    it('calculates highest, lowest, average (1 decimal), count, and empty states', async () => {
      const { token } = await registerAndLogin();

      const emptyRes = await request(app)
        .get('/api/reports?date=2026-10-15')
        .set('Authorization', `Bearer ${token}`);
      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.daily.count).toBe(0);
      expect(emptyRes.body.daily.average).toBeNull();

      // Seed readings in Sep 2026 (Monthly), Oct 1-14 (MTD), and Oct 15 (Daily + MTD)
      const entries = [
        { date: '2026-09-10', slot: 'Morning (fasting)', value: 90 },
        { date: '2026-09-20', slot: 'After lunch', value: 151 },
        { date: '2026-10-05', slot: 'Morning (fasting)', value: 100 },
        { date: '2026-10-15', slot: 'Morning (fasting)', value: 95 },
        { date: '2026-10-15', slot: 'After lunch', value: 140 },
      ];
      for (const entry of entries) {
        await request(app)
          .post('/api/readings')
          .set('Authorization', `Bearer ${token}`)
          .send(entry)
          .expect(201);
      }

      const report = await request(app)
        .get('/api/reports?date=2026-10-15')
        .set('Authorization', `Bearer ${token}`);
      expect(report.status).toBe(200);

      expect(report.body.daily).toMatchObject({
        count: 2,
        highest: 140,
        lowest: 95,
        average: 117.5,
      });
      expect(report.body.daily.readings).toHaveLength(2);

      expect(report.body.monthToDate).toMatchObject({
        count: 3,
        highest: 140,
        lowest: 95,
        average: 111.7,
      });

      expect(report.body.monthly).toMatchObject({
        count: 2,
        highest: 151,
        lowest: 90,
        average: 120.5,
      });
    });
  });
});
