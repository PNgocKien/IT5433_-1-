const express = require("express");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");
const waitingListService = require("../services/waitingListService");

const router = express.Router();

router.post("/waiting-list", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const item = await waitingListService.joinWaitingList({
      patientId: req.user.patientId,
      doctorId: req.body.doctorId,
      specializationId: req.body.specializationId,
      preferredDate: req.body.preferredDate,
    });
    res.status(201).json({ waitingList: item });
  } catch (error) {
    next(error);
  }
});

router.get("/waiting-list/my", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const items = await waitingListService.listMyWaitingList(req.user.patientId);
    res.json({ waitingList: items });
  } catch (error) {
    next(error);
  }
});

router.delete("/waiting-list/:id", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const item = await waitingListService.cancelMyWaitingList({
      id: req.params.id,
      patientId: req.user.patientId,
    });
    res.json({ waitingList: item });
  } catch (error) {
    next(error);
  }
});

router.get("/waiting-list", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    const items = await waitingListService.listWaitingListForStaff({
      date: req.query.date,
      specializationId: req.query.specializationId,
      doctorId: req.query.doctorId,
      status: req.query.status,
    });
    res.json({ waitingList: items });
  } catch (error) {
    next(error);
  }
});

router.patch("/waiting-list/:id/priority", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    const item = await waitingListService.updatePriority({
      id: req.params.id,
      priority: req.body.priority,
      staffUserId: req.user.id,
      reason: req.body.reason,
    });
    res.json({ waitingList: item });
  } catch (error) {
    next(error);
  }
});

router.post("/waiting-list/manual-override", demoAuth, requireRole("staff"), async (req, res, next) => {
  try {
    const appointment = await waitingListService.manualOverride({
      slotId: req.body.slotId,
      patientId: req.body.patientId,
      staffUserId: req.user.id,
      reason: req.body.reason,
    });
    res.status(201).json({ appointment });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
