const db = require("../config/db");

const query = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)))
  );

// ── Caretaker or Elder logs their own well-being ─────────────────────────────
exports.submitSelf = async (req, res) => {
  try {
    const { healthStatus, notes } = req.body;
    const userId = req.user.id;

    const validStatuses = ["good", "fair", "poor", "critical"];
    if (!healthStatus || !validStatuses.includes(healthStatus)) {
      return res.status(400).json({
        message: `healthStatus is required and must be one of: ${validStatuses.join(", ")}`,
      });
    }

    await query(
      "INSERT INTO well_being_logs (user_id, health_status, notes) VALUES (?, ?, ?)",
      [userId, healthStatus, notes || null]
    );

    // Audit trail
    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [userId, "WELLBEING_SELF_REPORT", `Self-reported well-being: ${healthStatus}`]
    );

    return res.status(201).json({ message: "Well-being record submitted successfully." });
  } catch (err) {
    console.error("submitSelf well-being error:", err);
    return res.status(500).json({ message: "Failed to submit well-being record", error: err.message });
  }
};

// ── User views their own well-being history ──────────────────────────────────
exports.myHistory = async (req, res) => {
  try {
    const userId = req.user.id;

    const records = await query(
      `SELECT id, health_status, notes, recorded_at
       FROM well_being_logs
       WHERE user_id = ?
       ORDER BY recorded_at DESC
       LIMIT 100`,
      [userId]
    );

    return res.json(records);
  } catch (err) {
    console.error("myHistory well-being error:", err);
    return res.status(500).json({ message: "Failed to fetch well-being history", error: err.message });
  }
};

// ── Admin: get all well-being logs ───────────────────────────────────────────
exports.allLogs = async (req, res) => {
  try {
    const logs = await query(
      `SELECT wb.id, wb.health_status, wb.notes, wb.recorded_at,
              u.id AS user_id, u.name AS user_name, u.email AS user_email, u.role AS user_role
       FROM well_being_logs wb
       JOIN users u ON u.id = wb.user_id
       ORDER BY wb.recorded_at DESC
       LIMIT 500`
    );
    return res.json(logs);
  } catch (err) {
    console.error("allLogs well-being error:", err);
    return res.status(500).json({ message: "Failed to fetch well-being logs", error: err.message });
  }
};

// ── Admin: add a well-being entry for any user ───────────────────────────────
exports.adminSubmit = async (req, res) => {
  try {
    const { userId, healthStatus, notes } = req.body;

    if (!userId || !healthStatus) {
      return res.status(400).json({ message: "userId and healthStatus are required" });
    }

    const validStatuses = ["good", "fair", "poor", "critical"];
    if (!validStatuses.includes(healthStatus)) {
      return res.status(400).json({
        message: `healthStatus must be one of: ${validStatuses.join(", ")}`,
      });
    }

    // Verify target user exists
    const users = await query("SELECT id, role FROM users WHERE id = ?", [userId]);
    if (users.length === 0) {
      return res.status(404).json({ message: "Target user not found" });
    }

    await query(
      "INSERT INTO well_being_logs (user_id, health_status, notes) VALUES (?, ?, ?)",
      [userId, healthStatus, notes || null]
    );

    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [req.user.id, "WELLBEING_ADMIN_RECORDED", `Admin recorded well-being for user ${userId}: ${healthStatus}`]
    );

    return res.status(201).json({ message: "Well-being record added by admin." });
  } catch (err) {
    console.error("adminSubmit well-being error:", err);
    return res.status(500).json({ message: "Failed to add well-being record", error: err.message });
  }
};

// ── Admin: get well-being summary stats ─────────────────────────────────────
exports.summary = async (req, res) => {
  try {
    const stats = await query(
      `SELECT health_status, COUNT(*) AS count
       FROM well_being_logs
       GROUP BY health_status`
    );

    const recent = await query(
      `SELECT wb.health_status, wb.recorded_at,
              u.name AS user_name, u.role AS user_role
       FROM well_being_logs wb
       JOIN users u ON u.id = wb.user_id
       ORDER BY wb.recorded_at DESC
       LIMIT 10`
    );

    return res.json({ stats, recent });
  } catch (err) {
    console.error("summary well-being error:", err);
    return res.status(500).json({ message: "Failed to fetch well-being summary", error: err.message });
  }
};
