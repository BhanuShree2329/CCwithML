const db = require("../config/db");
const { predictPriority, detectCareTypeSpam } = require("../services/mlService");

const query = (sql, params = []) =>
  new Promise((resolve, reject) =>
    db.query(sql, params, (err, results) => (err ? reject(err) : resolve(results)))
  );

// Elder submits a new care request — ML priority auto-assigned
exports.submit = async (req, res) => {
  try {
    const { age, location, helpType, description } = req.body;
    const userId = req.user.id;

    if (!age || !location || !helpType || !description) {
      return res.status(400).json({ message: "age, location, helpType and description are required" });
    }

    const numericAge = Number(age);
    if (isNaN(numericAge) || numericAge < 40 || numericAge > 120) {
      return res.status(400).json({ message: "Age must be between 40 and 120" });
    }

    // ML Priority Prediction
    const textForML = `${helpType} ${description}`.trim();
    const mlResult  = await predictPriority(textForML);
    const priority  = mlResult.priority.toUpperCase();
    const confidence = mlResult.confidence;

    // Spam Detection — check if description matches selected care type
    const spamResult = await detectCareTypeSpam(helpType, description);
    const isSpam = spamResult.isSpam ? 1 : 0;
    const spamPredictedCategory = spamResult.predictedCategory;
    const spamReason = spamResult.reason;

    // elder_id = user_id (the logged-in elder IS the elder)
    const result = await query(
      `INSERT INTO care_requests
         (elder_id, age, help_type, description, location, status, user_id, priority, ml_confidence,
          is_spam, spam_predicted_category, spam_reason)
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
      [userId, numericAge, helpType, description, location, userId, priority, confidence,
       isSpam, spamPredictedCategory, spamReason]
    );

    return res.status(201).json({
      message: "Care request submitted successfully",
      id: result.insertId,
      priority,
      confidence,
      isSpam: !!spamResult.isSpam,
      spamPredictedCategory,
    });
  } catch (error) {
    console.error("Submit care request error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Admin: re-run ML prediction on an existing request
exports.repredictPriority = async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await query("SELECT help_type, description FROM care_requests WHERE id = ?", [id]);
    if (rows.length === 0) return res.status(404).json({ message: "Care request not found" });

    const { help_type, description } = rows[0];
    const mlResult = await predictPriority(`${help_type} ${description}`.trim());
    const priority = mlResult.priority.toUpperCase();

    await query(
      "UPDATE care_requests SET priority = ?, ml_confidence = ? WHERE id = ?",
      [priority, mlResult.confidence, id]
    );

    return res.json({ message: "Priority updated via ML", priority, confidence: mlResult.confidence, probabilities: mlResult.probabilities });
  } catch (err) {
    console.error("Re-predict priority error:", err);
    return res.status(500).json({ message: "Failed to re-predict", error: err.message });
  }
};

// Elder sees own requests
exports.myRequests = (req, res) => {
  db.query(
    "SELECT * FROM care_requests WHERE user_id = ? ORDER BY created_at DESC",
    [req.user.id],
    (err, results) => {
      if (err) return res.status(500).json({ message: "Failed to fetch requests", error: err.message });
      return res.json(results);
    }
  );
};

// Admin sees all care requests — sorted by ML priority severity
// Joins users on elder_id to get elder name/email
exports.all = (req, res) => {
  db.query(
    `SELECT cr.*, u.name AS elder_name, u.email AS elder_email
     FROM care_requests cr
     LEFT JOIN users u ON u.id = cr.elder_id
     ORDER BY FIELD(cr.priority,'SEVERE','HIGH','MEDIUM','LOW'), cr.created_at DESC`,
    (err, results) => {
      if (err) return res.status(500).json({ message: "Failed to fetch", error: err.message });
      return res.json(results);
    }
  );
};

// Admin pending care requests
exports.pending = (req, res) => {
  db.query(
    `SELECT cr.*, u.name AS elder_name, u.email AS elder_email
     FROM care_requests cr
     LEFT JOIN users u ON u.id = cr.elder_id
     WHERE cr.status = 'pending'
     ORDER BY FIELD(cr.priority,'SEVERE','HIGH','MEDIUM','LOW'), cr.created_at DESC`,
    (err, results) => {
      if (err) return res.status(500).json({ message: "Failed to fetch pending", error: err.message });
      return res.json(results);
    }
  );
};

// Approved care requests (visible to caretakers and admin)
exports.approved = (req, res) => {
  db.query(
    `SELECT cr.*, u.name AS elder_name, u.email AS elder_email
     FROM care_requests cr
     LEFT JOIN users u ON u.id = cr.elder_id
     WHERE cr.status = 'approved'
     ORDER BY FIELD(cr.priority,'SEVERE','HIGH','MEDIUM','LOW'), cr.created_at DESC`,
    (err, results) => {
      if (err) return res.status(500).json({ message: "Failed to fetch approved", error: err.message });
      return res.json(results);
    }
  );
};

exports.approve = (req, res) => {
  db.query("UPDATE care_requests SET status = 'approved' WHERE id = ?", [req.params.id], (err) => {
    if (err) return res.status(500).json({ message: "Failed to approve", error: err.message });
    return res.json({ message: "Care request approved successfully" });
  });
};

exports.reject = (req, res) => {
  db.query("UPDATE care_requests SET status = 'rejected' WHERE id = ?", [req.params.id], (err) => {
    if (err) return res.status(500).json({ message: "Failed to reject", error: err.message });
    return res.json({ message: "Care request rejected successfully" });
  });
};

// Caretaker accepts an approved request — marks assigned_to with caretaker id
exports.accept = (req, res) => {
  const caretakerId = req.user.id;
  db.query(
    "UPDATE care_requests SET status = 'assigned', assigned_to = ? WHERE id = ?",
    [caretakerId, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ message: "Failed to accept", error: err.message });
      return res.json({ message: "Care request accepted successfully" });
    }
  );
};

exports.complete = (req, res) => {
  db.query("UPDATE care_requests SET status = 'completed' WHERE id = ?", [req.params.id], (err) => {
    if (err) return res.status(500).json({ message: "Failed to complete", error: err.message });
    return res.json({ message: "Care request marked completed" });
  });
};

// Admin assigns an NGO to a care request using assigned_ngo_id (matches SQL column)
exports.assignNgo = (req, res) => {
  const { ngoId } = req.body;
  if (!ngoId) return res.status(400).json({ message: "ngoId is required" });
  db.query(
    "UPDATE care_requests SET assigned_ngo_id = ? WHERE id = ?",
    [ngoId, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ message: "Failed to assign NGO", error: err.message });
      return res.json({ message: "NGO linked to care request successfully" });
    }
  );
};
