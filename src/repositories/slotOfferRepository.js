const { pool } = require("../db/pool");

async function create(client, { slotId, waitingListId, patientId, timeoutMinutes }) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `insert into slot_offers (slot_id, waiting_list_id, patient_id, expires_at)
     values ($1, $2, $3, now() + ($4 * interval '1 minute'))
     returning *`,
    [slotId, waitingListId, patientId, timeoutMinutes]
  );
  return rows[0];
}

async function listPendingByPatient(patientId) {
  const { rows } = await pool.query(
    `select o.*, sl.date, sl.start_time, sl.end_time, d.name as doctor_name, d.room, sp.name as specialization_name
     from slot_offers o
     join slots sl on sl.id = o.slot_id
     join doctors d on d.id = sl.doctor_id
     join specializations sp on sp.id = d.specialization_id
     where o.patient_id = $1
       and o.status = 'pending'
       and o.expires_at > now()
     order by o.created_at desc`,
    [patientId]
  );
  return rows;
}

async function findForUpdate(client, id) {
  const { rows } = await client.query(
    `select * from slot_offers where id = $1 for update`,
    [id]
  );
  return rows[0] || null;
}

async function acceptIfValid(client, id) {
  const { rows } = await client.query(
    `update slot_offers
     set status = 'accepted'
     where id = $1
       and status = 'pending'
       and expires_at > now()
     returning *`,
    [id]
  );
  return rows[0] || null;
}

async function updateStatus(client, id, status) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `update slot_offers set status = $2 where id = $1 returning *`,
    [id, status]
  );
  return rows[0] || null;
}

async function overridePendingBySlot(client, slotId) {
  const { rows } = await client.query(
    `update slot_offers
     set status = 'overridden'
     where slot_id = $1 and status = 'pending'
     returning *`,
    [slotId]
  );
  return rows[0] || null;
}

async function findExpiredPendingForUpdate(client) {
  const { rows } = await client.query(
    `select * from slot_offers
     where status = 'pending'
       and expires_at <= now()
     for update skip locked`
  );
  return rows;
}

module.exports = {
  create,
  listPendingByPatient,
  findForUpdate,
  acceptIfValid,
  updateStatus,
  overridePendingBySlot,
  findExpiredPendingForUpdate,
};
