"""
ElderGuard extended features.

This module is deliberately additive: it never replaces the MVP code in
``server.py``.  It supplies:

  * safe, idempotent schema migrations for the new tables/columns;
  * medication schedule parsing and reminder generation;
  * appointment management and pre-appointment reminders;
  * medicine stock tracking and de-duplicated refill alerts;
  * per-user language and timezone preferences.

``server.py`` passes itself in via :func:`register_features`, which keeps this
module importable on its own (the standalone migration script uses it).
"""

from __future__ import annotations

import json
import math
import threading
import time
from datetime import date, datetime, time as dtime, timedelta, timezone
from functools import wraps

try:
    from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
except ImportError:  # pragma: no cover - Python < 3.9
    ZoneInfo = None

    class ZoneInfoNotFoundError(Exception):
        pass


from flask import Blueprint, g, request

LANGUAGES = ("en", "bn", "hi")
FREQUENCIES = ("once", "twice", "three", "custom")
NOTIFICATION_TYPES = ("in_app", "push", "alarm")
DAY_NAMES = {
    "mon": 0, "monday": 0,
    "tue": 1, "tues": 1, "tuesday": 1,
    "wed": 2, "wednesday": 2,
    "thu": 3, "thur": 3, "thurs": 3, "thursday": 3,
    "fri": 4, "friday": 4,
    "sat": 5, "saturday": 5,
    "sun": 6, "sunday": 6,
}
ALL_DAYS = "0,1,2,3,4,5,6"

core = None
app = None

bp = Blueprint("elderguard_features", __name__)


# ---------------------------------------------------------------------------
# Schema / migrations
# ---------------------------------------------------------------------------

FEATURE_SCHEMA = """
CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL,
    doctor_name TEXT NOT NULL,
    hospital TEXT NOT NULL DEFAULT '',
    appointment_at TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'upcoming'
        CHECK(status IN ('upcoming','completed','cancelled')),
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    reminder_24h_at TEXT,
    reminder_1h_at TEXT,
    completed_at TEXT,
    cancelled_at TEXT
);

CREATE TABLE IF NOT EXISTS medicine_stocks (
    id TEXT PRIMARY KEY,
    patient_id TEXT NOT NULL,
    medication_id TEXT,
    name TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 0,
    units_per_dose REAL NOT NULL DEFAULT 1,
    daily_consumption REAL NOT NULL DEFAULT 0,
    threshold REAL NOT NULL DEFAULT 0,
    refill_date TEXT,
    pharmacy_notes TEXT NOT NULL DEFAULT '',
    alert_state TEXT NOT NULL DEFAULT 'ok'
        CHECK(alert_state IN ('ok','low')),
    last_alert_at TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_dedup (
    key TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminder_jobs (
    key TEXT PRIMARY KEY,
    due_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_appt_patient ON appointments(patient_id, appointment_at);
CREATE INDEX IF NOT EXISTS idx_stock_patient ON medicine_stocks(patient_id);
CREATE INDEX IF NOT EXISTS idx_dedup_created ON notification_dedup(created_at);
CREATE INDEX IF NOT EXISTS idx_jobs_created ON reminder_jobs(created_at);
"""


def _ensure_column(conn, table: str, column: str, definition: str) -> None:
    cols = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})")}
    if cols and column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_feature_schema(conn) -> None:
    """Create new tables and add columns without touching existing rows."""
    conn.executescript(FEATURE_SCHEMA)
    _ensure_column(conn, "users", "language", "TEXT NOT NULL DEFAULT 'en'")
    _ensure_column(conn, "users", "timezone", "TEXT NOT NULL DEFAULT 'UTC'")
    _ensure_column(conn, "medications", "description", "TEXT NOT NULL DEFAULT ''")
    _ensure_column(conn, "medications", "start_date", "TEXT")
    _ensure_column(conn, "medications", "end_date", "TEXT")
    _ensure_column(conn, "medications", "duration_days", "INTEGER")
    _ensure_column(conn, "medications", "frequency", "TEXT NOT NULL DEFAULT 'once'")
    _ensure_column(conn, "medications", "times_json", "TEXT NOT NULL DEFAULT '[]'")
    _ensure_column(conn, "medications", "repeat_days", f"TEXT NOT NULL DEFAULT '{ALL_DAYS}'")
    _ensure_column(conn, "medications", "notification_type", "TEXT NOT NULL DEFAULT 'in_app'")
    _ensure_column(conn, "medications", "updated_at", "TEXT")

    # Existing medications had a single local time and no explicit plan.  They
    # remain once-daily, continuous, all-days medications after the migration.
    conn.execute(
        "UPDATE medications SET times_json='[]' WHERE times_json IS NULL OR times_json=''"
    )
    conn.execute(
        "UPDATE medications SET repeat_days=? WHERE repeat_days IS NULL OR repeat_days=''",
        (ALL_DAYS,),
    )
    conn.execute(
        "UPDATE medications SET frequency='once' WHERE frequency IS NULL OR frequency=''"
    )
    conn.execute(
        "UPDATE medications SET notification_type='in_app' "
        "WHERE notification_type IS NULL OR notification_type=''"
    )
    conn.execute(
        "UPDATE users SET language='en' WHERE language IS NULL OR language=''"
    )
    conn.execute(
        "UPDATE users SET timezone='UTC' WHERE timezone IS NULL OR timezone=''"
    )


# ---------------------------------------------------------------------------
# Small helpers (thin wrappers around the MVP helpers)
# ---------------------------------------------------------------------------


def register_features(flask_app, core_module) -> None:
    global core, app
    core = core_module
    app = flask_app
    flask_app.register_blueprint(bp)


def _fail(message, code=400):
    return core.fail(message, code)


def _ok(**kwargs):
    return core.ok(**kwargs)


def _login_required(fn):
    """Lazy decorator: decorators run at import, before ``core`` is injected."""
    @wraps(fn)
    def wrapped(*args, **kwargs):
        return core.login_required(fn)(*args, **kwargs)
    return wrapped


def utc_iso(dt: datetime | None = None) -> str:
    value = dt or datetime.now(timezone.utc)
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc).isoformat(timespec="seconds")


def parse_iso(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


# Browsers can report legacy IANA aliases (for example "Asia/Calcutta") that
# are not present in every Python tzdata build. Normalize the common ones so a
# valid user preference is not silently downgraded to UTC.
TZ_ALIASES = {
    "Asia/Calcutta": "Asia/Kolkata",
    "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Asia/Rangoon": "Asia/Yangon",
    "US/Eastern": "America/New_York",
    "US/Central": "America/Chicago",
    "US/Mountain": "America/Denver",
    "US/Pacific": "America/Los_Angeles",
}


def normalize_timezone(name: str | None) -> str:
    name = (name or "UTC").strip() or "UTC"
    name = TZ_ALIASES.get(name, name)
    if name in ("UTC", "Etc/UTC"):
        return "UTC"
    if ZoneInfo is None:
        return "UTC"
    try:
        ZoneInfo(name)
        return name
    except (ZoneInfoNotFoundError, ValueError, KeyError):
        return "UTC"


def get_zone(name: str | None):
    if ZoneInfo is None:
        return timezone.utc
    try:
        return ZoneInfo(normalize_timezone(name))
    except (ZoneInfoNotFoundError, ValueError, KeyError):
        return timezone.utc


def user_timezone(conn, user_id: str) -> str:
    row = conn.execute("SELECT timezone FROM users WHERE id=?", (user_id,)).fetchone()
    return (row["timezone"] if row and row["timezone"] else "UTC")


def local_date(dt: datetime, tz_name: str) -> date:
    return dt.astimezone(get_zone(tz_name)).date()


def local_to_utc(naive: datetime, tz_name: str) -> datetime:
    return naive.replace(tzinfo=get_zone(tz_name)).astimezone(timezone.utc)


def parse_day(value: str, field: str = "date") -> date:
    try:
        return datetime.strptime(str(value)[:10], "%Y-%m-%d").date()
    except (TypeError, ValueError):
        raise ValueError(f"{field} must use YYYY-MM-DD.")


def parse_hhmm(value, field: str = "time") -> str:
    text = core.text(value, 5)
    try:
        parsed = datetime.strptime(text, "%H:%M")
    except (TypeError, ValueError):
        raise ValueError(f"{field} must use HH:MM (24-hour), e.g. 09:30.")
    return parsed.strftime("%H:%M")


def _number(value, field: str, *, minimum=0.0, maximum=1_000_000.0, default=None):
    if value in (None, ""):
        if default is not None:
            return default
        raise ValueError(f"Missing required field: {field}")
    try:
        number = float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field} must be a number.")
    if not math.isfinite(number) or number < minimum or number > maximum:
        raise ValueError(f"{field} must be between {minimum:g} and {maximum:g}.")
    return round(number, 3)


def parse_repeat_days(value) -> str:
    if value in (None, "", [], "[]"):
        return ALL_DAYS
    if isinstance(value, str):
        raw = value.strip()
        if raw.startswith("["):
            try:
                value = json.loads(raw)
            except (TypeError, ValueError):
                raise ValueError("repeat_days must be a list of weekdays.")
        else:
            parts = [p.strip().lower() for p in raw.split(",") if p.strip()]
            days = set()
            for part in parts:
                if part.isdigit():
                    number = int(part)
                    if number < 0 or number > 6:
                        raise ValueError("repeat_days must contain numbers from 0 to 6.")
                    days.add(number)
                elif part in DAY_NAMES:
                    days.add(DAY_NAMES[part])
                else:
                    raise ValueError("repeat_days contains an unknown day name.")
            if not days:
                return ALL_DAYS
            return ",".join(str(d) for d in sorted(days))
    if not isinstance(value, (list, tuple)):
        raise ValueError("repeat_days must be a list of weekdays.")
    days = set()
    for item in value:
        if isinstance(item, str) and item.strip().lower() in DAY_NAMES:
            days.add(DAY_NAMES[item.strip().lower()])
        else:
            try:
                number = int(item)
            except (TypeError, ValueError):
                raise ValueError("repeat_days must contain numbers from 0 to 6.")
            if number < 0 or number > 6:
                raise ValueError("repeat_days must contain numbers from 0 to 6.")
            days.add(number)
    return ",".join(str(d) for d in sorted(days)) or ALL_DAYS


def parse_frequency(value) -> str:
    frequency = str(value or "once").strip().lower()
    if frequency not in FREQUENCIES:
        raise ValueError("Unknown reminder frequency.")
    return frequency


def parse_times(value, frequency: str, fallback_time: str) -> list[str]:
    fallback = parse_hhmm(fallback_time or "09:00")
    if frequency in ("once", "twice", "three"):
        count = {"once": 1, "twice": 2, "three": 3}[frequency]
        defaults = {1: ["09:00"], 2: ["09:00", "21:00"], 3: ["08:00", "14:00", "20:00"]}
        if value in (None, [], ""):
            return defaults[count] if fallback == "09:00" else [fallback]
        if isinstance(value, str):
            value = [value] if value.strip() else []
        if not isinstance(value, (list, tuple)):
            raise ValueError("reminder times must be a list.")
        times = [parse_hhmm(item, "reminder time") for item in value[:count]]
        if not times:
            times = defaults[count]
        times = sorted(set(times))
        while len(times) < count:
            times.append(defaults[count][len(times)])
        return times[:count]
    # custom frequency
    if isinstance(value, str):
        try:
            value = json.loads(value) if value.strip().startswith("[") else [value]
        except (TypeError, ValueError):
            raise ValueError("Custom reminder times must be a list of HH:MM values.")
    if not isinstance(value, (list, tuple)) or not value:
        raise ValueError("Custom frequency needs at least one reminder time.")
    if len(value) > 8:
        raise ValueError("A medication can have at most 8 reminder times per day.")
    times = sorted({parse_hhmm(item, "reminder time") for item in value})
    return times


# ---------------------------------------------------------------------------
# Medication plan helpers
# ---------------------------------------------------------------------------


def plan_dates(med, tz_name: str, start: date, end: date):
    """Yield active local dates in [start, end] for a medication."""
    try:
        start_date = parse_day(med["start_date"], "start_date") if med["start_date"] else None
    except ValueError:
        start_date = None
    end_date = None
    if med["end_date"]:
        try:
            end_date = parse_day(med["end_date"], "end_date")
        except ValueError:
            end_date = None
    if end_date is None and med["duration_days"]:
        try:
            duration = max(1, min(3650, int(med["duration_days"])))
            base = start_date or datetime.now().date()
            end_date = base + timedelta(days=duration - 1)
        except (TypeError, ValueError):
            end_date = None
    allowed = {int(x) for x in str(med["repeat_days"] or ALL_DAYS).split(",") if x.isdigit()}
    if not allowed:
        allowed = set(range(7))
    current = start
    while current <= end:
        if start_date and current < start_date:
            current += timedelta(days=1)
            continue
        if end_date and current > end_date:
            break
        if current.weekday() in allowed:
            yield current
        current += timedelta(days=1)


def medication_times(med) -> list[str]:
    raw = med["times_json"] or "[]"
    try:
        times = json.loads(raw) if isinstance(raw, str) else raw
    except (TypeError, ValueError):
        times = []
    if not times:
        times = [med["schedule_time"]] if med["schedule_time"] else []
    result = []
    for item in times:
        try:
            result.append(parse_hhmm(item))
        except ValueError:
            continue
    return sorted(set(result))


def due_datetimes(med, tz_name: str, start_utc: datetime, end_utc: datetime):
    """Yield UTC due times for a medication inside a UTC window."""
    local_start = start_utc.astimezone(get_zone(tz_name)).date()
    local_end = end_utc.astimezone(get_zone(tz_name)).date()
    times = medication_times(med)
    for day in plan_dates(med, tz_name, local_start, local_end):
        for hhmm in times:
            hour, minute = (int(x) for x in hhmm.split(":"))
            due = local_to_utc(datetime.combine(day, dtime(hour=hour, minute=minute)), tz_name)
            if start_utc <= due <= end_utc:
                yield due


def serialize_medication(conn, row, *, include_schedule=True) -> dict:
    item = core.row_dict(row)
    if item is None:
        return {}
    times = medication_times(item)
    item["reminder_times"] = times
    item["repeat_days"] = [int(x) for x in str(item.get("repeat_days") or ALL_DAYS).split(",") if x.isdigit()]
    item["is_continuous"] = not bool(item.get("end_date") or item.get("duration_days"))
    if include_schedule:
        event = None
        try:
            event = core.today_event(conn, item["id"])
        except AttributeError:
            today = datetime.now().strftime("%Y-%m-%d")
            event = conn.execute(
                "SELECT * FROM medication_events WHERE medication_id=? "
                "AND substr(due_at,1,10)=? ORDER BY created_at DESC LIMIT 1",
                (item["id"], today),
            ).fetchone()
        item["today_status"] = event["status"] if event else "scheduled"
        item["today_due_at"] = event["due_at"] if event else None
    return item


def build_medication(body: dict, patient_id: str, actor_id: str, *, existing=None) -> dict:
    """Validate medication input and return a full row dict."""
    name = body.get("name") if existing is None else body.get("name", existing["name"])
    if not core.text(name, 120):
        raise ValueError("Missing required field: name")
    fallback_time = body.get("schedule_time") or (existing["schedule_time"] if existing else "09:00")
    fallback_time = parse_hhmm(fallback_time or "09:00")
    frequency = parse_frequency(body.get("frequency", existing["frequency"] if existing else "once"))
    times_value = body.get("times", body.get("reminder_times", body.get("times_json")))
    if times_value is None and existing is not None:
        times = medication_times(existing)
    else:
        times = parse_times(times_value, frequency, fallback_time)
    repeat_days = parse_repeat_days(
        body.get("repeat_days", existing["repeat_days"] if existing else ALL_DAYS)
    )
    # Explicit nulls clear a previous fixed-duration plan. On update, only the
    # field actually supplied by the caller is changed.
    end_supplied = "end_date" in body
    duration_supplied = "duration_days" in body
    start_value = body.get("start_date", existing["start_date"] if existing else None)
    end_value = body.get("end_date") if end_supplied else (existing["end_date"] if existing else None)
    duration_value = (body.get("duration_days") if duration_supplied
                      else (existing["duration_days"] if existing else None))
    if duration_supplied and not end_supplied:
        end_value = None
    if end_supplied and not duration_supplied:
        duration_value = None
    start_date = parse_day(start_value, "start_date") if start_value else None
    end_date = parse_day(end_value, "end_date") if end_value else None
    duration = None
    if duration_value not in (None, ""):
        duration = int(_number(duration_value, "duration_days", minimum=1, maximum=3650))
    if end_date and duration:
        raise ValueError("Use either a fixed end date or a number of days, not both.")
    if start_date and end_date and end_date < start_date:
        raise ValueError("end_date cannot be earlier than start_date.")
    notification_type = str(
        body.get("notification_type", existing["notification_type"] if existing else "in_app") or "in_app"
    ).strip().lower()
    if notification_type not in NOTIFICATION_TYPES:
        raise ValueError("Unknown notification type.")

    schedule_time = times[0] if times else fallback_time
    return {
        "name": core.text(name, 120),
        "dose": core.text(body.get("dose", existing["dose"] if existing else ""), 60),
        "description": core.text(body.get("description", existing["description"] if existing else ""), 500),
        "condition": core.text(body.get("condition", existing["condition"] if existing else ""), 120),
        "schedule_time": schedule_time,
        "instructions": core.text(body.get("instructions", existing["instructions"] if existing else ""), 300),
        "frequency": frequency,
        "times_json": json.dumps(times),
        "repeat_days": repeat_days,
        "start_date": start_date.isoformat() if start_date else None,
        "end_date": end_date.isoformat() if end_date else None,
        "duration_days": duration,
        "notification_type": notification_type,
        "active": int(bool(body.get("active", existing["active"] if existing else 1))),
        "patient_id": patient_id,
        "created_by": actor_id,
        "updated_at": utc_iso(),
    }


def medication_summary(conn, med_id: str) -> dict:
    counts = {
        row["status"]: row["count"]
        for row in conn.execute(
            "SELECT status, COUNT(*) AS count FROM medication_events "
            "WHERE medication_id=? GROUP BY status", (med_id,)
        )
    }
    return {
        "taken": counts.get("taken", 0),
        "missed": counts.get("missed", 0),
        "pending": counts.get("pending", 0),
        "snoozed": counts.get("snoozed", 0),
    }


# ---------------------------------------------------------------------------
# Notification helpers
# ---------------------------------------------------------------------------


def notify(conn, user_id: str, kind: str, title: str, body: str,
           payload: dict | None = None, title_key: str | None = None,
           body_key: str | None = None, params: dict | None = None):
    data = dict(payload or {})
    if title_key or body_key:
        data["i18n"] = {
            "title_key": title_key,
            "body_key": body_key,
            "params": params or {},
        }
    return core.create_notification(conn, user_id, kind, title, body, data)


def claim(conn, key: str) -> bool:
    """Return True the first time a key is seen; stored rows dedupe later runs."""
    try:
        conn.execute(
            "INSERT INTO notification_dedup (key,created_at) VALUES (?,?)",
            (key, utc_iso()),
        )
        return True
    except Exception:  # sqlite3.IntegrityError, kept broad for test stubs
        return False


def emit(user_id: str, event_type: str, data: dict) -> None:
    if core is not None:
        core.emit(user_id, event_type, data)


def recipients_for(conn, patient_id: str) -> list[str]:
    """Patient plus approved caregivers allowed to manage medicines."""
    ids = {patient_id}
    for row in conn.execute(
        "SELECT caregiver_id FROM relationships WHERE patient_id=? AND status='active' "
        "AND can_manage_meds=1", (patient_id,)
    ):
        ids.add(row["caregiver_id"])
    return list(ids)


def notification_channel(conn, patient_id: str, notification_type: str) -> str:
    """Record attempted push/alarm delivery without claiming it was delivered."""
    channel = "in_app"
    if notification_type == "push":
        channel = "push_sandbox"
    elif notification_type == "alarm":
        channel = "alarm_local"
    if channel != "in_app":
        # deliveries.event_type is constrained to ('alert','sos') by the MVP
        # schema; reuse 'alert' with a stable synthetic event id.
        core.create_delivery(
            conn, "alert", f"reminder:{patient_id}:{notification_type}", channel,
            patient_id, f"{channel} reminder queued", "sandbox",
        )
    return channel


# ---------------------------------------------------------------------------
# Scheduled jobs
# ---------------------------------------------------------------------------


def run_medication_scheduler(conn, logger=None) -> list[tuple[list[str], dict, list[str]]]:
    """Create due medication events and notifications. Safe to call repeatedly."""
    now = datetime.now(timezone.utc)
    stale_cutoff = (now - timedelta(hours=2)).isoformat(timespec="seconds")
    conn.execute(
        "UPDATE medication_events SET status='missed' WHERE status='pending' AND due_at < ?",
        (stale_cutoff,),
    )
    out = []
    # A short backfill window catches a delayed/restarted worker without
    # flooding the history with a week of already-missed doses.
    start = now - timedelta(hours=26)
    meds = conn.execute("SELECT * FROM medications WHERE active=1").fetchall()
    for med in meds:
        tz_name = user_timezone(conn, med["patient_id"])
        for due in due_datetimes(med, tz_name, start, now):
            due_text = due.isoformat(timespec="seconds")
            job_key = f"med:{med['id']}:{due_text}"
            event_exists = conn.execute(
                "SELECT 1 FROM medication_events WHERE medication_id=? AND due_at=?",
                (med["id"], due_text),
            ).fetchone()
            legacy_exists = conn.execute(
                "SELECT 1 FROM medication_events WHERE medication_id=? AND due_at=?",
                (med["id"], due.isoformat(timespec="seconds").replace("+00:00", "")),
            ).fetchone()
            if event_exists or legacy_exists or not claim(conn, job_key):
                continue
            late = now - due > timedelta(hours=2)
            conn.execute(
                "INSERT INTO reminder_jobs (key,due_at,created_at) VALUES (?,?,?)",
                (job_key, due_text, utc_iso()),
            )
            conn.execute(
                "INSERT INTO medication_events "
                "(id,medication_id,patient_id,due_at,status,acknowledged_at,acknowledged_by,created_at) "
                "VALUES (?,?,?,?,?,NULL,NULL,?)",
                (
                    core.new_id("mev"), med["id"], med["patient_id"], due_text,
                    "missed" if late else "pending", utc_iso(),
                ),
            )
            core.add_log(
                conn, med["patient_id"], None,
                "med_missed" if late else "med_due",
                f"Dose {'missed' if late else 'due'}: {med['name']} at {due_text}.",
            )
            if late:
                continue
            notification_type = med["notification_type"] or "in_app"
            channel = notification_channel(conn, med["patient_id"], notification_type)
            payload = {
                "medication_id": med["id"],
                "name": med["name"],
                "dose": med["dose"],
                "due_at": due_text,
                "patient_id": med["patient_id"],
                "notification_type": notification_type,
                "channel": channel,
            }
            recipients = recipients_for(conn, med["patient_id"])
            note_ids = []
            for index, uid in enumerate(recipients):
                is_patient = uid == med["patient_id"]
                note = notify(
                    conn, uid, "medication_due",
                    "Time for your medicine" if is_patient else "Medication due",
                    f"{med['name']}{(' ' + med['dose']) if med['dose'] else ''} is due now.",
                    payload,
                    "notif_due_patient_title" if is_patient else "notif_due_caregiver_title",
                    "notif_due_body", {"name": med["name"], "dose": med["dose"]},
                )
                note_ids.append(note["id"])
            out.append((recipients, payload, note_ids))
    return out


def run_appointment_scheduler(conn, logger=None) -> list[dict]:
    """Send 24h/1h appointment reminders and close past appointments."""
    now = datetime.now(timezone.utc)
    events = []
    appointments = conn.execute(
        "SELECT * FROM appointments WHERE status='upcoming'"
    ).fetchall()
    for appt in appointments:
        when = parse_iso(appt["appointment_at"])
        if not when:
            continue
        if when + timedelta(hours=1) < now:
            conn.execute(
                "UPDATE appointments SET status='completed',completed_at=?,updated_at=? WHERE id=?",
                (utc_iso(), utc_iso(), appt["id"]),
            )
            events.append({"type": "APPOINTMENT_COMPLETED", "appointment_id": appt["id"],
                           "patient_id": appt["patient_id"]})
            continue
        for lead, column, key_suffix in ((24, "reminder_24h_at", "24h"), (1, "reminder_1h_at", "1h")):
            if when - timedelta(hours=lead) > now or appt[column]:
                continue
            key = f"appt:{appt['id']}:{key_suffix}"
            if not claim(conn, key):
                conn.execute(f"UPDATE appointments SET {column}=?,updated_at=? WHERE id=?",
                             (utc_iso(), utc_iso(), appt["id"]))
                continue
            payload = {
                "appointment_id": appt["id"],
                "patient_id": appt["patient_id"],
                "doctor_name": appt["doctor_name"],
                "hospital": appt["hospital"],
                "appointment_at": appt["appointment_at"],
                "lead_hours": lead,
            }
            for uid in recipients_for(conn, appt["patient_id"]):
                is_patient = uid == appt["patient_id"]
                notify(
                    conn, uid, "appointment_reminder",
                    "Appointment in 24 hours" if lead == 24 else "Appointment in 1 hour",
                    f"Appointment with {appt['doctor_name']} at {appt['hospital'] or 'clinic'}.",
                    payload,
                    "notif_appt_24_title" if lead == 24 else "notif_appt_1_title",
                    "notif_appt_body",
                    {"name": appt["doctor_name"], "hospital": appt["hospital"]},
                )
                emit(uid, "APPOINTMENT_REMINDER", payload)
            conn.execute(f"UPDATE appointments SET {column}=?,updated_at=? WHERE id=?",
                         (utc_iso(), utc_iso(), appt["id"]))
            events.append({"type": "APPOINTMENT_REMINDER", **payload})
    return events


def stock_projection(stock, tz_name: str, today: date | None = None) -> dict:
    today = today or datetime.now(timezone.utc).astimezone(get_zone(tz_name)).date()
    quantity = float(stock["quantity"] or 0)
    daily = float(stock["daily_consumption"] or 0)
    threshold = float(stock["threshold"] or 0)
    days_left = quantity / daily if daily > 0 else None
    run_out = (today + timedelta(days=max(0, int(days_left)))) if days_left is not None else None
    if stock["refill_date"]:
        try:
            refill = parse_day(stock["refill_date"], "refill_date")
            run_out = min(run_out, refill) if run_out else refill
        except ValueError:
            pass
    return {
        "days_left": round(days_left, 1) if days_left is not None else None,
        "run_out_date": run_out.isoformat() if run_out else None,
        "is_low": quantity <= threshold,
    }


def run_refill_scheduler(conn, logger=None) -> list[dict]:
    """Alert once when stock crosses the low threshold; reset after a refill."""
    now = datetime.now(timezone.utc)
    events = []
    stocks = conn.execute("SELECT * FROM medicine_stocks").fetchall()
    for stock in stocks:
        tz_name = user_timezone(conn, stock["patient_id"])
        projection = stock_projection(stock, tz_name)
        if projection["is_low"] and stock["alert_state"] != "low":
            key = f"refill:{stock['id']}:low"
            if claim(conn, key):
                payload = {
                    "stock_id": stock["id"],
                    "patient_id": stock["patient_id"],
                    "name": stock["name"],
                    "quantity": float(stock["quantity"]),
                    "threshold": float(stock["threshold"]),
                    "run_out_date": projection["run_out_date"],
                }
                for uid in recipients_for(conn, stock["patient_id"]):
                    notify(
                        conn, uid, "refill_alert",
                        "Medicine refill needed",
                        f"{stock['name']} is low ({stock['quantity']} left).",
                        payload,
                        "notif_refill_title", "notif_refill_body",
                        {"name": stock["name"], "quantity": stock["quantity"]},
                    )
                    emit(uid, "REFILL_ALERT", payload)
                events.append({"type": "REFILL_ALERT", **payload})
            conn.execute(
                "UPDATE medicine_stocks SET alert_state='low',last_alert_at=?,updated_at=? WHERE id=?",
                (utc_iso(), utc_iso(), stock["id"]),
            )
        elif not projection["is_low"] and stock["alert_state"] != "ok":
            conn.execute(
                "UPDATE medicine_stocks SET alert_state='ok',updated_at=? WHERE id=?",
                (utc_iso(), stock["id"]),
            )
            # A later drop below threshold is a new alert episode.
            conn.execute("DELETE FROM notification_dedup WHERE key=?",
                         (f"refill:{stock['id']}:low",))
    return events


def sync_stock_on_medication_taken(conn, med_id: str) -> list[dict]:
    """Decrement linked stock when a dose is marked taken."""
    events = []
    med = conn.execute("SELECT * FROM medications WHERE id=?", (med_id,)).fetchone()
    if not med:
        return events
    stocks = conn.execute(
        "SELECT * FROM medicine_stocks WHERE medication_id=? OR "
        "(medication_id IS NULL AND lower(name)=lower(?))",
        (med_id, med["name"]),
    ).fetchall()
    for stock in stocks:
        units = max(0.0, float(stock["units_per_dose"] or 1))
        quantity = max(0.0, float(stock["quantity"] or 0) - units)
        conn.execute(
            "UPDATE medicine_stocks SET quantity=?,updated_at=? WHERE id=?",
            (quantity, utc_iso(), stock["id"]),
        )
        events.extend(run_refill_scheduler(conn))
    return events


# ---------------------------------------------------------------------------
# API: preferences and medication extensions
# ---------------------------------------------------------------------------


@bp.get("/api/me/preferences")
@_login_required
def get_preferences():
    with core.db() as conn:
        row = conn.execute(
            "SELECT language,timezone FROM users WHERE id=?", (g.user["id"],)
        ).fetchone()
    return _ok(language=row["language"] or "en", timezone=row["timezone"] or "UTC")


@bp.put("/api/me/preferences")
@_login_required
def save_preferences():
    body = request.get_json(silent=True) or {}
    language = str(body.get("language") or "en").strip().lower()
    if language not in LANGUAGES:
        return _fail("Unsupported language. Choose en, bn or hi.")
    # Store a canonical IANA name so browser aliases such as Asia/Calcutta
    # keep the user's real local time instead of falling back to UTC.
    timezone_name = normalize_timezone(body.get("timezone"))
    with core.db() as conn:
        conn.execute(
            "UPDATE users SET language=?,timezone=? WHERE id=?",
            (language, timezone_name, g.user["id"]),
        )
    return _ok(language=language, timezone=timezone_name,
               message="Preferences saved.", message_key="success_preferences_saved")


@bp.put("/api/medications/<mid>")
@_login_required
def update_medication(mid):
    body = request.get_json(silent=True) or {}
    with core.db() as conn:
        row = conn.execute("SELECT * FROM medications WHERE id=?", (mid,)).fetchone()
        if not row:
            return _fail("Medication not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        try:
            values = build_medication(body, row["patient_id"], g.user["id"], existing=row)
        except ValueError as exc:
            return _fail(str(exc))
        conn.execute(
            "UPDATE medications SET name=:name,dose=:dose,description=:description,"
            "condition=:condition,schedule_time=:schedule_time,instructions=:instructions,"
            "frequency=:frequency,times_json=:times_json,repeat_days=:repeat_days,"
            "start_date=:start_date,end_date=:end_date,duration_days=:duration_days,"
            "notification_type=:notification_type,active=:active,updated_at=:updated_at "
            "WHERE id=:id",
            {**values, "id": mid},
        )
        item = serialize_medication(
            conn, conn.execute("SELECT * FROM medications WHERE id=?", (mid,)).fetchone()
        )
        core.add_log(conn, row["patient_id"], g.user["id"], "med_updated",
                     f"Medication '{values['name']}' updated.")
        pid = row["patient_id"]
    for uid in core.stakeholder_ids_conn(pid):
        emit(uid, "MEDICATIONS_UPDATED", {"patient_id": pid, "medication_id": mid})
    return _ok(medication=item, message="Medication updated.",
               message_key="success_medication_updated")


@bp.get("/api/patients/<pid>/medications/history")
@_login_required
def medication_history(pid):
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        rows = conn.execute(
            "SELECT e.*,m.name AS medication_name,m.dose AS medication_dose "
            "FROM medication_events e LEFT JOIN medications m ON m.id=e.medication_id "
            "WHERE e.patient_id=? ORDER BY e.due_at DESC LIMIT 100", (pid,)
        ).fetchall()
    return _ok(events=[core.row_dict(r) for r in rows])


@bp.delete("/api/medication-history/<eid>")
@_login_required
def delete_medication_history(eid):
    with core.db() as conn:
        row = conn.execute(
            "SELECT * FROM medication_events WHERE id=?", (eid,)
        ).fetchone()
        if not row:
            return _fail("History entry not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        conn.execute("DELETE FROM medication_events WHERE id=?", (eid,))
        core.add_log(
            conn, row["patient_id"], g.user["id"], "med_history_deleted",
            "Removed a medication history entry.",
        )
        for uid in recipients_for(conn, row["patient_id"]):
            emit(uid, "MEDICATIONS_UPDATED", {"patient_id": row["patient_id"]})
    return _ok(message="History entry removed.", message_key="success_history_deleted")


@bp.delete("/api/patients/<pid>/medications/history")
@_login_required
def clear_medication_history(pid):
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        count = conn.execute(
            "SELECT COUNT(*) AS n FROM medication_events WHERE patient_id=?", (pid,)
        ).fetchone()["n"]
        if not count:
            return _ok(message="No medication history to clear.",
                       message_key="success_history_cleared", cleared=0)
        conn.execute("DELETE FROM medication_events WHERE patient_id=?", (pid,))
        core.add_log(
            conn, pid, g.user["id"], "med_history_cleared",
            f"Cleared {count} medication history entries.",
        )
        for uid in recipients_for(conn, pid):
            emit(uid, "MEDICATIONS_UPDATED", {"patient_id": pid, "cleared": True})
    return _ok(message="Medication history cleared.",
               message_key="success_history_cleared", cleared=count)


@bp.get("/api/patients/<pid>/medications/upcoming")
@_login_required
def medication_upcoming(pid):
    limit = min(30, max(1, int(request.args.get("limit", 10))))
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        tz_name = user_timezone(conn, pid)
        now = datetime.now(timezone.utc)
        end = now + timedelta(days=45)
        items = []
        meds = conn.execute(
            "SELECT * FROM medications WHERE patient_id=? AND active=1", (pid,)
        ).fetchall()
        for med in meds:
            for due in due_datetimes(med, tz_name, now + timedelta(seconds=1), end):
                items.append({
                    "medication_id": med["id"],
                    "name": med["name"],
                    "dose": med["dose"],
                    "due_at": due.isoformat(timespec="seconds"),
                    "notification_type": med["notification_type"],
                })
        items.sort(key=lambda x: x["due_at"])
    return _ok(upcoming=items[:limit])


# ---------------------------------------------------------------------------
# API: appointments and calendar
# ---------------------------------------------------------------------------


def appointment_at_from_body(body, tz_name: str) -> str:
    iso_value = body.get("appointment_at")
    if iso_value:
        parsed = parse_iso(iso_value)
        if not parsed:
            raise ValueError("appointment_at must be a valid ISO date/time.")
        return utc_iso(parsed)
    date_value = body.get("appointment_date")
    time_value = body.get("appointment_time")
    if not date_value or not time_value:
        raise ValueError("Missing required field: appointment_date and appointment_time")
    day = parse_day(date_value, "appointment_date")
    hour, minute = (int(x) for x in parse_hhmm(time_value, "appointment_time").split(":"))
    return utc_iso(local_to_utc(datetime.combine(day, dtime(hour=hour, minute=minute)), tz_name))


def serialize_appointment(conn, row) -> dict:
    item = core.row_dict(row)
    if not item:
        return {}
    when = parse_iso(item["appointment_at"])
    tz_name = user_timezone(conn, item["patient_id"])
    if when:
        local = when.astimezone(get_zone(tz_name))
        item["local_date"] = local.date().isoformat()
        item["local_time"] = local.strftime("%H:%M")
    else:
        item["local_date"] = item["appointment_at"][:10]
        item["local_time"] = ""
    return item


@bp.get("/api/patients/<pid>/appointments")
@_login_required
def list_appointments(pid):
    status = request.args.get("status", "")
    if status and status not in ("upcoming", "completed", "cancelled"):
        return _fail("Unknown appointment status.")
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        sql = "SELECT * FROM appointments WHERE patient_id=?"
        params = [pid]
        if status:
            sql += " AND status=?"
            params.append(status)
        sql += " ORDER BY appointment_at ASC"
        rows = conn.execute(sql, params).fetchall()
        items = [serialize_appointment(conn, r) for r in rows]
    return _ok(appointments=items)


@bp.post("/api/patients/<pid>/appointments")
@_login_required
def create_appointment(pid):
    body = request.get_json(silent=True) or {}
    error = core.fields(body, ["doctor_name", "hospital"])
    if error:
        return _fail(error)
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        try:
            when = appointment_at_from_body(body, user_timezone(conn, pid))
        except ValueError as exc:
            return _fail(str(exc))
        if parse_iso(when) < datetime.now(timezone.utc) - timedelta(minutes=5):
            return _fail("Appointment time cannot be in the past.")
        appt = {
            "id": core.new_id("appt"),
            "patient_id": pid,
            "doctor_name": core.text(body["doctor_name"], 120),
            "hospital": core.text(body["hospital"], 160),
            "appointment_at": when,
            "reason": core.text(body.get("reason"), 300),
            "notes": core.text(body.get("notes"), 1000),
            "status": "upcoming",
            "created_by": g.user["id"],
            "created_at": utc_iso(),
            "updated_at": utc_iso(),
        }
        conn.execute(
            "INSERT INTO appointments (id,patient_id,doctor_name,hospital,appointment_at,"
            "reason,notes,status,created_by,created_at,updated_at) VALUES "
            "(:id,:patient_id,:doctor_name,:hospital,:appointment_at,:reason,:notes,"
            ":status,:created_by,:created_at,:updated_at)", appt,
        )
        core.add_log(conn, pid, g.user["id"], "appointment_added",
                     f"Appointment with {appt['doctor_name']} on {when}.")
        payload = {"appointment_id": appt["id"], "patient_id": pid,
                   "appointment_at": when, "doctor_name": appt["doctor_name"]}
        for uid in recipients_for(conn, pid):
            notify(conn, uid, "appointment_created", "Appointment scheduled",
                   f"Appointment with {appt['doctor_name']} at {appt['hospital']}.",
                   payload, "notif_appt_created_title", "notif_appt_created_body",
                   {"name": appt["doctor_name"], "hospital": appt["hospital"]})
            emit(uid, "APPOINTMENTS_UPDATED", payload)
        item = serialize_appointment(conn, conn.execute(
            "SELECT * FROM appointments WHERE id=?", (appt["id"],)).fetchone())
    return _ok(appointment=item, message="Appointment scheduled.",
               message_key="success_appointment_created")


def _load_appointment(conn, aid):
    return conn.execute("SELECT * FROM appointments WHERE id=?", (aid,)).fetchone()


@bp.get("/api/appointments/<aid>")
@_login_required
def get_appointment(aid):
    with core.db() as conn:
        row = _load_appointment(conn, aid)
        if not row:
            return _fail("Appointment not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        item = serialize_appointment(conn, row)
    return _ok(appointment=item)


@bp.put("/api/appointments/<aid>")
@_login_required
def update_appointment(aid):
    body = request.get_json(silent=True) or {}
    with core.db() as conn:
        row = _load_appointment(conn, aid)
        if not row:
            return _fail("Appointment not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        if row["status"] == "cancelled":
            return _fail("A cancelled appointment cannot be edited.")
        try:
            when = appointment_at_from_body(
                {**core.row_dict(row), **body}, user_timezone(conn, row["patient_id"])
            )
        except ValueError as exc:
            return _fail(str(exc))
        conn.execute(
            "UPDATE appointments SET doctor_name=?,hospital=?,appointment_at=?,reason=?,"
            "notes=?,updated_at=?,reminder_24h_at=NULL,reminder_1h_at=NULL WHERE id=?",
            (
                core.text(body.get("doctor_name", row["doctor_name"]), 120),
                core.text(body.get("hospital", row["hospital"]), 160),
                when,
                core.text(body.get("reason", row["reason"]), 300),
                core.text(body.get("notes", row["notes"]), 1000),
                utc_iso(), aid,
            ),
        )
        item = serialize_appointment(conn, _load_appointment(conn, aid))
        payload = {"appointment_id": aid, "patient_id": row["patient_id"]}
        for uid in recipients_for(conn, row["patient_id"]):
            emit(uid, "APPOINTMENTS_UPDATED", payload)
    return _ok(appointment=item, message="Appointment updated.",
               message_key="success_appointment_updated")


@bp.post("/api/appointments/<aid>/cancel")
@_login_required
def cancel_appointment(aid):
    with core.db() as conn:
        row = _load_appointment(conn, aid)
        if not row:
            return _fail("Appointment not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        if row["status"] == "cancelled":
            return _fail("Appointment is already cancelled.")
        conn.execute(
            "UPDATE appointments SET status='cancelled',cancelled_at=?,updated_at=? WHERE id=?",
            (utc_iso(), utc_iso(), aid),
        )
        payload = {"appointment_id": aid, "patient_id": row["patient_id"]}
        for uid in recipients_for(conn, row["patient_id"]):
            notify(conn, uid, "appointment_cancelled", "Appointment cancelled",
                   f"Appointment with {row['doctor_name']} was cancelled.", payload,
                   "notif_appt_cancelled_title", "notif_appt_cancelled_body",
                   {"name": row["doctor_name"]})
            emit(uid, "APPOINTMENTS_UPDATED", payload)
    return _ok(message="Appointment cancelled.", message_key="success_appointment_cancelled")


@bp.delete("/api/appointments/<aid>")
@_login_required
def delete_appointment(aid):
    with core.db() as conn:
        row = _load_appointment(conn, aid)
        if not row:
            return _fail("Appointment not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        conn.execute("DELETE FROM appointments WHERE id=?", (aid,))
        payload = {"appointment_id": aid, "patient_id": row["patient_id"]}
        for uid in recipients_for(conn, row["patient_id"]):
            emit(uid, "APPOINTMENTS_UPDATED", payload)
    return _ok(message="Appointment deleted.", message_key="success_appointment_deleted")


@bp.get("/api/patients/<pid>/calendar")
@_login_required
def calendar(pid):
    start_raw = request.args.get("start")
    end_raw = request.args.get("end")
    try:
        start = parse_day(start_raw, "start") if start_raw else datetime.now(timezone.utc).date().replace(day=1)
        end = parse_day(end_raw, "end") if end_raw else (start + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    except ValueError as exc:
        return _fail(str(exc))
    if end < start or (end - start).days > 62:
        return _fail("Calendar range must be between 1 and 62 days.")
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        tz_name = user_timezone(conn, pid)
        items = []
        for row in conn.execute(
            "SELECT * FROM appointments WHERE patient_id=? AND substr(appointment_at,1,10) "
            "BETWEEN ? AND ? ORDER BY appointment_at", (pid, start.isoformat(), end.isoformat())
        ):
            item = serialize_appointment(conn, row)
            items.append({
                "id": item["id"], "date": item["local_date"], "type": "appointment",
                "title": item["doctor_name"], "subtitle": item["hospital"],
                "status": item["status"], "time": item["local_time"],
                "details": item,
            })
        # Appointment dates are stored in UTC; scan local dates explicitly too.
        for row in conn.execute(
            "SELECT * FROM appointments WHERE patient_id=? AND status!='cancelled'", (pid,)
        ):
            item = serialize_appointment(conn, row)
            if start.isoformat() <= item["local_date"] <= end.isoformat():
                if not any(x["id"] == item["id"] for x in items):
                    items.append({
                        "id": item["id"], "date": item["local_date"], "type": "appointment",
                        "title": item["doctor_name"], "subtitle": item["hospital"],
                        "status": item["status"], "time": item["local_time"],
                        "details": item,
                    })
        for row in conn.execute(
            "SELECT * FROM medication_events WHERE patient_id=? AND substr(due_at,1,10) "
            "BETWEEN ? AND ?", (pid, start.isoformat(), end.isoformat())
        ):
            items.append({
                "id": row["id"], "date": str(row["due_at"])[:10], "type": "medication",
                "title": "Medication", "subtitle": "", "status": row["status"],
                "time": str(row["due_at"])[11:16], "details": core.row_dict(row),
            })
        window_start = local_to_utc(datetime.combine(start, dtime(0, 0)), tz_name)
        window_end = local_to_utc(datetime.combine(end, dtime(23, 59)), tz_name)
        for med in conn.execute("SELECT * FROM medications WHERE patient_id=? AND active=1", (pid,)):
            for due in due_datetimes(med, tz_name, window_start, window_end):
                day = due.astimezone(get_zone(tz_name)).date().isoformat()
                if not any(x["type"] == "medication" and x["date"] == day and
                           x["time"] == due.astimezone(get_zone(tz_name)).strftime("%H:%M") and
                           x["title"] == med["name"] for x in items):
                    items.append({
                        "id": f"plan-{med['id']}-{due.isoformat()}", "date": day,
                        "type": "medication", "title": med["name"], "subtitle": "",
                        "status": "scheduled",
                        "time": due.astimezone(get_zone(tz_name)).strftime("%H:%M"),
                        "details": {"medication_id": med["id"], "due_at": due.isoformat()},
                    })
        items.sort(key=lambda x: (x["date"], x["time"] or ""))
    return _ok(start=start.isoformat(), end=end.isoformat(), items=items)


# ---------------------------------------------------------------------------
# API: medicine stock
# ---------------------------------------------------------------------------


def serialize_stock(conn, row) -> dict:
    item = core.row_dict(row)
    if not item:
        return {}
    tz_name = user_timezone(conn, item["patient_id"])
    item.update(stock_projection(item, tz_name))
    return item


def _load_stock(conn, sid):
    return conn.execute("SELECT * FROM medicine_stocks WHERE id=?", (sid,)).fetchone()


@bp.get("/api/patients/<pid>/stock")
@_login_required
def list_stock(pid):
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        rows = conn.execute(
            "SELECT * FROM medicine_stocks WHERE patient_id=? ORDER BY "
            "CASE WHEN quantity<=threshold THEN 0 ELSE 1 END, name", (pid,)
        ).fetchall()
        items = [serialize_stock(conn, r) for r in rows]
    return _ok(stock=items, low_stock=[s for s in items if s["is_low"]])


@bp.post("/api/patients/<pid>/stock")
@_login_required
def create_stock(pid):
    body = request.get_json(silent=True) or {}
    error = core.fields(body, ["name"])
    if error:
        return _fail(error)
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        try:
            quantity = _number(body.get("quantity", 0), "quantity")
            threshold = _number(body.get("threshold", 0), "threshold")
            daily = _number(body.get("daily_consumption", 0), "daily_consumption")
            units = _number(body.get("units_per_dose", 1), "units_per_dose", minimum=0.001, default=1)
            refill_date = None
            if body.get("refill_date"):
                refill_date = parse_day(body["refill_date"], "refill_date").isoformat()
            medication_id = body.get("medication_id") or None
            if medication_id and not conn.execute(
                "SELECT 1 FROM medications WHERE id=? AND patient_id=?", (medication_id, pid)
            ).fetchone():
                raise ValueError("Linked medication was not found for this patient.")
        except ValueError as exc:
            return _fail(str(exc))
        row = {
            "id": core.new_id("stock"), "patient_id": pid,
            "medication_id": medication_id,
            "name": core.text(body["name"], 120),
            "quantity": quantity, "units_per_dose": units,
            "daily_consumption": daily, "threshold": threshold,
            "refill_date": refill_date,
            "pharmacy_notes": core.text(body.get("pharmacy_notes"), 500),
            "alert_state": "ok", "last_alert_at": None,
            "created_by": g.user["id"], "created_at": utc_iso(), "updated_at": utc_iso(),
        }
        conn.execute(
            "INSERT INTO medicine_stocks (id,patient_id,medication_id,name,quantity,units_per_dose,"
            "daily_consumption,threshold,refill_date,pharmacy_notes,alert_state,last_alert_at,"
            "created_by,created_at,updated_at) VALUES "
            "(:id,:patient_id,:medication_id,:name,:quantity,:units_per_dose,:daily_consumption,"
            ":threshold,:refill_date,:pharmacy_notes,:alert_state,:last_alert_at,:created_by,"
            ":created_at,:updated_at)", row,
        )
        core.add_log(conn, pid, g.user["id"], "stock_added", f"Stock tracked for {row['name']}.")
        events = run_refill_scheduler(conn)
        item = serialize_stock(conn, _load_stock(conn, row["id"]))
        for uid in recipients_for(conn, pid):
            emit(uid, "STOCK_UPDATED", {"stock_id": row["id"], "patient_id": pid})
    return _ok(stock=item, events=events, message="Stock entry added.",
               message_key="success_stock_created")


@bp.get("/api/stock/<sid>")
@_login_required
def get_stock(sid):
    with core.db() as conn:
        row = _load_stock(conn, sid)
        if not row:
            return _fail("Stock entry not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        item = serialize_stock(conn, row)
    return _ok(stock=item)


@bp.put("/api/stock/<sid>")
@_login_required
def update_stock(sid):
    body = request.get_json(silent=True) or {}
    with core.db() as conn:
        row = _load_stock(conn, sid)
        if not row:
            return _fail("Stock entry not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        try:
            quantity = _number(body.get("quantity", row["quantity"]), "quantity")
            threshold = _number(body.get("threshold", row["threshold"]), "threshold")
            daily = _number(body.get("daily_consumption", row["daily_consumption"]), "daily_consumption")
            units = _number(body.get("units_per_dose", row["units_per_dose"]),
                            "units_per_dose", minimum=0.001)
            refill_date = row["refill_date"]
            if "refill_date" in body:
                refill_date = (parse_day(body["refill_date"], "refill_date").isoformat()
                               if body.get("refill_date") else None)
            medication_id = body.get("medication_id", row["medication_id"]) or None
            if medication_id and not conn.execute(
                "SELECT 1 FROM medications WHERE id=? AND patient_id=?",
                (medication_id, row["patient_id"]),
            ).fetchone():
                raise ValueError("Linked medication was not found for this patient.")
        except ValueError as exc:
            return _fail(str(exc))
        conn.execute(
            "UPDATE medicine_stocks SET name=?,medication_id=?,quantity=?,units_per_dose=?,"
            "daily_consumption=?,threshold=?,refill_date=?,pharmacy_notes=?,updated_at=? WHERE id=?",
            (
                core.text(body.get("name", row["name"]), 120), medication_id, quantity, units,
                daily, threshold, refill_date,
                core.text(body.get("pharmacy_notes", row["pharmacy_notes"]), 500),
                utc_iso(), sid,
            ),
        )
        events = run_refill_scheduler(conn)
        item = serialize_stock(conn, _load_stock(conn, sid))
        for uid in recipients_for(conn, row["patient_id"]):
            emit(uid, "STOCK_UPDATED", {"stock_id": sid, "patient_id": row["patient_id"]})
    return _ok(stock=item, events=events, message="Stock updated.",
               message_key="success_stock_updated")


@bp.post("/api/stock/<sid>/update")
@_login_required
def refill_stock(sid):
    body = request.get_json(silent=True) or {}
    with core.db() as conn:
        row = _load_stock(conn, sid)
        if not row:
            return _fail("Stock entry not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        try:
            amount = _number(body.get("amount"), "amount", minimum=0)
            if not body.get("set_quantity") and amount <= 0:
                raise ValueError("Refill amount must be greater than zero.")
        except ValueError as exc:
            return _fail(str(exc))
        new_quantity = amount if body.get("set_quantity") else float(row["quantity"] or 0) + amount
        conn.execute(
            "UPDATE medicine_stocks SET quantity=?,pharmacy_notes=?,updated_at=? WHERE id=?",
            (
                round(new_quantity, 3),
                core.text(body.get("pharmacy_notes", row["pharmacy_notes"]), 500),
                utc_iso(), sid,
            ),
        )
        events = run_refill_scheduler(conn)
        core.add_log(conn, row["patient_id"], g.user["id"], "stock_refilled",
                     f"Stock updated for {row['name']} to {new_quantity}.")
        item = serialize_stock(conn, _load_stock(conn, sid))
        for uid in recipients_for(conn, row["patient_id"]):
            emit(uid, "STOCK_UPDATED", {"stock_id": sid, "patient_id": row["patient_id"]})
    return _ok(stock=item, events=events, message="Stock quantity updated.",
               message_key="success_stock_refilled")


@bp.delete("/api/stock/<sid>")
@_login_required
def delete_stock(sid):
    with core.db() as conn:
        row = _load_stock(conn, sid)
        if not row:
            return _fail("Stock entry not found.", 404)
        denied = core.access_or_403(conn, row["patient_id"], manage=True)
        if denied:
            return denied
        conn.execute("DELETE FROM medicine_stocks WHERE id=?", (sid,))
        for uid in recipients_for(conn, row["patient_id"]):
            emit(uid, "STOCK_UPDATED", {"stock_id": sid, "patient_id": row["patient_id"]})
    return _ok(message="Stock entry removed.", message_key="success_stock_deleted")


@bp.get("/api/patients/<pid>/summary")
@_login_required
def patient_summary(pid):
    with core.db() as conn:
        denied = core.access_or_403(conn, pid, manage=True)
        if denied:
            return denied
        now = datetime.now(timezone.utc)
        upcoming_count = 0
        for med in conn.execute("SELECT * FROM medications WHERE patient_id=? AND active=1", (pid,)):
            tz_name = user_timezone(conn, pid)
            upcoming_count += sum(1 for _ in due_datetimes(
                med, tz_name, now, now + timedelta(days=1)
            ))
        appt_count = conn.execute(
            "SELECT COUNT(*) FROM appointments WHERE patient_id=? AND status='upcoming' "
            "AND appointment_at>=?", (pid, utc_iso(now)),
        ).fetchone()[0]
        low_count = conn.execute(
            "SELECT COUNT(*) FROM medicine_stocks WHERE patient_id=? AND quantity<=threshold",
            (pid,),
        ).fetchone()[0]
    return _ok(upcoming_doses=upcoming_count, upcoming_appointments=appt_count, low_stock=low_count)
