CREATE TABLE IF NOT EXISTS sales_tools(account TEXT PRIMARY KEY,owner TEXT,challenge TEXT,deadline INTEGER DEFAULT 0,sheet TEXT UNIQUE,synced INTEGER,discount INTEGER DEFAULT 0,reminders INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sales_reminder_reviews(account TEXT,quote TEXT,paid INTEGER,wake INTEGER,PRIMARY KEY(account,quote));
CREATE INDEX IF NOT EXISTS sales_quote_dates ON sales_quotes(account,at);
CREATE INDEX IF NOT EXISTS sales_collection_dates ON sales_collections(account,at);
