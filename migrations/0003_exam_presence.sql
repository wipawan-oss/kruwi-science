-- Track temporary, anonymous, active O-NET exam browser tabs.
-- No names, account IDs, IP addresses or persistent visitor IDs.
-- A random tab-scoped token is hashed before insertion and expires from active counts after 120 seconds.
CREATE TABLE IF NOT EXISTS exam_presence (
 session_hash TEXT PRIMARY KEY,
 page TEXT NOT NULL CHECK(page IN ('onet-practice','onet-2561','onet-2562','onet-2563','onet-2565')),
 last_seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_exam_presence_last_seen ON exam_presence(last_seen);
