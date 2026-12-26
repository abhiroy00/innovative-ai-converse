CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,hash TEXT NOT NULL,plan TEXT,phone TEXT UNIQUE,faq TEXT DEFAULT '',enabled INTEGER DEFAULT 0,renew INTEGER DEFAULT 0,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_account_exp ON sessions(account,expires);
CREATE INDEX IF NOT EXISTS sessions_exp ON sessions(expires);
CREATE TABLE IF NOT EXISTS counters(k TEXT PRIMARY KEY,expiry INTEGER NOT NULL,n INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS counter_exp ON counters(expiry);
CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY,record TEXT NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,account TEXT NOT NULL,thread TEXT NOT NULL,at INTEGER NOT NULL,period TEXT NOT NULL,question TEXT NOT NULL,answer TEXT NOT NULL,state TEXT NOT NULL,ms INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS account_history ON messages(account,at DESC);
CREATE INDEX IF NOT EXISTS byperiod ON messages(account,period,state);
CREATE TABLE IF NOT EXISTS subscriptions(client TEXT PRIMARY KEY,subscription TEXT UNIQUE,plan TEXT NOT NULL,pay TEXT NOT NULL,paidUntil INTEGER DEFAULT 0,link TEXT,updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS receipts(provider_id TEXT PRIMARY KEY,mid TEXT NOT NULL,delivery TEXT NOT NULL,updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS assistants(account TEXT PRIMARY KEY,persona TEXT NOT NULL DEFAULT '',running INTEGER NOT NULL DEFAULT 0,revision INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS connections(account TEXT PRIMARY KEY,phone TEXT UNIQUE NOT NULL,waba TEXT UNIQUE NOT NULL,label TEXT NOT NULL,secret TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS signup_sessions(account TEXT PRIMARY KEY,sid TEXT NOT NULL,nonce TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS qr_host(id INTEGER PRIMARY KEY,digest TEXT NOT NULL,seen INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS qr_links(account TEXT PRIMARY KEY,slot TEXT UNIQUE NOT NULL,sid TEXT,state TEXT,image TEXT,updated INTEGER,expires INTEGER,device TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS client_notes(account TEXT PRIMARY KEY,body TEXT NOT NULL,version INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sales_contacts(
 account TEXT NOT NULL, thread TEXT NOT NULL, updated INTEGER NOT NULL, last_in INTEGER NOT NULL,
 latest TEXT NOT NULL, reason TEXT DEFAULT '', stage TEXT DEFAULT 'New', paused INTEGER DEFAULT 0,
 optout INTEGER DEFAULT 0, consent INTEGER DEFAULT 0, follow INTEGER DEFAULT 0,
 memory TEXT DEFAULT '', memory_at INTEGER DEFAULT 0, revision INTEGER DEFAULT 1,
 PRIMARY KEY(account,thread));
CREATE INDEX IF NOT EXISTS sales_recent ON sales_contacts(account,updated DESC);
CREATE TABLE IF NOT EXISTS sales_gaps(account TEXT,topic TEXT,example TEXT,hits INTEGER,updated INTEGER,PRIMARY KEY(account,topic));
CREATE TABLE IF NOT EXISTS sales_events(account TEXT,thread TEXT,kind TEXT,at INTEGER,detail TEXT);
CREATE INDEX IF NOT EXISTS sales_events_time ON sales_events(account,at);
CREATE TABLE IF NOT EXISTS sales_quotes(account TEXT,thread TEXT,id TEXT PRIMARY KEY,at INTEGER,expires INTEGER,description TEXT,amount INTEGER,status TEXT,paid INTEGER DEFAULT 0,remote TEXT UNIQUE,url TEXT);
CREATE TABLE IF NOT EXISTS sales_slots(account TEXT,thread TEXT,start INTEGER,PRIMARY KEY(account,start),UNIQUE(account,thread));
CREATE TABLE IF NOT EXISTS sales_catalog(account TEXT,sku TEXT,title TEXT,price INTEGER,stock INTEGER,keywords TEXT,PRIMARY KEY(account,sku));
CREATE TABLE IF NOT EXISTS sales_backups(account TEXT PRIMARY KEY,body TEXT,version INTEGER);
CREATE TABLE IF NOT EXISTS sales_grants(message TEXT PRIMARY KEY,revision INTEGER,expires INTEGER);

CREATE UNIQUE INDEX IF NOT EXISTS sales_open ON sales_quotes(account,thread) WHERE status IN ('Draft','Approved','Creating','Awaiting','Partial');
CREATE TABLE IF NOT EXISTS sales_collections(account TEXT,quote TEXT,total INTEGER,at INTEGER,PRIMARY KEY(account,quote,total));
CREATE TABLE IF NOT EXISTS sales_media(account TEXT PRIMARY KEY,enabled INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sales_inbound(account TEXT,mid TEXT,at INTEGER,PRIMARY KEY(account,mid));
CREATE TABLE IF NOT EXISTS sales_imports(account TEXT, ref TEXT, product TEXT, at INTEGER, done INTEGER DEFAULT 0, PRIMARY KEY(account,ref));
CREATE TABLE IF NOT EXISTS sales_ads(account TEXT, thread TEXT, ad TEXT, PRIMARY KEY(account,thread));
CREATE TABLE IF NOT EXISTS sales_daily(account TEXT, day INTEGER, chats INTEGER, sent INTEGER, issues INTEGER, PRIMARY KEY(account,day));
CREATE TABLE IF NOT EXISTS sales_delivery(quote TEXT PRIMARY KEY, queued INTEGER NOT NULL, digest TEXT UNIQUE, mid TEXT UNIQUE, state TEXT DEFAULT 'Queued', decision TEXT, decided INTEGER);
CREATE TABLE IF NOT EXISTS qr_restore(slot TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS group_sync(slot TEXT PRIMARY KEY,requested INTEGER DEFAULT 0,updated INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS group_rules(slot TEXT,gid TEXT,title TEXT,enabled INTEGER DEFAULT 0,guide TEXT DEFAULT '',revision INTEGER DEFAULT 0,PRIMARY KEY(slot,gid));
CREATE TABLE IF NOT EXISTS group_grants(mid TEXT PRIMARY KEY,slot TEXT,gid TEXT,revision INTEGER,expires INTEGER);
CREATE INDEX IF NOT EXISTS group_activity ON messages(account,thread,at);
CREATE TABLE IF NOT EXISTS group_defaults(slot TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS group_host(slot TEXT PRIMARY KEY,seen INTEGER);
CREATE TABLE IF NOT EXISTS session_activity(token TEXT PRIMARY KEY REFERENCES sessions(token) ON DELETE CASCADE,device TEXT NOT NULL,seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS runner_vault(slot TEXT PRIMARY KEY,blob TEXT,version INTEGER DEFAULT 0,owner TEXT,until_ms INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS qr_generation(slot TEXT PRIMARY KEY, gen TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS login_factors(account TEXT PRIMARY KEY,secret TEXT NOT NULL,backup TEXT,last_step INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS factor_pending(account TEXT PRIMARY KEY,sid TEXT NOT NULL,secret TEXT NOT NULL,backup TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS access_events(account TEXT,at INTEGER,device TEXT,kind TEXT);
CREATE INDEX IF NOT EXISTS access_recent ON access_events(account,at DESC);
CREATE TABLE IF NOT EXISTS team_members(id TEXT PRIMARY KEY, account TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, invite TEXT UNIQUE, deadline INTEGER, login TEXT, token TEXT UNIQUE, expires INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS team_account ON team_members(account);
CREATE TABLE IF NOT EXISTS team_assignments(account TEXT,thread TEXT,member TEXT,PRIMARY KEY(account,thread));
CREATE TABLE IF NOT EXISTS sales_documents(account TEXT NOT NULL,quote TEXT NOT NULL,kind TEXT NOT NULL,number TEXT UNIQUE NOT NULL,issued INTEGER NOT NULL,seller TEXT NOT NULL,description TEXT NOT NULL,amount INTEGER NOT NULL,PRIMARY KEY(account,quote,kind));
CREATE INDEX IF NOT EXISTS document_register ON sales_documents(account,issued DESC);
CREATE TABLE IF NOT EXISTS sales_tools(account TEXT PRIMARY KEY,owner TEXT,challenge TEXT,deadline INTEGER DEFAULT 0,sheet TEXT UNIQUE,synced INTEGER,discount INTEGER DEFAULT 0,reminders INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sales_reminder_reviews(account TEXT,quote TEXT,paid INTEGER,wake INTEGER,PRIMARY KEY(account,quote));
CREATE INDEX IF NOT EXISTS sales_quote_dates ON sales_quotes(account,at);
CREATE INDEX IF NOT EXISTS sales_collection_dates ON sales_collections(account,at);
CREATE TABLE IF NOT EXISTS trial_requests(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,referrer TEXT,requested INTEGER NOT NULL,token TEXT UNIQUE,expires INTEGER,started INTEGER,ends INTEGER);
CREATE TABLE IF NOT EXISTS referral_links(account TEXT PRIMARY KEY,code TEXT UNIQUE NOT NULL);
CREATE INDEX IF NOT EXISTS trial_refs ON trial_requests(referrer,started);
CREATE TRIGGER IF NOT EXISTS trial_claim AFTER INSERT ON accounts WHEN EXISTS(SELECT 1 FROM trial_requests WHERE id=NEW.id AND email=NEW.email) BEGIN UPDATE trial_requests SET started=NEW.created,ends=NEW.renew,token=NULL,expires=NULL WHERE id=NEW.id; END;
