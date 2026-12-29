ALTER TABLE invoices ADD COLUMN checked_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE invoices ADD COLUMN check_note TEXT;
ALTER TABLE invoices ADD COLUMN early_event TEXT;
CREATE INDEX invoice_recovery ON invoices(mode,checked_at,created_at) WHERE method='paymenku' AND state IN ('creating','pending');
CREATE INDEX invoice_fees ON invoices(mode,checked_at) WHERE method='paymenku' AND state IN ('paid','refunded') AND received IS NULL;
CREATE UNIQUE INDEX active_topup ON invoices(user_id,mode,base,units) WHERE kind='topup' AND state IN ('creating','pending');
CREATE TABLE maintenance (
 task TEXT PRIMARY KEY,
 started_at INTEGER NOT NULL,
 finished_at INTEGER,
 result TEXT NOT NULL,
 checked INTEGER NOT NULL DEFAULT 0,
 repaired INTEGER NOT NULL DEFAULT 0,
 issues INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX active_product_orders ON invoice_items(product_id) WHERE reserved=1;
CREATE INDEX live_pending_webhooks ON invoices(mode,check_note) WHERE check_note IS NOT NULL;
