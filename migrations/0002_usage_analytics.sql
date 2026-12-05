-- KruWi usage analytics: aggregate events without storing visitor identity, IP, student ID or cookies.
-- Apply AFTER migrations/0001_initial.sql to the production Cloudflare D1 database.
CREATE TABLE IF NOT EXISTS usage_daily (
 day TEXT NOT NULL,
 page TEXT NOT NULL,
 event TEXT NOT NULL CHECK(event IN ('page_view','exam_start','exam_finish','lesson_open')),
 count INTEGER NOT NULL DEFAULT 0 CHECK(count>=0),
 score_sum INTEGER NOT NULL DEFAULT 0 CHECK(score_sum>=0),
 score_count INTEGER NOT NULL DEFAULT 0 CHECK(score_count>=0),
 PRIMARY KEY (day, page, event)
);
CREATE INDEX IF NOT EXISTS idx_usage_daily_event_day ON usage_daily(event,day);
