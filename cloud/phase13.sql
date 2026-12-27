CREATE TABLE IF NOT EXISTS agencies(owner TEXT PRIMARY KEY,name TEXT NOT NULL,initials TEXT NOT NULL,tone TEXT NOT NULL,rate INTEGER NOT NULL,enabled INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS agency_clients(client TEXT PRIMARY KEY,owner TEXT NOT NULL,price INTEGER NOT NULL,plan TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS agency_portfolio ON agency_clients(owner,client);
CREATE TABLE IF NOT EXISTS agency_requests(id TEXT PRIMARY KEY,owner TEXT NOT NULL,email TEXT NOT NULL,company TEXT NOT NULL,price INTEGER NOT NULL,plan TEXT NOT NULL,created INTEGER NOT NULL,UNIQUE(owner,email));
CREATE TABLE IF NOT EXISTS agency_commissions(reference TEXT PRIMARY KEY,owner TEXT NOT NULL,commission INTEGER NOT NULL,rate INTEGER NOT NULL,paid INTEGER);
CREATE INDEX IF NOT EXISTS agency_earnings ON agency_commissions(owner);
CREATE TRIGGER IF NOT EXISTS commission_capture AFTER INSERT ON service_cash BEGIN INSERT INTO agency_commissions(reference,owner,commission,rate) SELECT NEW.reference,g.owner,CAST(round(NEW.paise*g.rate/10000.0) AS INTEGER),g.rate FROM agency_clients m JOIN agencies g ON g.owner=m.owner WHERE m.client=NEW.account AND g.enabled=1; END;
