-- ============================================================
--  CareConnect — migrations.sql
--  Run this AFTER schema.sql to add feature tables not in base schema.
--  Safe to re-run: uses CREATE TABLE IF NOT EXISTS / ALTER ... IF NOT EXISTS.
-- ============================================================

-- ── Well-being logs ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `well_being_logs` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `user_id`       INT NOT NULL,
  `health_status` ENUM('good','fair','poor','critical') NOT NULL DEFAULT 'good',
  `notes`         TEXT,
  `recorded_at`   TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `well_being_logs_ibfk_1`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ── Security logs ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `security_logs` (
  `id`          INT NOT NULL AUTO_INCREMENT,
  `email`       VARCHAR(255) DEFAULT NULL,
  `ip_address`  VARCHAR(100) DEFAULT NULL,
  `event_type`  ENUM('failed_login','suspicious_activity','account_locked','flagged') NOT NULL DEFAULT 'failed_login',
  `details`     TEXT,
  `created_at`  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_security_email` (`email`),
  KEY `idx_security_event` (`event_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ── Add is_verified if missing (live DB vs schema mismatch safety) ────────────
ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `is_verified` TINYINT(1) DEFAULT 0;

-- ── Add ml_confidence to care_requests if missing ─────────────────────────────
ALTER TABLE `care_requests`
  ADD COLUMN IF NOT EXISTS `ml_confidence` FLOAT DEFAULT NULL
  COMMENT 'Confidence score from ML priority classifier (0.0 - 1.0)';

-- ── Add assigned_to to care_requests if missing ───────────────────────────────
ALTER TABLE `care_requests`
  ADD COLUMN IF NOT EXISTS `assigned_to` INT DEFAULT NULL;

-- ── Add assigned_ngo_id to orphan_requests if missing ────────────────────────
ALTER TABLE `orphan_requests`
  ADD COLUMN IF NOT EXISTS `assigned_ngo_id` INT DEFAULT NULL;

-- ── Add priority to orphan_requests if missing ────────────────────────────────
ALTER TABLE `orphan_requests`
  ADD COLUMN IF NOT EXISTS `priority` ENUM('LOW','MEDIUM','HIGH','SEVERE') DEFAULT 'LOW';

-- ── Spam detection columns for care_requests ─────────────────────────────────
-- is_spam: 1 if the ML model flagged a mismatch between helpType and description
-- spam_predicted_category: what the model actually classified the description as
-- spam_reason: one-sentence explanation from the model
ALTER TABLE `care_requests`
  ADD COLUMN IF NOT EXISTS `is_spam` TINYINT(1) DEFAULT 0
  COMMENT '1 = ML detected mismatch between selected care type and description';

ALTER TABLE `care_requests`
  ADD COLUMN IF NOT EXISTS `spam_predicted_category` VARCHAR(100) DEFAULT NULL
  COMMENT 'Category the ML model predicted from the description text';

ALTER TABLE `care_requests`
  ADD COLUMN IF NOT EXISTS `spam_reason` TEXT DEFAULT NULL
  COMMENT 'Brief explanation from spam classifier';
