import { state } from "../state.js";
import { api, el, escapeHtml, toast, today } from "../api.js";

export async function loadMyProposals() {
  if (!state.user || state.user.role !== "patient") return;
  const box = el("waitlistProposalBanner");
  if (!box) return;

  try {
    const res = await api("/api/proposals/my");
    const proposals = res.proposals || [];
    if (!proposals.length) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }

    const offer = proposals[0];
    const minsLeft = Math.max(0, Math.ceil((new Date(offer.expires_at) - Date.now()) / 60000));
    box.classList.remove("hidden");
    box.innerHTML = `
      <div class="proposal-card" style="padding:14px;border:2px solid #0d9488;border-radius:10px;background:#f0fdfa;margin-bottom:16px;">
        <strong>Có lịch khám trống phù hợp cho bạn!</strong>
        <p style="margin:6px 0;">Bác sĩ: <b>${escapeHtml(offer.doctor_name)}</b> (${escapeHtml(offer.specialization_name)}) · Phòng ${escapeHtml(offer.room)} · ${escapeHtml(offer.start_time)} - ${escapeHtml(offer.end_time)}</p>
        <p style="margin:4px 0;color:#b45309;">Thời hạn phản hồi còn lại: <b>${minsLeft} phút</b></p>
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button class="btn btn--primary btn--sm" id="btnAcceptProposal" data-id="${escapeHtml(offer.id)}">Đồng ý nhận lịch</button>
          <button class="btn btn--danger btn--sm" id="btnRejectProposal" data-id="${escapeHtml(offer.id)}">Từ chối</button>
        </div>
      </div>
    `;

    el("btnAcceptProposal")?.addEventListener("click", async () => {
      try {
        await api(`/api/proposals/${offer.id}/accept`, { method: "POST" });
        toast("Đã nhận lịch khám thành công!");
        await loadMyProposals();
        await loadMyWaitingList();
      } catch (err) {
        toast(err.message);
      }
    });

    el("btnRejectProposal")?.addEventListener("click", async () => {
      try {
        await api(`/api/proposals/${offer.id}/reject`, { method: "POST" });
        toast("Đã từ chối đề xuất, hệ thống sẽ chuyển cho người kế tiếp.");
        await loadMyProposals();
      } catch (err) {
        toast(err.message);
      }
    });
  } catch (err) {
    console.error(err);
  }
}

export async function loadMyWaitingList() {
  if (!state.user || state.user.role !== "patient") return;
  const list = el("myWaitingList");
  if (!list) return;

  try {
    const res = await api("/api/waiting-list/my");
    const items = res.waitingList || [];
    list.innerHTML = items.length
      ? items
          .map(
            (w) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #e5e7eb;">
            <div>
              <b>${escapeHtml(w.doctor_name || "Bất kỳ bác sĩ nào")}</b> · ${escapeHtml(w.specialization_name)}
              <div style="font-size:12px;color:#6b7280;">Ngày: ${escapeHtml(String(w.preferred_date).slice(0, 10))} · Ưu tiên: <b>${escapeHtml(w.priority)}</b> · Trạng thái: <b>${escapeHtml(w.status)}</b></div>
            </div>
            ${
              w.status === "waiting" || w.status === "offered"
                ? `<button class="btn btn--danger btn--sm" data-cancel-wl="${escapeHtml(w.id)}">Hủy chờ</button>`
                : ""
            }
          </div>
        `
          )
          .join("")
      : '<p style="color:#6b7280;font-size:14px;">Bạn chưa đăng ký danh sách chờ nào.</p>';

    list.querySelectorAll("[data-cancel-wl]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        try {
          await api(`/api/waiting-list/${btn.dataset.cancelWl}`, { method: "DELETE" });
          toast("Đã hủy yêu cầu chờ.");
          await loadMyWaitingList();
        } catch (err) {
          toast(err.message);
        }
      });
    });
  } catch (err) {
    console.error(err);
  }
}

export async function joinWaitingListPrompt(doctorId, specializationId) {
  const date = el("slotDate")?.value || today();
  try {
    await api("/api/waiting-list", {
      method: "POST",
      body: JSON.stringify({ doctorId, specializationId, preferredDate: date }),
    });
    toast("Đăng ký vào danh sách chờ thành công!");
    await loadMyWaitingList();
  } catch (err) {
    toast(err.message);
  }
}

export async function loadStaffWaitingList() {
  if (!state.user || state.user.role !== "staff") return;
  const list = el("staffWaitingList");
  if (!list) return;

  try {
    const res = await api("/api/waiting-list");
    const items = res.waitingList || [];
    list.innerHTML = items.length
      ? items
          .map(
            (w) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #e5e7eb;">
            <div>
              <b>${escapeHtml(w.patient_name)}</b> (${escapeHtml(w.patient_phone)}) · ${escapeHtml(w.doctor_name || "Bất kỳ BS")} (${escapeHtml(w.specialization_name)})
              <div style="font-size:12px;color:#6b7280;">Ngày: ${escapeHtml(String(w.preferred_date).slice(0, 10))} · Trạng thái: <b>${escapeHtml(w.status)}</b></div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              <select data-prio-select="${escapeHtml(w.id)}" style="padding:4px 6px;border-radius:6px;border:1px solid #d1d5db;">
                <option value="Normal" ${w.priority === "Normal" ? "selected" : ""}>Normal</option>
                <option value="Medium" ${w.priority === "Medium" ? "selected" : ""}>Medium</option>
                <option value="High" ${w.priority === "High" ? "selected" : ""}>High</option>
              </select>
              <button class="btn btn--quiet btn--sm" data-save-prio="${escapeHtml(w.id)}">Lưu ưu tiên</button>
            </div>
          </div>
        `
          )
          .join("")
      : '<p style="color:#6b7280;font-size:14px;">Danh sách chờ hiện đang trống.</p>';

    list.querySelectorAll("[data-save-prio]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.savePrio;
        const select = list.querySelector(`[data-prio-select="${id}"]`);
        try {
          await api(`/api/waiting-list/${id}/priority`, {
            method: "PATCH",
            body: JSON.stringify({ priority: select.value }),
          });
          toast("Đã cập nhật mức ưu tiên y tế!");
          await loadStaffWaitingList();
        } catch (err) {
          toast(err.message);
        }
      });
    });
  } catch (err) {
    console.error(err);
  }
}
