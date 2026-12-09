const express = require("express");
const { demoAuth } = require("../middleware/demoAuth");
const { requireRole } = require("../middleware/requireRole");
const waitingListService = require("../services/waitingListService");

const router = express.Router();

router.get("/proposals/my", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const proposals = await waitingListService.listMyProposals(req.user.patientId);
    res.json({ proposals });
  } catch (error) {
    next(error);
  }
});

router.post("/proposals/:id/accept", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const appointment = await waitingListService.acceptProposal({
      proposalId: req.params.id,
      patientId: req.user.patientId,
    });
    res.json({ appointment });
  } catch (error) {
    next(error);
  }
});

router.post("/proposals/:id/reject", demoAuth, requireRole("patient"), async (req, res, next) => {
  try {
    const result = await waitingListService.rejectProposal({
      proposalId: req.params.id,
      patientId: req.user.patientId,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
