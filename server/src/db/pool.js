import pg from 'pg';
import { env } from '../config/env.js';

// Return DATE (OID 1082) as plain 'YYYY-MM-DD' strings to avoid timezone shifts.
pg.types.setTypeParser(1082, (val) => val);

export const pool = new pg.Pool({
  connectionString: env.databaseUrl,
});

export async function query(text, params) {
  return pool.query(text, params);
}
