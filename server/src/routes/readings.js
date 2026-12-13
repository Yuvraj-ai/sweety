import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import {
  SLOTS,
  MAX_READINGS_PER_DAY,
  MIN_GLUCOSE_VALUE,
  MAX_GLUCOSE_VALUE,
  formatSlotDuplicateMessage,
} from '../constants/slots.js';
import { isValidDateString, isFutureDate } from '../utils/dates.js';

const router = Router();
router.use(requireAuth);

function validateReadingInput({ date, slot, value }) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return { error: 'Please enter a glucose value.' };
  }

  const rawValue = String(value).trim();
  if (!/^-?\d+$/.test(rawValue)) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  const numericValue = Number(rawValue);
  if (
    !Number.isInteger(numericValue) ||
    numericValue < MIN_GLUCOSE_VALUE ||
    numericValue > MAX_GLUCOSE_VALUE
  ) {
    return { error: 'Value must be between 40 and 600 mg/dl.' };
  }

  if (!isValidDateString(date)) {
    return { error: 'Please enter a valid date.' };
  }

  if (isFutureDate(date)) {
    return { error: 'Date cannot be in the future.' };
  }

  if (!SLOTS.includes(slot)) {
    return { error: 'Please select a valid time slot.' };
  }

  return {
    data: {
      date,
      slot,
      value: numericValue,
    },
  };
}

function mapReadingRow(row) {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.reading_date,
    slot: row.slot,
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { date } = req.query;
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;

    const conditions = ['user_id = $1'];
    const params = [req.user.id];

    if (date !== undefined) {
      if (!isValidDateString(String(date))) {
        return res.status(400).json({ error: 'Invalid date filter.' });
      }
      params.push(String(date));
      conditions.push(`reading_date = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total FROM readings WHERE ${whereClause}`,
      params
    );
    const total = countResult.rows[0].total;

    const dataParams = [...params, limit, offset];
    const rowsResult = await pool.query(
      `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
       FROM readings
       WHERE ${whereClause}
       ORDER BY reading_date DESC,
         array_position(ARRAY['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']::varchar[], slot) ASC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return res.json({
      readings: rowsResult.rows.map(mapReadingRow),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const validation = validateReadingInput(req.body || {});
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }

    const { date, slot, value } = validation.data;

    const existingForDay = await pool.query(
      'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2',
      [req.user.id, date]
    );

    if (existingForDay.rows.length >= MAX_READINGS_PER_DAY) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    if (existingForDay.rows.some((r) => r.slot === slot)) {
      return res.status(409).json({ error: formatSlotDuplicateMessage(slot) });
    }

    const inserted = await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
      [req.user.id, date, slot, value]
    );

    return res.status(201).json({ reading: mapReadingRow(inserted.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: formatSlotDuplicateMessage(req.body?.slot || 'selected'),
      });
    }
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const readingId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(readingId) || readingId <= 0) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const existing = await pool.query(
      'SELECT id FROM readings WHERE id = $1 AND user_id = $2',
      [readingId, req.user.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    const validation = validateReadingInput(req.body || {});
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }

    const { date, slot, value } = validation.data;

    const othersForDay = await pool.query(
      'SELECT id, slot FROM readings WHERE user_id = $1 AND reading_date = $2 AND id <> $3',
      [req.user.id, date, readingId]
    );

    if (othersForDay.rows.length >= MAX_READINGS_PER_DAY) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    if (othersForDay.rows.some((r) => r.slot === slot)) {
      return res.status(409).json({ error: formatSlotDuplicateMessage(slot) });
    }

    const updated = await pool.query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
      [date, slot, value, readingId, req.user.id]
    );

    return res.json({ reading: mapReadingRow(updated.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        error: formatSlotDuplicateMessage(req.body?.slot || 'selected'),
      });
    }
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const readingId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(readingId) || readingId <= 0) {
      return res.status(400).json({ error: 'Invalid reading ID.' });
    }

    const deleted = await pool.query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
      [readingId, req.user.id]
    );

    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    return res.json({ message: 'Reading deleted.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
