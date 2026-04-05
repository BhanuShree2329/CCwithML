const db = require("../config/db");

// elder_id = user_id for elder submissions (the logged-in elder IS the elder)
exports.createCareRequest = ({ userId, age, location, helpType, description, priority }) => {
  return new Promise((resolve, reject) => {
    db.query(
      "INSERT INTO care_requests (elder_id, user_id, age, location, help_type, description, priority) VALUES (?,?,?,?,?,?,?)",
      [userId, userId, age, location, helpType, description, priority || "LOW"],
      (err, result) => { if (err) reject(err); else resolve(result); }
    );
  });
};

exports.getCareRequestsByUser = (userId) => {
  return new Promise((resolve, reject) => {
    db.query(
      "SELECT * FROM care_requests WHERE user_id = ? ORDER BY created_at DESC",
      [userId],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.getAllCareRequests = () => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT cr.*, u.name AS elder_name, u.email AS elder_email
       FROM care_requests cr
       LEFT JOIN users u ON u.id = cr.elder_id
       ORDER BY cr.created_at DESC`,
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.getPendingCareRequests = () => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT cr.*, u.name AS elder_name, u.email AS elder_email
       FROM care_requests cr
       LEFT JOIN users u ON u.id = cr.elder_id
       WHERE cr.status = 'pending'
       ORDER BY FIELD(cr.priority,'SEVERE','HIGH','MEDIUM','LOW'), cr.created_at DESC`,
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.updateCareRequestStatus = (id, status) => {
  return new Promise((resolve, reject) => {
    db.query(
      "UPDATE care_requests SET status = ? WHERE id = ?",
      [status, id],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

// Assigns a caretaker: uses assigned_to column (matches SQL dump)
exports.assignCareRequest = (id, caretakerId) => {
  return new Promise((resolve, reject) => {
    db.query(
      "UPDATE care_requests SET status = 'assigned', assigned_to = ? WHERE id = ?",
      [caretakerId, id],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.getApprovedCareRequests = () => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT cr.*, u.name AS elder_name, u.email AS elder_email
       FROM care_requests cr
       LEFT JOIN users u ON u.id = cr.elder_id
       WHERE cr.status = 'approved'
       ORDER BY FIELD(cr.priority,'SEVERE','HIGH','MEDIUM','LOW'), cr.created_at ASC`,
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

// Assigns an NGO: uses assigned_ngo_id column (matches SQL dump)
exports.assignNgoToCareRequest = (id, ngoId) => {
  return new Promise((resolve, reject) => {
    db.query(
      "UPDATE care_requests SET assigned_ngo_id = ? WHERE id = ?",
      [ngoId, id],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};
