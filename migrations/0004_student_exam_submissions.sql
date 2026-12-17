-- Self-entered name + exam submission records (teacher-only reads).
-- A student name is self-reported, not a verified account.
-- No student password, IP, location, email, or browser fingerprint is stored.
CREATE TABLE IF NOT EXISTS exam_attempts (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 token_hash TEXT NOT NULL UNIQUE,
 first_name TEXT NOT NULL,
 last_name TEXT NOT NULL,
 grade TEXT NOT NULL DEFAULT '',
 room TEXT NOT NULL DEFAULT '',
 exam_key TEXT NOT NULL CHECK(exam_key IN ('onet-practice','onet-2561','onet-2562','onet-2563','onet-2565')),
 mode TEXT NOT NULL CHECK(mode IN ('practice','mock')),
 status TEXT NOT NULL DEFAULT 'started' CHECK(status IN ('started','submitted')),
 score INTEGER,
 max_score INTEGER,
 started_at INTEGER NOT NULL,
 submitted_at INTEGER,
 CHECK(score IS NULL OR score>=0),
 CHECK(max_score IS NULL OR max_score>0)
);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_started ON exam_attempts(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_exams ON exam_attempts(exam_key,status,started_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_attempts_names ON exam_attempts(last_name,first_name,exam_key);
