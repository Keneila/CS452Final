/* PostgreSQL connection pool. Set DATABASE_URL to point somewhere else; the default is the local
   Docker container (container mm-postgres, see ARCHITECTURE.md). devpassword is for local
   development only: never use it on a real server. */
import pg from 'pg';

export const DEFAULT_DATABASE_URL = 'postgres://postgres:devpassword@localhost:5432/menstrual_manager';
/** Tests use their own database so they never touch your data. Create it with npm run db:reset:test. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://postgres:devpassword@localhost:5432/menstrual_manager_test';

// Return DATE columns as 'YYYY-MM-DD' strings (the app's day format) instead of JS Dates,
// which would shift by the server's time zone.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export function createPool(url = process.env.DATABASE_URL || DEFAULT_DATABASE_URL) {
  return new pg.Pool({ connectionString: url, max: 10 });
}
