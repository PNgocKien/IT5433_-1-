const { pool } = require("../db/pool");

async function create(client, { waitingListId, action, performedByUserId, oldValue, newValue, reason }) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `insert into waiting_list_audit_logs (waiting_list_id, action, performed_by_user_id, old_value, new_value, reason)
     values ($1, $2, $3, $4, $5, $6)
     returning *`,
    [waitingListId || null, action, performedByUserId, oldValue || null, newValue || null, reason || null]
  );
  return rows[0];
}

module.exports = { create };
