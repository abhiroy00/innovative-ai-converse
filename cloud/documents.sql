CREATE TABLE IF NOT EXISTS sales_documents(account TEXT NOT NULL,quote TEXT NOT NULL,kind TEXT NOT NULL,number TEXT UNIQUE NOT NULL,issued INTEGER NOT NULL,seller TEXT NOT NULL,description TEXT NOT NULL,amount INTEGER NOT NULL,PRIMARY KEY(account,quote,kind));
CREATE INDEX IF NOT EXISTS document_register ON sales_documents(account,issued DESC);
