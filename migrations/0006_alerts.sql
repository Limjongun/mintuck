CREATE TABLE incidents (
 id INTEGER PRIMARY KEY,
 code TEXT NOT NULL,
 opened_at INTEGER NOT NULL,
 resolved_at INTEGER
);
CREATE UNIQUE INDEX one_open_incident ON incidents(code) WHERE resolved_at IS NULL;
CREATE INDEX recent_download_errors ON downloads(created_at) WHERE result='error';
CREATE INDEX invoice_checks ON invoices(mode,state,updated_at);
