CREATE TABLE IF NOT EXISTS team_members(id TEXT PRIMARY KEY, account TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, invite TEXT UNIQUE, deadline INTEGER, login TEXT, token TEXT UNIQUE, expires INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS team_account ON team_members(account);
CREATE TABLE IF NOT EXISTS team_assignments(account TEXT,thread TEXT,member TEXT,PRIMARY KEY(account,thread));
