const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/authMiddleware");
const { checkRole } = require("../middleware/roleMiddleware");
const db = require("../config/db");

const query = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)))
  );

const adminOnly = [verifyToken, checkRole("admin")];

// ── AUDIT LOGS ───────────────────────────────────────────────────────────────
router.get("/admin/audit-logs", ...adminOnly, async (req, res) => {
  try {
    const logs = await query(
      `SELECT al.id, al.action, al.description, al.created_at,
              u.name AS user_name, u.email AS user_email, u.role AS user_role
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC
       LIMIT 500`
    );
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch audit logs", error: err.message });
  }
});

// ── USER MANAGEMENT (with audit trail) ───────────────────────────────────────
router.put("/admin/users/:id/approve", ...adminOnly, async (req, res) => {
  try {
    await query("UPDATE users SET status = 'approved' WHERE id = ?", [req.params.id]);
    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [req.user.id, "APPROVE_USER", `Admin approved user ID ${req.params.id}`]
    );
    res.json({ message: "User approved." });
  } catch (err) {
    res.status(500).json({ message: "Failed to approve user", error: err.message });
  }
});

router.put("/admin/users/:id/reject", ...adminOnly, async (req, res) => {
  try {
    await query("UPDATE users SET status = 'rejected' WHERE id = ?", [req.params.id]);
    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [req.user.id, "REJECT_USER", `Admin rejected user ID ${req.params.id}`]
    );
    res.json({ message: "User rejected." });
  } catch (err) {
    res.status(500).json({ message: "Failed to reject user", error: err.message });
  }
});

// ── CARE REQUEST PRIORITY UPDATE ─────────────────────────────────────────────
router.put("/admin/care-requests/:id/priority", ...adminOnly, async (req, res) => {
  try {
    const { priority } = req.body;
    const validPriorities = ["LOW", "MEDIUM", "HIGH", "SEVERE"];
    if (!priority || !validPriorities.includes(priority)) {
      return res.status(400).json({ message: `priority must be one of: ${validPriorities.join(", ")}` });
    }
    await query("UPDATE care_requests SET priority = ? WHERE id = ?", [priority, req.params.id]);
    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [req.user.id, "UPDATE_PRIORITY", `Care request ${req.params.id} priority set to ${priority}`]
    );
    res.json({ message: "Priority updated." });
  } catch (err) {
    res.status(500).json({ message: "Failed to update priority", error: err.message });
  }
});

// ── ORPHAN REQUEST PRIORITY UPDATE ───────────────────────────────────────────
router.put("/admin/orphan-requests/:id/priority", ...adminOnly, async (req, res) => {
  try {
    const { priority } = req.body;
    const validPriorities = ["LOW", "MEDIUM", "HIGH", "SEVERE"];
    if (!priority || !validPriorities.includes(priority)) {
      return res.status(400).json({ message: `priority must be one of: ${validPriorities.join(", ")}` });
    }
    await query("UPDATE orphan_requests SET priority = ? WHERE id = ?", [priority, req.params.id]);
    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [req.user.id, "UPDATE_PRIORITY", `Orphan request ${req.params.id} priority set to ${priority}`]
    );
    res.json({ message: "Priority updated." });
  } catch (err) {
    res.status(500).json({ message: "Failed to update priority", error: err.message });
  }
});

// ── NGO MANAGEMENT ────────────────────────────────────────────────────────────
router.get("/admin/ngos", ...adminOnly, async (req, res) => {
  try {
    const ngos = await query(
      `SELECT u.id, u.name, u.email, u.status, u.created_at,
              n.organization, n.registration_no, n.focus_area, n.website, n.phone, n.capacity, n.verified
       FROM users u
       LEFT JOIN ngo_profiles n ON n.user_id = u.id
       WHERE u.role = 'ngo'
       ORDER BY u.created_at DESC`
    );
    res.json(ngos);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch NGOs", error: err.message });
  }
});

// ── DASHBOARD STATS ──────────────────────────────────────────────────────────
router.get("/admin/stats", ...adminOnly, async (req, res) => {
  try {
    const [users]         = await query("SELECT COUNT(*) AS count FROM users");
    const [pendingUsers]  = await query("SELECT COUNT(*) AS count FROM users WHERE status = 'pending'");
    const [careRequests]  = await query("SELECT COUNT(*) AS count FROM care_requests");
    const [orphanReqs]    = await query("SELECT COUNT(*) AS count FROM orphan_requests");
    const [pendingCare]   = await query("SELECT COUNT(*) AS count FROM care_requests WHERE status = 'pending'");
    const [pendingOrphan] = await query("SELECT COUNT(*) AS count FROM orphan_requests WHERE status = 'pending'");
    const [auditCount]    = await query("SELECT COUNT(*) AS count FROM audit_logs");
    const [securityCount] = await query(
      "SELECT COUNT(*) AS count FROM security_logs WHERE created_at >= NOW() - INTERVAL 24 HOUR"
    );
    const [wbCritical]    = await query(
      "SELECT COUNT(*) AS count FROM well_being_logs WHERE health_status = 'critical'"
    );

    res.json({
      totalUsers:          users.count,
      pendingUsers:        pendingUsers.count,
      totalCareRequests:   careRequests.count,
      pendingCareRequests: pendingCare.count,
      totalOrphanRequests: orphanReqs.count,
      pendingOrphanRequests: pendingOrphan.count,
      totalAuditLogs:      auditCount.count,
      securityEvents24h:   securityCount.count,
      criticalWellBeing:   wbCritical.count,
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch stats", error: err.message });
  }
});

module.exports = router;
