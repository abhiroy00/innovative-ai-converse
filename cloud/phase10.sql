CREATE TABLE IF NOT EXISTS trial_requests(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,referrer TEXT,requested INTEGER NOT NULL,token TEXT UNIQUE,expires INTEGER,started INTEGER,ends INTEGER);
CREATE TABLE IF NOT EXISTS referral_links(account TEXT PRIMARY KEY,code TEXT UNIQUE NOT NULL);
CREATE INDEX IF NOT EXISTS trial_refs ON trial_requests(referrer,started);
CREATE TRIGGER IF NOT EXISTS trial_claim AFTER INSERT ON accounts WHEN EXISTS(SELECT 1 FROM trial_requests WHERE id=NEW.id AND email=NEW.email) BEGIN UPDATE trial_requests SET started=NEW.created,ends=NEW.renew,token=NULL,expires=NULL WHERE id=NEW.id; END;
