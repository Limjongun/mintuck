ALTER TABLE products ADD COLUMN list_price INTEGER;
ALTER TABLE products ADD COLUMN discount INTEGER NOT NULL DEFAULT 0 CHECK(discount BETWEEN 0 AND 100);
ALTER TABLE products ADD COLUMN tags TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN previews TEXT NOT NULL DEFAULT '[]';
UPDATE products SET list_price=price;
ALTER TABLE invoices ADD COLUMN received INTEGER;
ALTER TABLE invoices ADD COLUMN fee INTEGER;
ALTER TABLE invoices ADD COLUMN paid_at INTEGER;
UPDATE invoices SET paid_at=updated_at WHERE state='paid';
UPDATE invoices SET paid_at=created_at WHERE state='refunded';
CREATE INDEX invoice_dates ON invoices(mode,paid_at);
CREATE TABLE profiles(user_id TEXT PRIMARY KEY REFERENCES users(id),display TEXT NOT NULL,company TEXT NOT NULL,updated_at INTEGER NOT NULL);
CREATE TABLE favorites(user_id TEXT NOT NULL REFERENCES users(id),product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,created_at INTEGER NOT NULL,PRIMARY KEY(user_id,product_id));
CREATE TABLE downloads(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),product_id INTEGER NOT NULL REFERENCES products(id),created_at INTEGER NOT NULL,result TEXT NOT NULL);
CREATE INDEX download_owner ON downloads(user_id,product_id,created_at);
CREATE TABLE tickets(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),subject TEXT NOT NULL,question TEXT NOT NULL,answer TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
CREATE INDEX ticket_user ON tickets(user_id,created_at);
CREATE TABLE receipts(
 reference TEXT PRIMARY KEY NOT NULL,user_id TEXT NOT NULL REFERENCES users(id),buyer TEXT NOT NULL,email TEXT NOT NULL,
 kind TEXT NOT NULL,method TEXT NOT NULL,channel TEXT NOT NULL,base INTEGER NOT NULL,gross INTEGER NOT NULL,
 units INTEGER NOT NULL,issued INTEGER NOT NULL,refunded INTEGER,items TEXT NOT NULL
);
CREATE INDEX receipt_user ON receipts(user_id,issued);
CREATE INDEX receipt_date ON receipts(issued);
CREATE INDEX receipt_refund ON receipts(refunded);
CREATE VIEW receipt_source AS
 SELECT i.reference,i.user_id,COALESCE(NULLIF(p.display,''),u.name) AS buyer,u.email,i.kind,i.method,i.channel,i.base,i.gross,i.units,
 COALESCE(i.paid_at,i.updated_at) AS issued,CASE WHEN i.state='refunded' THEN i.updated_at END AS refunded,
 (SELECT json_group_array(json_object('id',it.product_id,'name',it.name,'price',it.price)) FROM invoice_items it WHERE it.reference=i.reference) AS items
 FROM invoices i JOIN users u ON i.user_id=u.id LEFT JOIN profiles p ON p.user_id=u.id
 WHERE i.mode='live' AND i.state IN ('paid','refunded')
 UNION ALL
 SELECT 'MT-'||o.id,o.user_id,COALESCE(NULLIF(p.display,''),u.name),u.email,'product',
 CASE WHEN o.price=0 THEN 'free' ELSE 'manual' END,'manual',o.price,o.price,0,o.updated_at,NULL,
 json_array(json_object('id',o.product_id,'name',pr.name,'price',o.price))
 FROM orders o JOIN users u ON u.id=o.user_id JOIN products pr ON pr.id=o.product_id LEFT JOIN profiles p ON p.user_id=u.id
 WHERE o.source_ref IS NULL AND o.status='approved';
INSERT INTO receipts SELECT * FROM receipt_source;
CREATE TABLE mail_queue(id INTEGER PRIMARY KEY,reference TEXT NOT NULL REFERENCES receipts(reference),event TEXT NOT NULL,created_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,next_at INTEGER NOT NULL DEFAULT 0,sent_at INTEGER,read_at INTEGER,error TEXT,UNIQUE(reference,event));
CREATE INDEX mail_pending ON mail_queue(next_at) WHERE sent_at IS NULL;
CREATE TRIGGER queue_receipt AFTER INSERT ON receipts
BEGIN
 INSERT INTO mail_queue(reference,event,created_at) VALUES(NEW.reference,'receipt',unixepoch());
END;
CREATE TRIGGER issue_receipt AFTER UPDATE OF state ON invoices WHEN NEW.mode='live' AND NEW.state='paid' AND OLD.state IN ('pending','creating')
BEGIN
 UPDATE invoices SET paid_at=NEW.updated_at WHERE reference=NEW.reference;
 INSERT INTO receipts SELECT * FROM receipt_source WHERE reference=NEW.reference;
END;
CREATE TRIGGER refund_receipt AFTER UPDATE OF state ON invoices WHEN NEW.mode='live' AND NEW.state='refunded' AND OLD.state='paid'
BEGIN
 UPDATE receipts SET refunded=NEW.updated_at WHERE reference=NEW.reference;
 INSERT INTO mail_queue(reference,event,created_at) VALUES(NEW.reference,'refund',unixepoch());
END;
CREATE TRIGGER issue_free AFTER INSERT ON orders WHEN NEW.source_ref IS NULL AND NEW.status='approved'
BEGIN
 INSERT INTO receipts SELECT * FROM receipt_source WHERE reference='MT-'||NEW.id;
END;
CREATE TRIGGER issue_manual AFTER UPDATE OF status ON orders WHEN NEW.source_ref IS NULL AND NEW.status='approved' AND OLD.status IN ('rejected','pending')
BEGIN
 INSERT INTO receipts SELECT * FROM receipt_source WHERE reference='MT-'||NEW.id;
END;
