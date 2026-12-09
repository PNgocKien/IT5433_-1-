const { pool } = require("../db/pool");

async function create(client, { patientId, doctorId, specializationId, preferredDate }) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `insert into waiting_list (patient_id, doctor_id, specialization_id, preferred_date)
     values ($1, $2, $3, $4)
     returning *`,
    [patientId, doctorId || null, specializationId, preferredDate]
  );
  return rows[0];
}

async function findById(id) {
  const { rows } = await pool.query(
    `select w.*, d.name as doctor_name, s.name as specialization_name, p.name as patient_name
     from waiting_list w
     left join doctors d on d.id = w.doctor_id
     join specializations s on s.id = w.specialization_id
     join patients p on p.id = w.patient_id
     where w.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function findDuplicateActive({ patientId, doctorId, specializationId, preferredDate }) {
  const { rows } = await pool.query(
    `select id from waiting_list
     where patient_id = $1
       and specialization_id = $2
       and preferred_date = $3
       and status in ('waiting', 'offered')
       and ($4::integer is null or doctor_id = $4 or doctor_id is null)`,
    [patientId, specializationId, preferredDate, doctorId || null]
  );
  return rows[0] || null;
}

async function hasAvailableSlot({ doctorId, specializationId, preferredDate }) {
  const { rows } = await pool.query(
    `select sl.id
     from slots sl
     join doctors d on d.id = sl.doctor_id
     where sl.date = $1
       and sl.status = 'available'
       and d.specialization_id = $2
       and ($3::integer is null or sl.doctor_id = $3)
     limit 1`,
    [preferredDate, specializationId, doctorId || null]
  );
  return rows.length > 0;
}

async function hasPatientConflictOnDate({ patientId, preferredDate }) {
  const { rows } = await pool.query(
    `select a.id
     from appointments a
     join slots sl on sl.id = a.slot_id
     where a.patient_id = $1
       and sl.date = $2
       and a.status in ('booked', 'confirmed')
     limit 1`,
    [patientId, preferredDate]
  );
  return rows.length > 0;
}

async function listByPatient(patientId) {
  const { rows } = await pool.query(
    `select w.*, d.name as doctor_name, s.name as specialization_name
     from waiting_list w
     left join doctors d on d.id = w.doctor_id
     join specializations s on s.id = w.specialization_id
     where w.patient_id = $1
     order by w.created_at desc`,
    [patientId]
  );
  return rows;
}

async function listForStaff({ date, specializationId, doctorId, status }) {
  const { rows } = await pool.query(
    `select w.*, d.name as doctor_name, s.name as specialization_name, p.name as patient_name, p.phone as patient_phone
     from waiting_list w
     left join doctors d on d.id = w.doctor_id
     join specializations s on s.id = w.specialization_id
     join patients p on p.id = w.patient_id
     where ($1::date is null or w.preferred_date = $1)
       and ($2::integer is null or w.specialization_id = $2)
       and ($3::integer is null or w.doctor_id = $3)
       and ($4::varchar is null or w.status = $4)
     order by
       case w.priority when 'High' then 1 when 'Medium' then 2 else 3 end,
       w.created_at asc`,
    [date || null, specializationId || null, doctorId || null, status || null]
  );
  return rows;
}

async function findBestCandidateForUpdate(client, { slotId, doctorId, specializationId, date, startTime, endTime }) {
  const { rows } = await client.query(
    `select w.*
     from waiting_list w
     where w.status = 'waiting'
       and w.preferred_date = $1
       and w.specialization_id = $2
       and (w.doctor_id = $3 or w.doctor_id is null)
       and not exists (
         select 1
         from slot_offers so
         where so.slot_id = $6
           and so.waiting_list_id = w.id
           and so.status in ('rejected', 'expired')
       )
       and not exists (
         select 1
         from appointments a
         join slots sl on sl.id = a.slot_id
         where a.patient_id = w.patient_id
           and a.status in ('booked', 'confirmed')
           and sl.date = $1
           and sl.start_time < $5
           and sl.end_time > $4
       )
     order by
       case w.priority when 'High' then 1 when 'Medium' then 2 else 3 end,
       w.created_at asc
     limit 1
     for update skip locked`,
    [date, specializationId, doctorId, startTime, endTime, slotId]
  );
  return rows[0] || null;
}

async function updateStatus(client, id, status) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `update waiting_list set status = $2 where id = $1 returning *`,
    [id, status]
  );
  return rows[0] || null;
}

async function updatePriority(client, id, priority) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `update waiting_list set priority = $2 where id = $1 returning *`,
    [id, priority]
  );
  return rows[0] || null;
}

async function incrementTimeoutAndSetStatus(client, id, maxTimeoutCount) {
  const runner = client || pool;
  const { rows } = await runner.query(
    `update waiting_list
     set timeout_count = timeout_count + 1,
         status = case when timeout_count + 1 >= $2 then 'inactive' else 'waiting' end
     where id = $1
     returning *`,
    [id, maxTimeoutCount]
  );
  return rows[0] || null;
}

module.exports = {
  create,
  findById,
  findDuplicateActive,
  hasAvailableSlot,
  hasPatientConflictOnDate,
  listByPatient,
  listForStaff,
  findBestCandidateForUpdate,
  updateStatus,
  updatePriority,
  incrementTimeoutAndSetStatus,
};
