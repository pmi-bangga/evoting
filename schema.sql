DROP TABLE IF EXISTS votes;
DROP TABLE IF EXISTS tokens;
DROP TABLE IF EXISTS candidates;
DROP TABLE IF EXISTS settings;

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Default: sesi voting terkunci (0) sampai panitia membukanya di panel admin
INSERT INTO settings (key, value) VALUES ('voting_open', '0');

CREATE TABLE candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  school TEXT NOT NULL,
  vision TEXT NOT NULL,
  photo_url TEXT NOT NULL
);

CREATE TABLE tokens (
  token TEXT PRIMARY KEY,
  is_used INTEGER NOT NULL DEFAULT 0,
  used_at TEXT
);

CREATE TABLE votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  candidate_id INTEGER NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (candidate_id) REFERENCES candidates(id)
);
