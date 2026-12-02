-- Solo si CONTACT_SAVE_TO_DB=true. Ejecutar una vez en phpMyAdmin sobre la base del sitio.
CREATE TABLE IF NOT EXISTS contact_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  mensaje TEXT NOT NULL,
  acepta_privacidad TINYINT(1) NOT NULL,
  created_at DATETIME NOT NULL,
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
