"""Regression + feature tests for the ElderGuard extended feature pack.

Run with:  .\\.venv\\Scripts\\python.exe -m unittest discover -s tests -v
"""

from __future__ import annotations

import os
import shutil
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

# Isolated DB and no worker threads before importing the app.
os.environ["ELDERGUARD_DB"] = os.path.join(tempfile.gettempdir(), "elderguard-test-import.db")
os.environ["ELDERGUARD_NO_WORKERS"] = "1"

import features  # noqa: E402
import server  # noqa: E402


class FeatureTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="elderguard-test-")
        server.DB_FILE = os.path.join(self.tmp, "elderguard.db")
        server.init_db()
        server.app.config.update(TESTING=True)
        self.patient = self._register("patient", "Anita", "anita@example.com")
        self.caregiver = self._register("caregiver", "Ravi", "ravi@example.com")
        self.other = self._register("caregiver", "Neha", "neha@example.com")
        self._connect(self.caregiver)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    # ------------------------------------------------------------------ utils
    def _client(self):
        return server.app.test_client()

    def _register(self, role, name, email):
        client = self._client()
        res = client.post("/api/auth/register", json={
            "name": name, "email": email, "phone": "9999999999",
            "password": "secret123", "role": role, "city": "Kolkata"
        })
        self.assertEqual(res.status_code, 200, res.get_data(as_text=True))
        return {"client": client, "user": res.get_json()["user"]}

    def _connect(self, caregiver, can_manage=True):
        code = self.patient["client"].post("/api/family/invite").get_json()["code"]
        caregiver["client"].post("/api/family/request", json={"code": code})
        rows = self.patient["client"].get("/api/family/requests").get_json()["relationships"]
        row = next(r for r in rows if r["caregiver_id"] == caregiver["user"]["id"])
        self.patient["client"].post(
            f"/api/family/{row['id']}/approve",
            json={"can_manage_meds": can_manage, "can_view_health": True},
        )

    @property
    def pid(self):
        return self.patient["user"]["id"]

    def _notifications(self, account):
        return account["client"].get("/api/notifications").get_json()["notifications"]

    def _count_notifications(self, account, kind):
        return sum(1 for n in self._notifications(account) if n["type"] == kind)

    # ------------------------------------------------------------- medications
    def test_medication_full_crud_and_duration(self):
        res = self.caregiver["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={
                "name": "Metformin", "dose": "500mg", "description": "Blood sugar",
                "schedule_time": "08:00", "frequency": "twice",
                "times": ["08:00", "20:00"], "repeat_days": ["mon", "wed", "fri"],
                "end_date": (datetime.now(timezone.utc).date() + timedelta(days=10)).isoformat(),
                "notification_type": "alarm",
            },
        )
        self.assertEqual(res.status_code, 200, res.get_data(as_text=True))
        med = res.get_json()["medication"]
        self.assertEqual(med["frequency"], "twice")
        self.assertEqual(med["reminder_times"], ["08:00", "20:00"])
        self.assertEqual(med["repeat_days"], [0, 2, 4])
        self.assertEqual(med["notification_type"], "alarm")
        self.assertFalse(med["is_continuous"])

        listed = self.patient["client"].get(f"/api/patients/{self.pid}/medications").get_json()
        self.assertEqual(len(listed["medications"]), 1)

        updated = self.patient["client"].put(
            f"/api/medications/{med['id']}",
            json={"name": "Metformin XR", "frequency": "once", "times": ["09:15"],
                  "duration_days": 30, "active": 1},
        )
        self.assertEqual(updated.status_code, 200, updated.get_data(as_text=True))
        body = updated.get_json()["medication"]
        self.assertEqual(body["name"], "Metformin XR")
        self.assertEqual(body["reminder_times"], ["09:15"])
        self.assertEqual(body["duration_days"], 30)
        self.assertIsNone(body["end_date"])

        history = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/history").get_json()
        self.assertIn("events", history)
        upcoming = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/upcoming?limit=5").get_json()
        self.assertLessEqual(len(upcoming["upcoming"]), 5)

        deleted = self.caregiver["client"].delete(f"/api/medications/{med['id']}")
        self.assertEqual(deleted.status_code, 200)
        listed = self.patient["client"].get(f"/api/patients/{self.pid}/medications").get_json()
        self.assertEqual(listed["medications"], [])

    def test_delete_medication_history_entry(self):
        med_res = self.patient["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={"name": "Vitamin D", "dose": "1 capsule", "schedule_time": "09:00"},
        )
        med_id = med_res.get_json()["medication"]["id"]
        self.patient["client"].post(
            f"/api/medications/{med_id}/acknowledge", json={"action": "taken"})
        events = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/history").get_json()["events"]
        self.assertTrue(events)
        event_id = events[0]["id"]

        denied = self.other["client"].delete(f"/api/medication-history/{event_id}")
        self.assertEqual(denied.status_code, 403)

        deleted = self.patient["client"].delete(f"/api/medication-history/{event_id}")
        self.assertEqual(deleted.status_code, 200)
        remaining = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/history").get_json()["events"]
        self.assertFalse(any(row["id"] == event_id for row in remaining))

    def test_clear_medication_history(self):
        for name in ("Vitamin A", "Vitamin B"):
            med_res = self.patient["client"].post(
                f"/api/patients/{self.pid}/medications",
                json={"name": name, "dose": "1 capsule", "schedule_time": "09:00"},
            )
            med_id = med_res.get_json()["medication"]["id"]
            self.patient["client"].post(
                f"/api/medications/{med_id}/acknowledge", json={"action": "taken"}
            )
        events = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/history").get_json()["events"]
        self.assertGreaterEqual(len(events), 2)

        denied = self.other["client"].delete(
            f"/api/patients/{self.pid}/medications/history")
        self.assertEqual(denied.status_code, 403)

        cleared = self.patient["client"].delete(
            f"/api/patients/{self.pid}/medications/history")
        self.assertEqual(cleared.status_code, 200, cleared.get_data(as_text=True))
        body = cleared.get_json()
        self.assertEqual(body["message_key"], "success_history_cleared")
        self.assertGreaterEqual(body["cleared"], 2)
        remaining = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/history").get_json()["events"]
        self.assertEqual(remaining, [])
        meds = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications").get_json()["medications"]
        self.assertEqual(len(meds), 2)

        # An authorized caregiver can clear a later episode too.
        self.patient["client"].post(
            f"/api/medications/{meds[0]['id']}/acknowledge", json={"action": "taken"}
        )
        recleared = self.caregiver["client"].delete(
            f"/api/patients/{self.pid}/medications/history")
        self.assertEqual(recleared.status_code, 200)

    def test_emergency_contact_verification(self):
        added = self.patient["client"].post(
            f"/api/patients/{self.pid}/emergency-contacts",
            json={"name": "Rita Sharma", "phone": "8888888888", "relation": "Sister"},
        )
        self.assertEqual(added.status_code, 200, added.get_data(as_text=True))
        cid = added.get_json()["contact"]["id"]
        contacts = self.patient["client"].get(
            f"/api/patients/{self.pid}/emergency-contacts").get_json()["contacts"]
        self.assertFalse(next(c for c in contacts if c["id"] == cid)["verified"])

        denied = self.other["client"].post(f"/api/emergency-contacts/{cid}/verify")
        self.assertEqual(denied.status_code, 403)

        verified = self.patient["client"].post(f"/api/emergency-contacts/{cid}/verify")
        self.assertEqual(verified.status_code, 200, verified.get_data(as_text=True))
        self.assertEqual(verified.get_json()["message_key"], "success_contact_verified")
        contacts = self.patient["client"].get(
            f"/api/patients/{self.pid}/emergency-contacts").get_json()["contacts"]
        self.assertTrue(next(c for c in contacts if c["id"] == cid)["verified"])

    def test_clear_caregiver_sos_and_activity(self):
        sos = self.patient["client"].post(
            f"/api/patients/{self.pid}/sos", json={"notes": "Need help"})
        self.assertEqual(sos.status_code, 200, sos.get_data(as_text=True))
        self.assertTrue(self.patient["client"].get(
            f"/api/patients/{self.pid}/sos").get_json()["sos_events"])

        denied = self.other["client"].delete(f"/api/patients/{self.pid}/sos")
        self.assertEqual(denied.status_code, 403)
        cleared = self.caregiver["client"].delete(f"/api/patients/{self.pid}/sos")
        self.assertEqual(cleared.status_code, 200, cleared.get_data(as_text=True))
        self.assertEqual(cleared.get_json()["message_key"], "success_requests_cleared")
        self.assertEqual(self.patient["client"].get(
            f"/api/patients/{self.pid}/sos").get_json()["sos_events"], [])

        activity = self.patient["client"].get(
            f"/api/patients/{self.pid}/activity").get_json()["activity"]
        self.assertTrue(activity)
        denied = self.other["client"].delete(f"/api/patients/{self.pid}/activity")
        self.assertEqual(denied.status_code, 403)
        cleared = self.caregiver["client"].delete(f"/api/patients/{self.pid}/activity")
        self.assertEqual(cleared.status_code, 200, cleared.get_data(as_text=True))
        self.assertEqual(cleared.get_json()["message_key"], "success_activity_cleared")
        self.assertEqual(self.patient["client"].get(
            f"/api/patients/{self.pid}/activity").get_json()["activity"], [])

    def test_medication_scheduler_dedupe_stop_and_missed(self):
        now = datetime.now(timezone.utc)
        soon = (now - timedelta(minutes=1)).strftime("%H:%M")
        res = self.patient["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={"name": "Aspirin", "dose": "75mg", "schedule_time": soon,
                  "start_date": datetime.now(timezone.utc).date().isoformat(), "frequency": "once"},
        )
        med_id = res.get_json()["medication"]["id"]

        with server.db() as conn:
            first = features.run_medication_scheduler(conn)
            features.run_medication_scheduler(conn)
            events = conn.execute(
                "SELECT * FROM medication_events WHERE medication_id=?", (med_id,)
            ).fetchall()
        self.assertEqual(len(events), 1)
        self.assertEqual(len(first), 1)

        before = self._count_notifications(self.patient, "medication_due")
        with server.db() as conn:
            features.run_medication_scheduler(conn)
        self.assertEqual(self._count_notifications(self.patient, "medication_due"), before)

        # Deactivated medication must not produce any more events.
        self.patient["client"].put(f"/api/medications/{med_id}", json={"active": False})
        with server.db() as conn:
            features.run_medication_scheduler(conn)
            count = conn.execute(
                "SELECT COUNT(*) FROM medication_events WHERE medication_id=?", (med_id,)
            ).fetchone()[0]
        self.assertEqual(count, 1)

    def test_fixed_duration_end_stops_reminders(self):
        yesterday = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
        res = self.patient["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={"name": "Short course", "schedule_time": "12:00",
                  "end_date": yesterday, "frequency": "once"},
        )
        med = res.get_json()["medication"]
        self.assertFalse(med["is_continuous"])
        with server.db() as conn:
            features.run_medication_scheduler(conn)
            rows = conn.execute(
                "SELECT due_at FROM medication_events WHERE medication_id=?", (med["id"],)
            ).fetchall()
        # Backfill may record already-missed doses, but nothing after the end date.
        self.assertTrue(all(str(r["due_at"])[:10] <= yesterday for r in rows))
        upcoming = self.patient["client"].get(
            f"/api/patients/{self.pid}/medications/upcoming").get_json()["upcoming"]
        self.assertEqual(upcoming, [])

    # ------------------------------------------------------------- appointments
    def test_appointments_crud_calendar_and_permissions(self):
        when = datetime.now(timezone.utc) + timedelta(days=2)
        res = self.patient["client"].post(
            f"/api/patients/{self.pid}/appointments",
            json={
                "doctor_name": "Dr. Rao", "hospital": "City Clinic",
                "appointment_date": when.date().isoformat(),
                "appointment_time": when.strftime("%H:%M"),
                "appointment_at": when.isoformat(),
                "reason": "Check-up", "notes": "Bring reports",
            },
        )
        self.assertEqual(res.status_code, 200, res.get_data(as_text=True))
        appt = res.get_json()["appointment"]
        self.assertEqual(appt["status"], "upcoming")
        self.assertEqual(appt["reason"], "Check-up")

        appts = self.caregiver["client"].get(
            f"/api/patients/{self.pid}/appointments").get_json()["appointments"]
        self.assertEqual(len(appts), 1)
        self.assertEqual(appts[0]["doctor_name"], "Dr. Rao")

        updated = self.patient["client"].put(
            f"/api/appointments/{appt['id']}",
            json={"doctor_name": "Dr. Sen", "hospital": "City Clinic",
                  "appointment_at": (when + timedelta(hours=1)).isoformat()},
        )
        self.assertEqual(updated.status_code, 200, updated.get_data(as_text=True))
        self.assertEqual(updated.get_json()["appointment"]["doctor_name"], "Dr. Sen")

        day = updated.get_json()["appointment"]["local_date"]
        calendar = self.patient["client"].get(
            f"/api/patients/{self.pid}/calendar?start={day}&end={day}").get_json()
        self.assertTrue(any(x["type"] == "appointment" for x in calendar["items"]))

        # Unauthorized caregiver cannot see or change another patient's data.
        denied = self.other["client"].get(f"/api/patients/{self.pid}/appointments")
        self.assertEqual(denied.status_code, 403)

        cancelled = self.patient["client"].post(
            f"/api/appointments/{appt['id']}/cancel", json={})
        self.assertEqual(cancelled.status_code, 200)
        listed = self.patient["client"].get(
            f"/api/patients/{self.pid}/appointments?status=cancelled").get_json()
        self.assertEqual(len(listed["appointments"]), 1)

    def test_appointment_reminders_are_sent_once(self):
        when = datetime.now(timezone.utc) + timedelta(hours=23)
        res = self.patient["client"].post(
            f"/api/patients/{self.pid}/appointments",
            json={"doctor_name": "Dr. Rao", "hospital": "Clinic",
                  "appointment_at": when.isoformat()},
        )
        appt_id = res.get_json()["appointment"]["id"]
        with server.db() as conn:
            events = features.run_appointment_scheduler(conn)
            features.run_appointment_scheduler(conn)
        self.assertTrue(any(e["type"] == "APPOINTMENT_REMINDER" for e in events))
        self.assertEqual(self._count_notifications(self.patient, "appointment_reminder"), 1)
        with server.db() as conn:
            row = conn.execute(
                "SELECT reminder_24h_at FROM appointments WHERE id=?", (appt_id,)
            ).fetchone()
        self.assertIsNotNone(row["reminder_24h_at"])

    # -------------------------------------------------------------------- stock
    def test_stock_refill_alerts_and_sync(self):
        med_res = self.patient["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={"name": "Vitamin D", "dose": "1 tablet", "schedule_time": "09:00"},
        )
        med_id = med_res.get_json()["medication"]["id"]
        res = self.patient["client"].post(
            f"/api/patients/{self.pid}/stock",
            json={
                "name": "Vitamin D", "medication_id": med_id, "quantity": 2,
                "units_per_dose": 1, "daily_consumption": 1, "threshold": 5,
                "pharmacy_notes": "Local pharmacy",
            },
        )
        self.assertEqual(res.status_code, 200, res.get_data(as_text=True))
        body = res.get_json()
        stock = body["stock"]
        self.assertTrue(stock["is_low"])
        self.assertEqual(stock["days_left"], 2.0)
        self.assertTrue(any(e.get("type") == "REFILL_ALERT" for e in body.get("events", [])))
        self.assertEqual(self._count_notifications(self.caregiver, "refill_alert"), 1)

        with server.db() as conn:
            features.run_refill_scheduler(conn)
        self.assertEqual(self._count_notifications(self.caregiver, "refill_alert"), 1)

        refill = self.patient["client"].post(
            f"/api/stock/{stock['id']}/update", json={"amount": 20})
        self.assertEqual(refill.status_code, 200)
        self.assertFalse(refill.get_json()["stock"]["is_low"])

        self.patient["client"].post(
            f"/api/stock/{stock['id']}/update", json={"amount": 2, "set_quantity": True})
        self.assertEqual(self._count_notifications(self.caregiver, "refill_alert"), 2)

        # Taking a linked dose decrements stock.
        self.patient["client"].post(
            f"/api/medications/{med_id}/acknowledge", json={"action": "taken"})
        current = self.patient["client"].get(
            f"/api/patients/{self.pid}/stock").get_json()["stock"][0]
        self.assertEqual(current["quantity"], 1.0)

    def test_refill_validation_and_taken_is_idempotent(self):
        med_res = self.patient["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={"name": "Iron", "dose": "1 tablet", "schedule_time": "08:00"},
        )
        med_id = med_res.get_json()["medication"]["id"]
        stock_res = self.patient["client"].post(
            f"/api/patients/{self.pid}/stock",
            json={
                "name": "Iron", "medication_id": med_id, "quantity": 10,
                "units_per_dose": 1, "daily_consumption": 1, "threshold": 5,
            },
        )
        stock_id = stock_res.get_json()["stock"]["id"]

        zero = self.patient["client"].post(
            f"/api/stock/{stock_id}/update", json={"amount": 0})
        self.assertEqual(zero.status_code, 400)

        def quantity():
            rows = self.patient["client"].get(
                f"/api/patients/{self.pid}/stock").get_json()["stock"]
            return next(row["quantity"] for row in rows if row["id"] == stock_id)

        self.patient["client"].post(
            f"/api/medications/{med_id}/acknowledge", json={"action": "taken"})
        self.assertEqual(quantity(), 9.0)
        self.patient["client"].post(
            f"/api/medications/{med_id}/acknowledge", json={"action": "taken"})
        self.assertEqual(quantity(), 9.0)

        refill = self.patient["client"].post(
            f"/api/stock/{stock_id}/update", json={"amount": 4})
        self.assertEqual(refill.status_code, 200)
        self.assertEqual(quantity(), 13.0)

    # ------------------------------------------------------------------ language
    def test_language_preferences_persist(self):
        res = self.patient["client"].put(
            "/api/me/preferences", json={"language": "bn", "timezone": "Asia/Kolkata"})
        self.assertEqual(res.status_code, 200)
        prefs = self.patient["client"].get("/api/me/preferences").get_json()
        self.assertEqual(prefs["language"], "bn")
        self.assertEqual(prefs["timezone"], "Asia/Kolkata")

        # Browser IANA aliases are canonicalized instead of falling back to UTC.
        alias = self.patient["client"].put(
            "/api/me/preferences", json={"language": "bn", "timezone": "Asia/Calcutta"})
        self.assertEqual(alias.get_json()["timezone"], "Asia/Kolkata")
        self.assertEqual(features.normalize_timezone("Not/AZone"), "UTC")

        me = self.patient["client"].get("/api/auth/me").get_json()["user"]
        self.assertEqual(me["language"], "bn")

        # Re-login with a fresh session and confirm the preference survives.
        fresh = self._client()
        login = fresh.post("/api/auth/login", json={
            "email": "anita@example.com", "password": "secret123"})
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.get_json()["user"]["language"], "bn")

        bad = self.patient["client"].put(
            "/api/me/preferences", json={"language": "fr"})
        self.assertEqual(bad.status_code, 400)

    # ---------------------------------------------------------------- migration
    def test_migration_preserves_existing_data(self):
        legacy = os.path.join(self.tmp, "legacy.db")
        import sqlite3
        conn = sqlite3.connect(legacy)
        conn.executescript("""
            CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL,
              email TEXT NOT NULL UNIQUE, phone TEXT NOT NULL,
              password_hash TEXT NOT NULL, role TEXT NOT NULL, city TEXT NOT NULL DEFAULT '',
              lat REAL, lng REAL, facility_id TEXT, created_at TEXT NOT NULL);
            CREATE TABLE medications (id TEXT PRIMARY KEY, patient_id TEXT NOT NULL,
              name TEXT NOT NULL, dose TEXT NOT NULL DEFAULT '', condition TEXT NOT NULL DEFAULT '',
              schedule_time TEXT NOT NULL, instructions TEXT NOT NULL DEFAULT '',
              created_by TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
              created_at TEXT NOT NULL);
            CREATE TABLE relationships (id TEXT PRIMARY KEY, patient_id TEXT NOT NULL,
              caregiver_id TEXT NOT NULL, status TEXT NOT NULL,
              can_manage_meds INTEGER NOT NULL DEFAULT 1,
              can_view_health INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
            CREATE TABLE notification_dedup (key TEXT PRIMARY KEY, created_at TEXT NOT NULL);
            CREATE TABLE reminder_jobs (key TEXT PRIMARY KEY, due_at TEXT NOT NULL,
              created_at TEXT NOT NULL);
        """)
        conn.execute(
            "INSERT INTO users VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            ("old-user", "Old Patient", "old@example.com", "123", "hash", "patient",
             "Delhi", None, None, None, "2024-01-01T00:00:00"),
        )
        conn.execute(
            "INSERT INTO medications VALUES (?,?,?,?,?,?,?,?,?,?)",
            ("old-med", "old-user", "Old Medicine", "10mg", "", "09:00", "",
             "old-user", 1, "2024-01-01T00:00:00"),
        )
        conn.commit()
        conn.row_factory = sqlite3.Row
        features.init_feature_schema(conn)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM users").fetchone()[0], 1)
        med = conn.execute("SELECT * FROM medications WHERE id='old-med'").fetchone()
        self.assertEqual(med["frequency"], "once")
        self.assertEqual(med["repeat_days"], "0,1,2,3,4,5,6")
        self.assertEqual(med["notification_type"], "in_app")
        user = conn.execute("SELECT language FROM users WHERE id='old-user'").fetchone()
        self.assertEqual(user["language"], "en")
        conn.close()

    # ------------------------------------------------------------ existing MVP
    def test_existing_features_still_work(self):
        res = self.patient["client"].post(
            f"/api/patients/{self.pid}/alerts",
            json={"alert_type": "medicine", "message": "Take your medicine"})
        self.assertEqual(res.status_code, 200, res.get_data(as_text=True))
        self.assertTrue(self._count_notifications(self.patient, "alert") >= 1)

        med = self.patient["client"].post(
            f"/api/patients/{self.pid}/medications",
            json={"name": "Old style med", "dose": "1", "schedule_time": "09:00"},
        ).get_json()["medication"]
        ack = self.patient["client"].post(
            f"/api/medications/{med['id']}/acknowledge", json={"action": "taken"})
        self.assertEqual(ack.status_code, 200)
        self.assertEqual(ack.get_json()["result"]["status"], "taken")
        self.assertEqual(self.patient["client"].get("/api/events").status_code, 200)


if __name__ == "__main__":
    unittest.main(verbosity=2)
