CREATE TABLE IF NOT EXISTS login_factors(account TEXT PRIMARY KEY,secret TEXT NOT NULL,backup TEXT,last_step INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS factor_pending(account TEXT PRIMARY KEY,sid TEXT NOT NULL,secret TEXT NOT NULL,backup TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS access_events(account TEXT,at INTEGER,device TEXT,kind TEXT);
CREATE INDEX IF NOT EXISTS access_recent ON access_events(account,at DESC);
