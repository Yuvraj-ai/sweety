import bcrypt from 'bcrypt';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';
import { runMigrations } from './migrate.js';

const SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildSampleReadings(today = new Date()) {
  const readings = [];
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const currentDay = today.getDate();

  // Previous month readings (15 days spread across the previous month)
  const prevMonthDate = new Date(currentYear, currentMonth, 0);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth();
  const daysInPrevMonth = prevMonthDate.getDate();

  for (let d = 1; d <= daysInPrevMonth; d += 2) {
    const dateStr = formatDate(new Date(prevYear, prevMonth, d));
    const daySlots = d % 4 === 1 ? SLOTS : SLOTS.slice(0, 3);
    daySlots.forEach((slot, idx) => {
      const base = idx === 0 ? 96 : idx === 1 ? 138 : idx === 2 ? 145 : 132;
      const offset = ((d * 7 + idx * 11) % 27) - 10;
      readings.push({ date: dateStr, slot, value: base + offset });
    });
  }

  // Current month-to-date readings up to today
  for (let d = 1; d <= currentDay; d += 1) {
    // Leave yesterday or a couple days with fewer than 4 readings, and today with 2 readings
    // so the user can test adding readings on today's date immediately.
    if (d === currentDay) {
      const dateStr = formatDate(new Date(currentYear, currentMonth, d));
      readings.push({ date: dateStr, slot: 'Morning (fasting)', value: 98 });
      readings.push({ date: dateStr, slot: 'After breakfast', value: 136 });
      continue;
    }

    if (d % 3 === 0) continue; // Some days have no readings

    const dateStr = formatDate(new Date(currentYear, currentMonth, d));
    const slotCount = d % 2 === 0 ? 4 : 3;
    for (let idx = 0; idx < slotCount; idx += 1) {
      const base = idx === 0 ? 94 : idx === 1 ? 134 : idx === 2 ? 142 : 129;
      const offset = ((d * 5 + idx * 13) % 25) - 9;
      readings.push({ date: dateStr, slot: SLOTS[idx], value: base + offset });
    }
  }

  return readings;
}

export async function seedDatabase() {
  await runMigrations();

  const demoEmail = 'demo@sweety.app';
  const demoPassword = 'password123';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [
    demoEmail,
  ]);

  let userId;
  if (existing.rows.length > 0) {
    userId = existing.rows[0].id;
    await pool.query(
      'UPDATE users SET name = $1, password_hash = $2 WHERE id = $3',
      ['Aarav Sharma', passwordHash, userId]
    );
    await pool.query('DELETE FROM readings WHERE user_id = $1', [userId]);
  } else {
    const inserted = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
      ['Aarav Sharma', demoEmail, passwordHash]
    );
    userId = inserted.rows[0].id;
  }

  const samples = buildSampleReadings();
  for (const item of samples) {
    await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, reading_date, slot) DO UPDATE SET value = EXCLUDED.value`,
      [userId, item.date, item.slot, item.value]
    );
  }

  return { email: demoEmail, password: demoPassword, count: samples.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seedDatabase()
    .then(({ email, password, count }) => {
      console.log(`Seeded demo user (${email} / ${password}) with ${count} readings.`);
      return pool.end();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
