/* Shared by the Postgres DAOs that write more than one row at a time. */

/** Runs fn inside one transaction, so a day is never left half-written. */
export async function inTransaction(db, fn) {
  const client = db.connect ? await db.connect() : db;
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    if (client !== db && client.release) client.release();
  }
}
