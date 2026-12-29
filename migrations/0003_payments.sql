CREATE TABLE invoices (
 reference TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id),
 mode TEXT NOT NULL CHECK(mode IN ('sandbox','live')),
 request_key TEXT NOT NULL,
 intent TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('product','topup')),
 method TEXT NOT NULL CHECK(method IN ('paymenku','credit')),
 channel TEXT NOT NULL,
 base INTEGER NOT NULL CHECK(base>0),
 units INTEGER NOT NULL CHECK(units>=0),
 gross INTEGER,
 trx TEXT UNIQUE,
 pay_url TEXT,
 label TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('creating','pending','paid','failed','expired','cancelled','refunded','review')),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 UNIQUE(user_id,mode,request_key)
);
CREATE INDEX invoice_owner ON invoices(user_id,mode,created_at);
CREATE INDEX invoice_status ON invoices(mode,state,created_at);
CREATE TABLE invoice_items (
 reference TEXT NOT NULL REFERENCES invoices(reference),
 user_id TEXT NOT NULL REFERENCES users(id),
 mode TEXT NOT NULL,
 product_id INTEGER NOT NULL REFERENCES products(id),
 name TEXT NOT NULL,
 price INTEGER NOT NULL,
 revision INTEGER NOT NULL,
 reserved INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(reference,product_id)
);
CREATE UNIQUE INDEX single_checkout ON invoice_items(user_id,mode,product_id) WHERE reserved=1;
CREATE INDEX invoice_product ON invoice_items(product_id);
CREATE TABLE credit_log (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id TEXT NOT NULL REFERENCES users(id),
 mode TEXT NOT NULL,
 reference TEXT NOT NULL REFERENCES invoices(reference),
 event TEXT NOT NULL CHECK(event IN ('topup','spend','refund')),
 delta INTEGER NOT NULL CHECK(delta!=0),
 created_at INTEGER NOT NULL,
 UNIQUE(reference,event)
);
CREATE INDEX credit_balance ON credit_log(user_id,mode,delta);
ALTER TABLE orders ADD COLUMN source_ref TEXT REFERENCES invoices(reference);
CREATE INDEX order_source ON orders(source_ref);

CREATE TRIGGER credit_check BEFORE INSERT ON credit_log WHEN NEW.event='spend'
BEGIN
 SELECT CASE WHEN NEW.delta>=0 OR (SELECT COALESCE(SUM(delta),0) FROM credit_log WHERE user_id=NEW.user_id AND mode=NEW.mode)+NEW.delta<0
 THEN RAISE(ABORT,'credit_low') END;
END;

CREATE TRIGGER settle_invoice AFTER UPDATE OF state ON invoices
WHEN NEW.state='paid' AND OLD.state IN ('creating','pending')
BEGIN
 INSERT INTO credit_log(user_id,mode,reference,event,delta,created_at)
 SELECT NEW.user_id,NEW.mode,NEW.reference,CASE WHEN NEW.kind='topup' THEN 'topup' ELSE 'spend' END,
   CASE WHEN NEW.kind='topup' THEN NEW.units ELSE -NEW.base END,NEW.updated_at
 WHERE NEW.kind='topup' OR NEW.method='credit';
 INSERT INTO orders(user_id,product_id,price,status,created_at,updated_at,source_ref)
 SELECT NEW.user_id,product_id,price,'approved',NEW.updated_at,NEW.updated_at,NEW.reference
 FROM invoice_items WHERE reference=NEW.reference AND NEW.mode='live'
 ON CONFLICT(user_id,product_id) DO UPDATE SET price=excluded.price,status='approved',
   created_at=excluded.created_at,updated_at=excluded.updated_at,source_ref=excluded.source_ref,decided_by=NULL
 WHERE orders.status='rejected';
 SELECT CASE WHEN NEW.kind='product' AND NEW.mode='live' AND
  (SELECT count(*) FROM orders WHERE source_ref=NEW.reference)!=(SELECT count(*) FROM invoice_items WHERE reference=NEW.reference)
  THEN RAISE(ABORT,'ownership_conflict') END;
END;

CREATE TRIGGER refund_invoice AFTER UPDATE OF state ON invoices
WHEN NEW.state='refunded' AND OLD.state='paid'
BEGIN
 INSERT INTO credit_log(user_id,mode,reference,event,delta,created_at)
 SELECT user_id,mode,reference,'refund',-delta,NEW.updated_at FROM credit_log
 WHERE reference=NEW.reference AND event='topup';
 UPDATE orders SET status='revoked',updated_at=NEW.updated_at WHERE source_ref=NEW.reference;
END;

CREATE TRIGGER release_items AFTER UPDATE OF state ON invoices
WHEN NEW.state IN ('expired','failed','cancelled','refunded','paid')
BEGIN
 UPDATE invoice_items SET reserved=0 WHERE reference=NEW.reference;
END;

CREATE TRIGGER protect_log_update BEFORE UPDATE ON credit_log
BEGIN
 SELECT RAISE(ABORT,'immutable_ledger');
END;

CREATE TRIGGER protect_log_delete BEFORE DELETE ON credit_log
BEGIN
 SELECT RAISE(ABORT,'immutable_ledger');
END;
