const test = require("node:test");
const assert = require("node:assert/strict");
const { app, migrateAndSeed, pool } = require("../server");
const waitingListService = require("../src/services/waitingListService");

let server;
let baseUrl;

function headers(userId) {
  return {
    "Content-Type": "application/json",
    "X-Demo-User-Id": String(userId),
  };
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  return { response, body };
}

test.before(async () => {
  await migrateAndSeed({ reset: true });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(async () => {
  await migrateAndSeed({ reset: true });
});

test.after(async () => {
  await pool.end();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("WL-01: patient cannot join waiting list when available slots still exist", async () => {
  const { rows: slots } = await pool.query(
    `select sl.id, sl.doctor_id, to_char(sl.date, 'YYYY-MM-DD') as date, d.specialization_id
     from slots sl join doctors d on d.id = sl.doctor_id
     where sl.status = 'available' limit 1`
  );
  const slot = slots[0];
  const { response, body } = await request("/api/waiting-list", {
    method: "POST",
    headers: headers(1),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.date,
    }),
  });
  assert.equal(response.status, 400);
  assert.match(body.error, /còn slot trống/);
});

test("WL-02: patient joins waiting list when all slots booked, and can view & cancel own entry", async () => {
  const { rows: slots } = await pool.query(
    `select sl.id, sl.doctor_id, to_char(current_date + 5, 'YYYY-MM-DD') as date, d.specialization_id
     from slots sl join doctors d on d.id = sl.doctor_id
     limit 1`
  );
  const slot = slots[0];
  await pool.query(`update slots set date = $2, status = 'booked' where id = $1`, [
    slot.id,
    slot.date,
  ]);

  const join = await request("/api/waiting-list", {
    method: "POST",
    headers: headers(3),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.date,
    }),
  });
  assert.equal(join.response.status, 201);
  assert.equal(join.body.waitingList.status, "waiting");
  assert.equal(join.body.waitingList.priority, "Normal");

  const my = await request("/api/waiting-list/my", { headers: headers(3) });
  assert.equal(my.response.status, 200);
  assert.equal(my.body.waitingList.length, 1);

  // Another patient cannot cancel someone else's waiting list entry (IDOR check)
  const forbidden = await request(`/api/waiting-list/${join.body.waitingList.id}`, {
    method: "DELETE",
    headers: headers(4),
  });
  assert.equal(forbidden.response.status, 403);

  const cancelled = await request(`/api/waiting-list/${join.body.waitingList.id}`, {
    method: "DELETE",
    headers: headers(3),
  });
  assert.equal(cancelled.response.status, 200);
  assert.equal(cancelled.body.waitingList.status, "cancelled");
});

test("WL-03: auto-matching selects High priority over Normal FIFO when appointment is cancelled", async () => {
  const { rows: docs } = await pool.query(`select id as doctor_id, specialization_id from doctors limit 1`);
  const doc = docs[0];
  const { rows: inserted } = await pool.query(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, current_date + 10, '09:00', '09:30', 'available')
     returning id, doctor_id, to_char(date, 'YYYY-MM-DD') as future_date`,
    [doc.doctor_id]
  );
  const slot = { ...inserted[0], specialization_id: doc.specialization_id };

  // Patient 1 books the slot
  const book = await request("/api/appointments", {
    method: "POST",
    headers: headers(1),
    body: JSON.stringify({ slotId: slot.id, type: "in_person" }),
  });
  assert.equal(book.response.status, 201);

  // Patient 3 (Normal) and Patient 4 (will be promoted to High by Staff) join waiting list
  const wl3 = await request("/api/waiting-list", {
    method: "POST",
    headers: headers(3),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.future_date,
    }),
  });
  const wl4 = await request("/api/waiting-list", {
    method: "POST",
    headers: headers(5),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.future_date,
    }),
  });
  assert.equal(wl4.response.status, 201);

  const prio = await request(`/api/waiting-list/${wl4.body.waitingList.id}/priority`, {
    method: "PATCH",
    headers: headers(2), // staff
    body: JSON.stringify({ priority: "High", reason: "Khẩn cấp y tế" }),
  });
  assert.equal(prio.response.status, 200);
  assert.equal(prio.body.waitingList.priority, "High");

  // Patient 1 cancels appointment -> triggers auto-match for Patient 5 (High)
  const cancel = await request(`/api/appointments/${book.body.data.id}/cancel`, {
    method: "POST",
    headers: headers(1),
  });
  assert.equal(cancel.response.status, 200);

  const proposalsP4 = await request("/api/proposals/my", { headers: headers(5) });
  assert.equal(proposalsP4.response.status, 200);
  assert.equal(proposalsP4.body.proposals.length, 1);
  const proposalId = proposalsP4.body.proposals[0].id;

  // Patient 5 rejects -> automatically cascades to Patient 3
  const reject = await request(`/api/proposals/${proposalId}/reject`, {
    method: "POST",
    headers: headers(5),
  });
  assert.equal(reject.response.status, 200);

  const proposalsP3 = await request("/api/proposals/my", { headers: headers(3) });
  assert.equal(proposalsP3.body.proposals.length, 1);

  // Patient 3 accepts -> slot becomes booked & appointment created
  const accept = await request(`/api/proposals/${proposalsP3.body.proposals[0].id}/accept`, {
    method: "POST",
    headers: headers(3),
  });
  assert.equal(accept.response.status, 200);
  assert.equal(accept.body.appointment.status, "booked");
  assert.ok(accept.body.appointment.id);
});

test("WL-04: expired proposal cannot be accepted and timeoutWorker moves it to next candidate", async () => {
  const { rows: docs } = await pool.query(`select id as doctor_id, specialization_id from doctors limit 1`);
  const doc = docs[0];
  const { rows: inserted } = await pool.query(
    `insert into slots (doctor_id, date, start_time, end_time, status)
     values ($1, current_date + 11, '10:00', '10:30', 'booked')
     returning id, doctor_id, to_char(date, 'YYYY-MM-DD') as future_date`,
    [doc.doctor_id]
  );
  const slot = { ...inserted[0], specialization_id: doc.specialization_id };

  const wl3 = await request("/api/waiting-list", {
    method: "POST",
    headers: headers(3),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.future_date,
    }),
  });
  await request("/api/waiting-list", {
    method: "POST",
    headers: headers(5),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.future_date,
    }),
  });

  await pool.query(`update slots set status = 'available' where id = $1`, [slot.id]);
  const offer = await waitingListService.processAvailableSlot(slot.id);
  assert.ok(offer && offer.id);

  // Force expire the offer
  await pool.query(`update slot_offers set expires_at = now() - interval '1 minute' where id = $1`, [
    offer.id,
  ]);

  // Late accept must fail
  const lateAccept = await request(`/api/proposals/${offer.id}/accept`, {
    method: "POST",
    headers: headers(3),
  });
  assert.equal(lateAccept.response.status, 409);

  // Timeout worker processes expired offer and forwards to Patient 5
  const processed = await waitingListService.processExpiredOffers();
  assert.equal(processed, 1);

  const proposalsP4 = await request("/api/proposals/my", { headers: headers(5) });
  assert.equal(proposalsP4.body.proposals.length, 1);
});

test("WL-05: staff manual override assigns slot immediately and overrides pending offer", async () => {
  const { rows: slots } = await pool.query(
    `select sl.id, sl.doctor_id, to_char(current_date + 4, 'YYYY-MM-DD') as future_date, d.specialization_id
     from slots sl join doctors d on d.id = sl.doctor_id limit 1`
  );
  const slot = slots[0];
  await pool.query(`update slots set date = $2, status = 'booked' where id = $1`, [
    slot.id,
    slot.future_date,
  ]);

  await request("/api/waiting-list", {
    method: "POST",
    headers: headers(3),
    body: JSON.stringify({
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      preferredDate: slot.future_date,
    }),
  });

  await pool.query(`update slots set status = 'available' where id = $1`, [slot.id]);
  const offer = await waitingListService.processAvailableSlot(slot.id);
  assert.ok(offer && offer.id);

  const override = await request("/api/waiting-list/manual-override", {
    method: "POST",
    headers: headers(2),
    body: JSON.stringify({
      slotId: slot.id,
      patientId: 5,
      reason: "Ca cấp cứu ưu tiên",
    }),
  });
  assert.equal(override.response.status, 201);
  assert.ok(override.body.appointment.id);
  assert.equal(override.body.appointment.status, "booked");
});
