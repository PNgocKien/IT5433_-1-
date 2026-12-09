const { getClient, pool } = require("../db/pool");
const waitingListRepository = require("../repositories/waitingListRepository");
const slotOfferRepository = require("../repositories/slotOfferRepository");
const slotRepository = require("../repositories/slotRepository");
const appointmentRepository = require("../repositories/appointmentRepository");
const auditLogRepository = require("../repositories/auditLogRepository");
const { toInt, required } = require("../utils/validate");
const { httpError } = require("../errors");

function getCutoffMinutes() {
  return Number(process.env.WAITLIST_CUTOFF_MINUTES ?? 30);
}

function getOfferTimeoutMinutes() {
  return Number(process.env.OFFER_TIMEOUT_MINUTES ?? 15);
}

function getMaxTimeoutCount() {
  return Number(process.env.MAX_TIMEOUT_COUNT ?? 2);
}

async function joinWaitingList({ patientId, doctorId, specializationId, preferredDate }) {
  const specId = toInt(required(specializationId, "specializationId"));
  const docId = doctorId ? toInt(doctorId) : null;
  const date = required(preferredDate, "preferredDate");

  const available = await waitingListRepository.hasAvailableSlot({
    doctorId: docId,
    specializationId: specId,
    preferredDate: date,
  });
  if (available) {
    throw httpError(400, "Khung giờ khám vẫn còn slot trống khả dụng, vui lòng đặt lịch trực tiếp");
  }

  const hasConflict = await waitingListRepository.hasPatientConflictOnDate({
    patientId,
    preferredDate: date,
  });
  if (hasConflict) {
    throw httpError(409, "Bạn đã có lịch khám khác trong ngày này, không thể đăng ký trùng lịch");
  }

  const duplicate = await waitingListRepository.findDuplicateActive({
    patientId,
    doctorId: docId,
    specializationId: specId,
    preferredDate: date,
  });
  if (duplicate) {
    throw httpError(409, "Bạn đã có tên trong danh sách chờ cho lựa chọn này");
  }

  const created = await waitingListRepository.create(null, {
    patientId,
    doctorId: docId,
    specializationId: specId,
    preferredDate: date,
  });
  return waitingListRepository.findById(created.id);
}

async function listMyWaitingList(patientId) {
  return waitingListRepository.listByPatient(patientId);
}

async function cancelMyWaitingList({ id, patientId }) {
  const entryId = toInt(id);
  const existing = await waitingListRepository.findById(entryId);
  if (!existing) throw httpError(404, "Không tìm thấy yêu cầu chờ");
  if (existing.patient_id !== patientId) throw httpError(403, "Không đủ quyền");
  if (!["waiting", "offered"].includes(existing.status)) {
    throw httpError(409, "Không thể hủy yêu cầu chờ ở trạng thái hiện tại");
  }
  return waitingListRepository.updateStatus(null, entryId, "cancelled");
}

async function listWaitingListForStaff(filters) {
  return waitingListRepository.listForStaff(filters);
}

async function updatePriority({ id, priority, staffUserId, reason }) {
  const entryId = toInt(id);
  if (!["High", "Medium", "Normal"].includes(priority)) {
    throw httpError(400, "Mức độ ưu tiên không hợp lệ");
  }

  const client = await getClient();
  try {
    await client.query("begin");
    const existing = await waitingListRepository.findById(entryId);
    if (!existing) throw httpError(404, "Không tìm thấy yêu cầu chờ");

    const updated = await waitingListRepository.updatePriority(client, entryId, priority);
    await auditLogRepository.create(client, {
      waitingListId: entryId,
      action: "PRIORITY_CHANGED",
      performedByUserId: staffUserId,
      oldValue: existing.priority,
      newValue: priority,
      reason: reason || "Nhân viên thẩm định ưu tiên y tế",
    });
    await client.query("commit");
    return updated;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function processAvailableSlot(slotId) {
  const client = await getClient();
  try {
    await client.query("begin");
    const { rows: slotRows } = await client.query(
      `select sl.*, to_char(sl.date, 'YYYY-MM-DD') as date_str, d.specialization_id,
              extract(epoch from ((sl.date::timestamp + sl.start_time) - now())) / 60.0 as minutes_until_start
       from slots sl
       join doctors d on d.id = sl.doctor_id
       where sl.id = $1
       for update of sl`,
      [slotId]
    );
    const slot = slotRows[0];
    if (!slot || slot.status !== "available") {
      await client.query("rollback");
      return null;
    }

    if (Number(slot.minutes_until_start) < getCutoffMinutes()) {
      await client.query("commit");
      return { skipped: true, reason: "CUTOFF_TIME" };
    }

    const candidate = await waitingListRepository.findBestCandidateForUpdate(client, {
      slotId: slot.id,
      doctorId: slot.doctor_id,
      specializationId: slot.specialization_id,
      date: slot.date_str,
      startTime: slot.start_time,
      endTime: slot.end_time,
    });

    if (!candidate) {
      await client.query("commit");
      return { skipped: true, reason: "NO_CANDIDATE" };
    }

    await slotRepository.updateStatus(client, slot.id, "reserved");
    await waitingListRepository.updateStatus(client, candidate.id, "offered");
    const offer = await slotOfferRepository.create(client, {
      slotId: slot.id,
      waitingListId: candidate.id,
      patientId: candidate.patient_id,
      timeoutMinutes: getOfferTimeoutMinutes(),
    });

    await client.query("commit");
    return offer;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function listMyProposals(patientId) {
  return slotOfferRepository.listPendingByPatient(patientId);
}

async function acceptProposal({ proposalId, patientId }) {
  const id = toInt(proposalId);
  const client = await getClient();
  let appointmentId;
  try {
    await client.query("begin");
    const offer = await slotOfferRepository.findForUpdate(client, id);
    if (!offer) throw httpError(404, "Không tìm thấy đề xuất lịch khám");
    if (offer.patient_id !== patientId) throw httpError(403, "Không đủ quyền");
    if (offer.status !== "pending") {
      throw httpError(409, "Đề xuất này không còn hiệu lực");
    }

    const accepted = await slotOfferRepository.acceptIfValid(client, id);
    if (!accepted) {
      throw httpError(409, "Đề xuất khám đã hết thời hạn phản hồi");
    }

    const slot = await slotRepository.findForUpdate(client, offer.slot_id);
    if (!slot || slot.status !== "reserved") {
      throw httpError(409, "Khung giờ này vừa được điều phối cho trường hợp khác");
    }

    await slotRepository.updateStatus(client, slot.id, "booked");
    await waitingListRepository.updateStatus(client, offer.waiting_list_id, "fulfilled");
    const appointment = await appointmentRepository.create(client, {
      patientId,
      slotId: slot.id,
      type: "in_person",
    });
    appointmentId = appointment.id;
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  return appointmentRepository.findDetailedById(appointmentId);
}

async function rejectProposal({ proposalId, patientId }) {
  const id = toInt(proposalId);
  const client = await getClient();
  let slotId;
  try {
    await client.query("begin");
    const offer = await slotOfferRepository.findForUpdate(client, id);
    if (!offer) throw httpError(404, "Không tìm thấy đề xuất lịch khám");
    if (offer.patient_id !== patientId) throw httpError(403, "Không đủ quyền");
    if (offer.status !== "pending") {
      throw httpError(409, "Đề xuất này không còn hiệu lực");
    }

    await slotOfferRepository.updateStatus(client, id, "rejected");
    await waitingListRepository.updateStatus(client, offer.waiting_list_id, "waiting");
    await slotRepository.updateStatus(client, offer.slot_id, "available");
    slotId = offer.slot_id;
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  await processAvailableSlot(slotId);
  return { rejected: true };
}

async function manualOverride({ slotId, patientId, staffUserId, reason }) {
  const normalizedSlotId = toInt(required(slotId, "slotId"));
  const normalizedPatientId = toInt(required(patientId, "patientId"));
  const client = await getClient();
  let appointmentId;
  try {
    await client.query("begin");
    const slot = await slotRepository.findForUpdate(client, normalizedSlotId);
    if (!slot) throw httpError(404, "Không tìm thấy khung giờ");
    if (slot.status === "booked") {
      throw httpError(409, "Khung giờ đã có người đặt chính thức");
    }

    const overridden = await slotOfferRepository.overridePendingBySlot(client, normalizedSlotId);
    if (overridden) {
      await waitingListRepository.updateStatus(client, overridden.waiting_list_id, "waiting");
    }

    await slotRepository.updateStatus(client, normalizedSlotId, "booked");
    const appointment = await appointmentRepository.create(client, {
      patientId: normalizedPatientId,
      slotId: normalizedSlotId,
      type: "in_person",
    });
    appointmentId = appointment.id;

    await auditLogRepository.create(client, {
      waitingListId: overridden ? overridden.waiting_list_id : null,
      action: "MANUAL_OVERRIDE",
      performedByUserId: staffUserId,
      oldValue: overridden ? `patient:${overridden.patient_id}` : slot.status,
      newValue: `patient:${normalizedPatientId}`,
      reason: reason || "Điều phối khẩn cấp bởi nhân viên y tế",
    });

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  return appointmentRepository.findDetailedById(appointmentId);
}

async function processExpiredOffers() {
  const client = await getClient();
  const freedSlotIds = [];
  try {
    await client.query("begin");
    const expiredOffers = await slotOfferRepository.findExpiredPendingForUpdate(client);
    const maxTimeouts = getMaxTimeoutCount();

    for (const offer of expiredOffers) {
      await slotOfferRepository.updateStatus(client, offer.id, "expired");
      await waitingListRepository.incrementTimeoutAndSetStatus(
        client,
        offer.waiting_list_id,
        maxTimeouts
      );
      await slotRepository.updateStatus(client, offer.slot_id, "available");
      freedSlotIds.push(offer.slot_id);
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  for (const sId of freedSlotIds) {
    await processAvailableSlot(sId);
  }
  return freedSlotIds.length;
}

module.exports = {
  joinWaitingList,
  listMyWaitingList,
  cancelMyWaitingList,
  listWaitingListForStaff,
  updatePriority,
  processAvailableSlot,
  listMyProposals,
  acceptProposal,
  rejectProposal,
  manualOverride,
  processExpiredOffers,
};
