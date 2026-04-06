const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/securityController");
const { verifyToken } = require("../middleware/authMiddleware");
const { checkRole } = require("../middleware/roleMiddleware");

// GET  /api/admin/security-logs              — all logs (with optional ?event_type= filter)
router.get(
  "/admin/security-logs",
  verifyToken,
  checkRole("admin"),
  ctrl.allLogs
);

// GET  /api/admin/security-logs/summary      — event stats + top IPs + 24h count
router.get(
  "/admin/security-logs/summary",
  verifyToken,
  checkRole("admin"),
  ctrl.summary
);

module.exports = router;
