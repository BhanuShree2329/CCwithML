const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/consentController");
const { verifyToken } = require("../middleware/authMiddleware");
const { checkRole } = require("../middleware/roleMiddleware");

// ── User routes ───────────────────────────────────────────────────────────────

// POST  /api/consents       — submit/record consent decision
router.post("/consents", verifyToken, ctrl.submit);

// GET   /api/consents/my    — view own consent history
router.get("/consents/my", verifyToken, ctrl.myConsents);

// ── Admin routes ─────────────────────────────────────────────────────────────

// GET   /api/admin/consents        — all consents across users
router.get(
  "/admin/consents",
  verifyToken,
  checkRole("admin"),
  ctrl.allConsents
);

// GET   /api/admin/consents/stats  — accepted vs declined breakdown
router.get(
  "/admin/consents/stats",
  verifyToken,
  checkRole("admin"),
  ctrl.stats
);

module.exports = router;
