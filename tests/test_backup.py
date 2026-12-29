"""Local recovery tests. No Wrangler, external calls, or production records."""
import contextlib
import hashlib
import io
import json
import pathlib
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

from scripts import backup


def example_dump():
    with contextlib.closing(sqlite3.connect(":memory:")) as db:
        db.execute("PRAGMA foreign_keys=ON")
        for path in sorted(pathlib.Path("migrations").glob("*.sql")):
            db.executescript(path.read_text())
        db.executescript("""
          INSERT INTO users(id,google_sub,email,name,created_at,last_login)
            VALUES('u','local','demo@example.invalid','Local',1,1);
          INSERT INTO invoices(reference,user_id,mode,request_key,intent,kind,method,channel,
            base,units,gross,trx,label,state,created_at,updated_at,received,fee)
            VALUES('MT-1','u','live','k','','topup','paymenku','qris',
              1000,1050,1000,'demo','Local','pending',1,1,793,207);
          UPDATE invoices SET state='paid' WHERE reference='MT-1';
        """)
        # As in a D1 export, credit_log and its rows precede invoices.
        dump = list(db.iterdump())[1:-1]
        return ("PRAGMA defer_foreign_keys=TRUE;\n" + "\n".join(dump) + "\n").encode()


class RecoveryTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.tmp = pathlib.Path(folder.name)
        self.raw = example_dump()

    def test_recovery_preserves_rows_and_does_not_replay_receipt(self):
        output = self.tmp / "restored.sql"
        report = io.StringIO()
        with contextlib.redirect_stdout(report):
            backup.drill(self.raw, self.tmp, output)
        stats = json.loads(report.getvalue())
        self.assertEqual([stats[k] for k in ("paid","receipts","credits","net","mismatches")],
                         [1,1,1050,793,0])
        with contextlib.closing(sqlite3.connect(":memory:")) as db:
            db.executescript("PRAGMA foreign_keys=ON; BEGIN;\n"+output.read_text()+"COMMIT;")
            self.assertEqual(db.execute("PRAGMA foreign_key_check").fetchall(), [])
            self.assertEqual(db.execute("SELECT count(*) FROM mail_queue").fetchone(), (1,))
            db.execute("UPDATE invoices SET state='refunded' WHERE reference='MT-1'")
            self.assertEqual(db.execute("SELECT sum(delta) FROM credit_log").fetchone(), (0,))

    def test_corrupt_record_is_not_written_to_restore_file(self):
        target = self.tmp / "rejected.sql"
        with self.assertRaisesRegex(SystemExit, "consistency"):
            backup.drill(self.raw.replace(b"1000,1000,1050,1,NULL,'[]'", b"1000,999,1050,1,NULL,'[]'"), self.tmp, target)
        self.assertFalse(target.exists())

    def test_missing_credit_entry_blocks_restore_file(self):
        target = self.tmp / "incomplete.sql"
        raw = b"".join(line for line in self.raw.splitlines(keepends=True)
                       if not line.startswith(b'INSERT INTO "credit_log"'))
        with self.assertRaisesRegex(SystemExit, "ledger consistency"):
            backup.drill(raw, self.tmp, target)
        self.assertFalse(target.exists())

    def test_archive_roundtrip_and_tamper_detection(self):
        with contextlib.closing(sqlite3.connect(":memory:")) as vault:
            vault.row_factory = sqlite3.Row
            def execute(*args):
                self.assertEqual(args[:3], ("execute",backup.VAULT,"--remote"))
                vault.executescript(pathlib.Path(args[4]).read_text())
            with patch.object(backup,"run",execute), patch.object(backup,"query",lambda sql: vault.execute(sql).fetchall()):
                digest = backup.save(self.raw, self.tmp)
                self.assertEqual(digest,hashlib.sha256(self.raw).hexdigest())
                self.assertEqual(backup.readback(digest),self.raw)
                vault.execute("UPDATE pieces SET content='invalid' WHERE pos=0")
                with self.assertRaisesRegex(SystemExit,"Damaged"):
                    backup.readback(digest)


if __name__ == "__main__":
    unittest.main()
