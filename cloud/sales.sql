CREATE INDEX IF NOT EXISTS sessions_account_exp ON sessions(account,expires);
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
