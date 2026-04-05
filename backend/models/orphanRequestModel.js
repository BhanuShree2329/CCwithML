const db = require("../config/db");

// support_types stored as comma-separated string (TEXT column in SQL dump)
exports.createOrphanRequest = ({ userId, childName, age, guardian, supportTypes, description }) => {
  const supportTypesString = Array.isArray(supportTypes)
    ? supportTypes.join(",")
    : String(supportTypes);
  return new Promise((resolve, reject) => {
    db.query(
      "INSERT INTO orphan_requests (user_id, child_name, age, guardian, support_types, description) VALUES (?,?,?,?,?,?)",
      [userId, childName, age, guardian || null, supportTypesString, description],
      (err, result) => { if (err) reject(err); else resolve(result); }
    );
  });
};

exports.getOrphanRequestsByUser = (userId) => {
  return new Promise((resolve, reject) => {
    db.query(
      "SELECT * FROM orphan_requests WHERE user_id = ? ORDER BY created_at DESC",
      [userId],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.getAllOrphanRequests = () => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT orq.*, u.name AS submitter_name, u.email AS submitter_email
       FROM orphan_requests orq
       LEFT JOIN users u ON u.id = orq.user_id
       ORDER BY FIELD(orq.priority,'SEVERE','HIGH','MEDIUM','LOW'), orq.created_at DESC`,
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.getPendingOrphanRequests = () => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT orq.*, u.name AS submitter_name, u.email AS submitter_email
       FROM orphan_requests orq
       LEFT JOIN users u ON u.id = orq.user_id
       WHERE orq.status = 'pending'
       ORDER BY FIELD(orq.priority,'SEVERE','HIGH','MEDIUM','LOW'), orq.created_at DESC`,
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.updateOrphanRequestStatus = (id, status) => {
  return new Promise((resolve, reject) => {
    db.query(
      "UPDATE orphan_requests SET status = ? WHERE id = ?",
      [status, id],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

// Uses assigned_ngo_id (matches SQL dump column name)
exports.assignOrphanRequest = (id, ngoId) => {
  return new Promise((resolve, reject) => {
    db.query(
      "UPDATE orphan_requests SET status = 'assigned', assigned_ngo_id = ? WHERE id = ?",
      [ngoId, id],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

exports.getApprovedOrphanRequests = () => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT orq.*, u.name AS submitter_name, u.email AS submitter_email
       FROM orphan_requests orq
       LEFT JOIN users u ON u.id = orq.user_id
       WHERE orq.status = 'approved'
       ORDER BY FIELD(orq.priority,'SEVERE','HIGH','MEDIUM','LOW'), orq.created_at ASC`,
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};

// Uses assigned_ngo_id (matches SQL dump column name)
exports.getNGOOrphanRequests = (ngoId) => {
  return new Promise((resolve, reject) => {
    db.query(
      `SELECT orq.*, u.name AS submitter_name
       FROM orphan_requests orq
       LEFT JOIN users u ON u.id = orq.user_id
       WHERE orq.assigned_ngo_id = ?
       ORDER BY orq.created_at DESC`,
      [ngoId],
      (err, r) => { if (err) reject(err); else resolve(r); }
    );
  });
};
