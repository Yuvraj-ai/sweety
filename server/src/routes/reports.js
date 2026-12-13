import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getTodayDateString,
  isValidDateString,
  getReportDateRanges,
} from '../utils/dates.js';

const router = Router();
router.use(requireAuth);

async function queryRangeStats(userId, startDate, endDate) {
  const result = await pool.query(
    `SELECT
       COUNT(*)::int AS count,
       MAX(value)::int AS highest,
       MIN(value)::int AS lowest,
       ROUND(AVG(value)::numeric, 1)::float AS average
     FROM readings
     WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3`,
    [userId, startDate, endDate]
  );

  const row = result.rows[0];
  return {
    start: startDate,
    end: endDate,
    count: row.count,
    highest: row.count > 0 ? row.highest : null,
    lowest: row.count > 0 ? row.lowest : null,
    average: row.count > 0 ? row.average : null,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const selectedDate = req.query.date ? String(req.query.date) : getTodayDateString();
    if (!isValidDateString(selectedDate)) {
      return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
    }

    const { daily, monthToDate, monthly } = getReportDateRanges(selectedDate);

    const [dailyStats, monthToDateStats, monthlyStats, dailyReadingsRes, chartSeriesRes] =
      await Promise.all([
        queryRangeStats(req.user.id, daily.start, daily.end),
        queryRangeStats(req.user.id, monthToDate.start, monthToDate.end),
        queryRangeStats(req.user.id, monthly.start, monthly.end),
        pool.query(
          `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
           FROM readings
           WHERE user_id = $1 AND reading_date = $2
           ORDER BY array_position(ARRAY['Morning (fasting)', 'After breakfast', 'After lunch', 'After dinner']::varchar[], slot) ASC`,
          [req.user.id, selectedDate]
        ),
        pool.query(
          `SELECT
             reading_date AS date,
             ROUND(AVG(value)::numeric, 1)::float AS average,
             MAX(value)::int AS highest,
             MIN(value)::int AS lowest,
             COUNT(*)::int AS count
           FROM readings
           WHERE user_id = $1 AND reading_date BETWEEN $2 AND $3
           GROUP BY reading_date
           ORDER BY reading_date ASC`,
          [req.user.id, monthToDate.start, monthToDate.end]
        ),
      ]);

    return res.json({
      selectedDate,
      daily: {
        ...dailyStats,
        readings: dailyReadingsRes.rows.map((row) => ({
          id: row.id,
          userId: row.user_id,
          date: row.reading_date,
          slot: row.slot,
          value: row.value,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
      },
      monthToDate: monthToDateStats,
      monthly: monthlyStats,
      chartSeries: chartSeriesRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
