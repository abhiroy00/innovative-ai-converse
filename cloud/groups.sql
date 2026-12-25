CREATE TABLE IF NOT EXISTS group_sync(slot TEXT PRIMARY KEY,requested INTEGER DEFAULT 0,updated INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS group_rules(slot TEXT,gid TEXT,title TEXT,enabled INTEGER DEFAULT 0,guide TEXT DEFAULT '',revision INTEGER DEFAULT 0,PRIMARY KEY(slot,gid));
CREATE TABLE IF NOT EXISTS group_grants(mid TEXT PRIMARY KEY,slot TEXT,gid TEXT,revision INTEGER,expires INTEGER);
CREATE INDEX IF NOT EXISTS group_activity ON messages(account,thread,at);
