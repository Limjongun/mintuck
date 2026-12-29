"""MintTuck backup and recovery drill. No command writes to the storefront."""
import argparse, base64, binascii, gzip, zlib, hashlib, json, os, pathlib, re, shlex, sqlite3, subprocess, tempfile, time

LIVE = "minttuck-auth"
VAULT = "minttuck-backups"
CLI = shlex.split(os.environ.get("WRANGLER", "npx wrangler"))
def run(*args):
    r = subprocess.run(CLI + ["d1", *args], capture_output=True, text=True)
    if r.returncode:
        # CLI errors can include data from the SQL file. Print only the return code.
        raise SystemExit(f"Wrangler {args[0]} failed ({r.returncode}). Verify access to {args[1]}.")
    return r.stdout

def query(sql):
    return json.loads(run("execute", VAULT, "--remote", "--command", sql, "--json"))[0]["results"]

def save(raw, tmp):
    digest = hashlib.sha256(raw).hexdigest()
    data = base64.b64encode(gzip.compress(raw, mtime=0)).decode()
    chunks = [data[i:i+40000] for i in range(0, len(data), 40000)]
    statements = [
        "CREATE TABLE IF NOT EXISTS snapshots (sha TEXT PRIMARY KEY, created INTEGER NOT NULL, parts INTEGER NOT NULL, bytes INTEGER NOT NULL);",
        "CREATE TABLE IF NOT EXISTS pieces (sha TEXT NOT NULL, pos INTEGER NOT NULL, content TEXT NOT NULL, PRIMARY KEY(sha,pos));",
    ]
    for i, part in enumerate(chunks):
        statements.append(f"INSERT OR IGNORE INTO pieces VALUES('{digest}',{i},'{part}');")
    statements.append(f"INSERT OR IGNORE INTO snapshots VALUES('{digest}',unixepoch(),{len(chunks)},{len(raw)});")
    path = tmp / "archive.sql"
    path.write_text("\n".join(statements))
    run("execute", VAULT, "--remote", "--file", str(path), "-y")
    return digest

def readback(digest):
    if not re.fullmatch("[0-9a-f]{64}", digest):
        raise SystemExit("Expected a full SHA-256 digest")
    meta = query(f"SELECT parts,bytes FROM snapshots WHERE sha='{digest}'")
    if not meta:
        raise SystemExit("Unknown snapshot")
    parts = []
    for i in range(0, meta[0]["parts"], 20):
        parts.extend(r["content"] for r in query(f"SELECT content FROM pieces WHERE sha='{digest}' AND pos>={i} ORDER BY pos LIMIT 20"))
    try:
        raw = gzip.decompress(base64.b64decode("".join(parts), validate=True))
    except (binascii.Error, EOFError, OSError, zlib.error):
        raise SystemExit("Damaged or incomplete archive") from None
    if len(parts)!=meta[0]["parts"] or len(raw)!=meta[0]["bytes"] or hashlib.sha256(raw).hexdigest()!=digest:
        raise SystemExit("Damaged or incomplete archive")
    return raw

def normalize(raw):
    # D1 dumps can interleave a child table's INSERTs with later parent definitions.
    tables, data, after = [], [], []
    statement = ""
    for line in raw.decode().splitlines(keepends=True):
        statement += line
        if not sqlite3.complete_statement(statement):
            continue
        text = statement.strip()
        statement = ""
        if text.startswith("CREATE TABLE "):
            tables.append(text)
        elif text.startswith("INSERT INTO ") or text in ('DELETE FROM sqlite_sequence;', 'DELETE FROM "sqlite_sequence";'):
            data.append(text)
        elif text.startswith(("CREATE INDEX ", "CREATE UNIQUE INDEX ", "CREATE VIEW ", "CREATE TRIGGER ")):
            after.append(text)
        elif not text.startswith("PRAGMA defer_foreign_keys"):
            raise SystemExit("Unexpected statement in dump")
    if statement.strip():
        raise SystemExit("Incomplete SQL")
    return "\n".join(["PRAGMA defer_foreign_keys=TRUE;", *tables, *data, *after])+"\n"

def signature(db):
    if db.execute("PRAGMA integrity_check").fetchall()!=[("ok",)] or db.execute("PRAGMA foreign_key_check").fetchall():
        raise SystemExit("Integrity check failed")
    schema = db.execute("SELECT type,name,sql FROM sqlite_schema ORDER BY type,name").fetchall()
    rows = {}
    for kind,name,_ in schema:
        if kind=="table":
            safe = name.replace('"','""')
            rows[name] = sorted(repr(tuple(r)) for r in db.execute(f'SELECT * FROM "{safe}"'))
    return schema,rows

def drill(raw, tmp, output):
    src = sqlite3.connect(":memory:")
    src.executescript(raw.decode())
    expected = signature(src)
    sql = normalize(raw)
    start = time.monotonic()
    db = sqlite3.connect(tmp / "isolated.sqlite")
    db.executescript("PRAGMA foreign_keys=ON;\nBEGIN;\n"+sql+"COMMIT;")
    if signature(db)!=expected:
        raise SystemExit("Restored schema or rows differ")
    stats = dict(zip(["paid","receipts","credits","access","net","mismatches"],db.execute("""
        SELECT count(*),(SELECT count(*) FROM receipts),
          (SELECT coalesce(sum(delta),0) FROM credit_log WHERE mode='live'),
          (SELECT count(*) FROM orders WHERE status='approved'),sum(i.received),
          sum(r.reference IS NULL OR i.user_id<>r.user_id OR i.base<>r.base OR i.gross<>r.gross OR
           (i.kind='product' AND (SELECT count(*) FROM orders WHERE source_ref=i.reference) <>
           (SELECT count(*) FROM invoice_items WHERE reference=i.reference)))
        FROM invoices i LEFT JOIN receipts r USING(reference) WHERE i.mode='live' AND i.state='paid'
    """).fetchone()))
    stats["ledger_mismatches"] = db.execute("""
        SELECT count(*) FROM invoices i
        WHERE i.mode='live' AND i.state IN ('paid','refunded') AND (
          (i.kind='topup' AND (NOT EXISTS (
             SELECT 1 FROM credit_log l WHERE l.reference=i.reference AND l.user_id=i.user_id
              AND l.mode=i.mode AND l.event='topup' AND l.delta=i.units)
            OR (SELECT coalesce(sum(delta),0) FROM credit_log l WHERE l.reference=i.reference
              AND l.user_id=i.user_id AND l.mode=i.mode) <>
              CASE WHEN i.state='refunded' THEN 0 ELSE i.units END))
          OR (i.method='credit' AND NOT EXISTS (
             SELECT 1 FROM credit_log l WHERE l.reference=i.reference AND l.user_id=i.user_id
              AND l.mode=i.mode AND l.event='spend' AND l.delta=-i.base))
        )
    """).fetchone()[0]
    if stats["ledger_mismatches"]:
        raise SystemExit("Review credit ledger consistency")
    if stats["mismatches"]:
        raise SystemExit("Review receipt and order consistency")
    if output:
        with open(output, "x") as f:
            f.write(sql)
    stats.update(tables=len(expected[1])-int("sqlite_sequence" in expected[1]), rows=sum(map(len,expected[1].values())),
                 triggers=sum(x[0]=="trigger" for x in expected[0]), restore_ms=round((time.monotonic()-start)*1000,1))
    print(json.dumps(stats))
    db.close()
    src.close()

def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser()
    parser.add_argument("action",choices=["snapshot","drill","list"])
    parser.add_argument("--sha")
    parser.add_argument("--output",help="New sensitive SQL file, never use a public folder")
    opts=parser.parse_args()
    if opts.action=="list":
        print(json.dumps(query("SELECT sha,datetime(created,'unixepoch') AS utc,bytes FROM snapshots ORDER BY created DESC")))
        return
    with tempfile.TemporaryDirectory() as tmp:
        tmp=pathlib.Path(tmp)
        if opts.action=="snapshot":
            path=tmp/"live.sql"
            run("export",LIVE,"--remote","--output",str(path),"-y")
            digest=save(path.read_bytes(),tmp)
            print("Snapshot",digest,flush=True)
        else:
            digest=opts.sha
            if not digest:
                parser.error("--sha required")
        raw=readback(digest)
        drill(raw,tmp,opts.output)
        print("Verified archive, schema, rows, integrity, foreign keys and ledger")
if __name__=="__main__":
    main()
