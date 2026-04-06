SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS well_being_logs;
DROP TABLE IF EXISTS security_logs;
DROP TABLE IF EXISTS consents;
DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS attendance_logs;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS care_assignments;
DROP TABLE IF EXISTS orphan_requests;
DROP TABLE IF EXISTS care_requests;
DROP TABLE IF EXISTS orphan_profiles;
DROP TABLE IF EXISTS ngo_profiles;
DROP TABLE IF EXISTS otps;
DROP TABLE IF EXISTS users;

-- USERS
CREATE TABLE users (
  id          INT NOT NULL AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(100) NOT NULL,
  password    VARCHAR(255) NOT NULL,
  role        ENUM('admin','elder','caretaker','ngo','orphan') NOT NULL,
  status      ENUM('pending','approved','rejected') DEFAULT 'pending',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  is_verified TINYINT(1) DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- OTP
CREATE TABLE otps (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  email      VARCHAR(255) NOT NULL,
  otp_code   VARCHAR(10) NOT NULL,
  expires_at DATETIME NOT NULL,
  verified   TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  KEY user_id (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- NGO PROFILES
CREATE TABLE ngo_profiles (
  id              INT NOT NULL AUTO_INCREMENT,
  user_id         INT NOT NULL,
  organization    VARCHAR(150) DEFAULT NULL,
  capacity        INT DEFAULT 0,
  verified        TINYINT(1) DEFAULT 0,
  registration_no VARCHAR(100) DEFAULT NULL,
  focus_area      VARCHAR(150) DEFAULT NULL,
  website         VARCHAR(255) DEFAULT NULL,
  phone           VARCHAR(20) DEFAULT NULL,
  address         TEXT,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT ngo_profiles_ibfk_1 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ORPHAN PROFILES
CREATE TABLE orphan_profiles (
  id               INT NOT NULL AUTO_INCREMENT,
  user_id          INT NOT NULL,
  age              INT DEFAULT NULL,
  medical_notes    TEXT,
  adoption_status  ENUM('available','processing','adopted') DEFAULT 'available',
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT orphan_profiles_ibfk_1 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CARE REQUESTS
-- elder_id = the elder user (same as user_id here, kept for clarity)
-- user_id  = who submitted the request
-- assigned_ngo_id = NGO assigned by admin
-- assigned_to = caretaker assigned to the request
CREATE TABLE care_requests (
  id              INT NOT NULL AUTO_INCREMENT,
  elder_id        INT NOT NULL,
  age             INT NOT NULL,
  help_type       VARCHAR(100) NOT NULL,
  description     TEXT,
  location        VARCHAR(255) DEFAULT NULL,
  status          ENUM('pending','approved','rejected','assigned','completed') DEFAULT 'pending',
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  user_id         INT NOT NULL,
  priority        ENUM('LOW','MEDIUM','HIGH','SEVERE') DEFAULT 'LOW',
  ml_confidence   FLOAT DEFAULT NULL COMMENT 'Confidence score from ML priority classifier (0.0 - 1.0)',
  is_spam         TINYINT(1) DEFAULT 0 COMMENT '1 = ML detected mismatch between selected care type and description',
  spam_predicted_category VARCHAR(100) DEFAULT NULL COMMENT 'Category the ML model predicted from the description text',
  spam_reason     TEXT DEFAULT NULL COMMENT 'Brief explanation from spam classifier',
  assigned_ngo_id INT DEFAULT NULL,
  assigned_to     INT DEFAULT NULL,
  PRIMARY KEY (id),
  KEY elder_id (elder_id),
  KEY fk_care_requests_user (user_id),
  CONSTRAINT care_requests_ibfk_1 FOREIGN KEY (elder_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_care_requests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ORPHAN REQUESTS
CREATE TABLE orphan_requests (
  id              INT NOT NULL AUTO_INCREMENT,
  user_id         INT NOT NULL,
  child_name      VARCHAR(255) NOT NULL,
  age             INT NOT NULL,
  guardian        VARCHAR(255) DEFAULT NULL,
  support_types   TEXT NOT NULL,
  description     TEXT NOT NULL,
  status          ENUM('pending','approved','rejected','assigned','completed') DEFAULT 'pending',
  assigned_ngo_id INT DEFAULT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  priority        ENUM('LOW','MEDIUM','HIGH','SEVERE') DEFAULT 'LOW',
  PRIMARY KEY (id),
  KEY fk_orphan_requests_user (user_id),
  CONSTRAINT fk_orphan_requests_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CARE ASSIGNMENTS
CREATE TABLE care_assignments (
  id          INT NOT NULL AUTO_INCREMENT,
  request_id  INT NOT NULL,
  caretaker_id INT NOT NULL,
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status      ENUM('assigned','accepted','rejected','completed') DEFAULT 'assigned',
  PRIMARY KEY (id),
  KEY request_id (request_id),
  KEY caretaker_id (caretaker_id),
  CONSTRAINT care_assignments_ibfk_1 FOREIGN KEY (request_id) REFERENCES care_requests(id) ON DELETE CASCADE,
  CONSTRAINT care_assignments_ibfk_2 FOREIGN KEY (caretaker_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ATTENDANCE LOGS
CREATE TABLE attendance_logs (
  id            INT NOT NULL AUTO_INCREMENT,
  assignment_id INT NOT NULL,
  check_in      DATETIME DEFAULT NULL,
  check_out     DATETIME DEFAULT NULL,
  notes         TEXT,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY assignment_id (assignment_id),
  CONSTRAINT attendance_logs_ibfk_1 FOREIGN KEY (assignment_id) REFERENCES care_assignments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PAYMENTS
CREATE TABLE payments (
  id            INT NOT NULL AUTO_INCREMENT,
  assignment_id INT NOT NULL,
  amount        DECIMAL(10,2) NOT NULL,
  status        ENUM('pending','paid','failed') DEFAULT 'pending',
  paid_at       DATETIME DEFAULT NULL,
  PRIMARY KEY (id),
  KEY assignment_id (assignment_id),
  CONSTRAINT payments_ibfk_1 FOREIGN KEY (assignment_id) REFERENCES care_assignments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CONSENTS
CREATE TABLE consents (
  id           INT NOT NULL AUTO_INCREMENT,
  user_id      INT NOT NULL,
  consent_text TEXT NOT NULL,
  accepted     TINYINT(1) NOT NULL,
  accepted_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT consents_ibfk_1 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- AUDIT LOGS
CREATE TABLE audit_logs (
  id          INT NOT NULL AUTO_INCREMENT,
  user_id     INT DEFAULT NULL,
  action      VARCHAR(255) DEFAULT NULL,
  description TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY user_id (user_id),
  CONSTRAINT audit_logs_ibfk_1 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET FOREIGN_KEY_CHECKS = 1;

-- Admin seed (password: Admin@123)
INSERT INTO users (name, email, password, role, status) VALUES
('Admin', 'admin@careconnect.com',
 '$2b$10$rBjDW.R3Ef3bEpKU5Qs3LOIbFzZPvj9kD4HvS7PagPVqPV55lxhyK',
 'admin', 'approved');
