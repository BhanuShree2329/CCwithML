const db = require("../config/db");

const query = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)))
  );

// ── Admin: get all security logs ─────────────────────────────────────────────
exports.allLogs = async (req, res) => {
  try {
    const { event_type, limit = 200 } = req.query;

    let sql = `SELECT id, email, ip_address, event_type, details, created_at
               FROM security_logs`;
    const params = [];

    if (event_type) {
      sql += " WHERE event_type = ?";
      params.push(event_type);
    }

    sql += " ORDER BY created_at DESC LIMIT ?";
    params.push(Number(limit));

    const logs = await query(sql, params);
    return res.json(logs);
  } catch (err) {
    console.error("allLogs security error:", err);
    return res.status(500).json({ message: "Failed to fetch security logs", error: err.message });
  }
};

// ── Admin: security summary stats ────────────────────────────────────────────
exports.summary = async (req, res) => {
  try {
    const stats = await query(
      `SELECT event_type, COUNT(*) AS count
       FROM security_logs
       GROUP BY event_type`
    );

    // Top 10 suspicious IPs
    const topIPs = await query(
      `SELECT ip_address, COUNT(*) AS attempts
       FROM security_logs
       WHERE event_type IN ('failed_login', 'suspicious_activity')
         AND ip_address IS NOT NULL
       GROUP BY ip_address
       ORDER BY attempts DESC
       LIMIT 10`
    );

    // Last 24h events
    const recent24h = await query(
      `SELECT COUNT(*) AS count FROM security_logs
       WHERE created_at >= NOW() - INTERVAL 24 HOUR`
    );

    return res.json({ stats, topIPs, recent24h: recent24h[0]?.count || 0 });
  } catch (err) {
    console.error("summary security error:", err);
    return res.status(500).json({ message: "Failed to fetch security summary", error: err.message });
  }
};

// ── Internal helper — used by authController ─────────────────────────────────
// (not an HTTP route; import directly where needed)
exports.log = async (email, ipAddress, eventType, details) => {
  try {
    await query(
      "INSERT INTO security_logs (email, ip_address, event_type, details) VALUES (?, ?, ?, ?)",
      [email || null, ipAddress || null, eventType, details || null]
    );
  } catch (err) {
    console.error("security_logs insert error:", err.message);
  }
};
