const db = require("../config/db");

const query = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)))
  );

// ── User submits consent ─────────────────────────────────────────────────────
exports.submit = async (req, res) => {
  try {
    const { consentText, accepted } = req.body;
    const userId = req.user.id;

    if (!consentText) {
      return res.status(400).json({ message: "consentText is required" });
    }

    if (typeof accepted === "undefined") {
      return res.status(400).json({ message: "accepted (true/false) is required" });
    }

    await query(
      "INSERT INTO consents (user_id, consent_text, accepted) VALUES (?, ?, ?)",
      [userId, consentText, accepted ? 1 : 0]
    );

    await query(
      "INSERT INTO audit_logs (user_id, action, description) VALUES (?, ?, ?)",
      [
        userId,
        "CONSENT_SUBMITTED",
        `User ${accepted ? "accepted" : "declined"} consent: "${consentText.substring(0, 100)}"`,
      ]
    );

    return res.status(201).json({
      message: `Consent ${accepted ? "accepted" : "declined"} and recorded.`,
    });
  } catch (err) {
    console.error("submit consent error:", err);
    return res.status(500).json({ message: "Failed to record consent", error: err.message });
  }
};

// ── User views their own consent history ─────────────────────────────────────
exports.myConsents = async (req, res) => {
  try {
    const userId = req.user.id;

    const records = await query(
      `SELECT id, consent_text, accepted, accepted_at
       FROM consents
       WHERE user_id = ?
       ORDER BY accepted_at DESC`,
      [userId]
    );

    return res.json(records);
  } catch (err) {
    console.error("myConsents error:", err);
    return res.status(500).json({ message: "Failed to fetch consents", error: err.message });
  }
};

// ── Admin: view all consents ──────────────────────────────────────────────────
exports.allConsents = async (req, res) => {
  try {
    const consents = await query(
      `SELECT c.id, c.consent_text, c.accepted, c.accepted_at,
              u.id AS user_id, u.name AS user_name, u.email AS user_email, u.role AS user_role
       FROM consents c
       JOIN users u ON u.id = c.user_id
       ORDER BY c.accepted_at DESC`
    );

    return res.json(consents);
  } catch (err) {
    console.error("allConsents error:", err);
    return res.status(500).json({ message: "Failed to fetch all consents", error: err.message });
  }
};

// ── Admin: consent stats ──────────────────────────────────────────────────────
exports.stats = async (req, res) => {
  try {
    const [totals] = await query(
      `SELECT
         COUNT(*) AS total,
         SUM(accepted = 1) AS accepted_count,
         SUM(accepted = 0) AS declined_count
       FROM consents`
    );

    const byRole = await query(
      `SELECT u.role, c.accepted, COUNT(*) AS count
       FROM consents c
       JOIN users u ON u.id = c.user_id
       GROUP BY u.role, c.accepted
       ORDER BY u.role`
    );

    return res.json({ totals, byRole });
  } catch (err) {
    console.error("consent stats error:", err);
    return res.status(500).json({ message: "Failed to fetch consent stats", error: err.message });
  }
};
