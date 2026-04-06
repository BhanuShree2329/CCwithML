const express = require("express");
const router = express.Router();
const ctrl = require("../controllers/wellBeingController");
const { verifyToken } = require("../middleware/authMiddleware");
const { checkRole } = require("../middleware/roleMiddleware");

// ── User routes (elder, caretaker, orphan) ───────────────────────────────────

// POST  /api/well-being          — submit own well-being record
router.post(
  "/well-being",
  verifyToken,
  checkRole("elder", "caretaker", "orphan"),
  ctrl.submitSelf
);

// GET   /api/well-being/my       — view own well-being history
router.get(
  "/well-being/my",
  verifyToken,
  checkRole("elder", "caretaker", "orphan"),
  ctrl.myHistory
);

// ── Admin routes ─────────────────────────────────────────────────────────────

// GET   /api/admin/well-being           — all logs
router.get(
  "/admin/well-being",
  verifyToken,
  checkRole("admin"),
  ctrl.allLogs
);

// GET   /api/admin/well-being/summary   — aggregated stats
router.get(
  "/admin/well-being/summary",
  verifyToken,
  checkRole("admin"),
  ctrl.summary
);

// POST  /api/admin/well-being           — admin records for any user
router.post(
  "/admin/well-being",
  verifyToken,
  checkRole("admin"),
  ctrl.adminSubmit
);

// GET   /api/admin/well-being/users     — approved users eligible for well-being
router.get(
  "/admin/well-being/users",
  verifyToken,
  checkRole("admin"),
  async (req, res) => {
    const db = require("../config/db");
    const query = (sql, p) =>
      new Promise((resolve, reject) =>
        db.query(sql, p, (err, r) => (err ? reject(err) : resolve(r)))
      );
    try {
      const users = await query(
        `SELECT id, name, email, role FROM users
         WHERE role IN ('elder','caretaker','orphan') AND status = 'approved'
         ORDER BY name`
      );
      res.json(users);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch users", error: err.message });
    }
  }
);

module.exports = router;
