# ElderGuard — Care Beyond Distance

A **simple, role-based prototype** for remote family care:

1. Remote medication schedules that stay in sync.
2. One-tap instant family alerts.
3. SOS with live location shared with approved contacts and participating facilities.
4. A caregiver dashboard for medicines, alerts and emergency status.
5. Enhanced medication plans (frequency, exact times, repeat days and duration).
6. Doctor appointments with a month calendar and 24-hour/1-hour reminders.
7. Medicine stock tracking with low-supply refill alerts.
8. English, Bengali and Hindi UI with a persisted language/time-zone preference.

This MVP is a deliberate simplification of the earlier hackathon demo. It removes
the confusing triple-screen presentation, hardcoded patient data, simulated
ambulance dispatch and fake lock screen. The extended feature pack was built on
`feature/medication-appointments-stock-i18n` on top of the existing `features`
branch, without replacing the original MVP endpoints.

---

## Quick start

```powershell
# From the project folder
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe server.py
```

Open <http://localhost:5000>.

Tailwind CSS is bundled at `static/tailwind.js`, so the dashboard works offline or when a CDN is blocked. A minimal `.hidden` fallback keeps screens switching correctly even if that file is missing.

### Configuration

| Environment variable | Default | Purpose |
|---|---|---|
| `ELDERGUARD_DB` | `data/elderguard.db` | Use a different SQLite file (useful for tests or a clean demo). |
| `ELDERGUARD_NO_WORKERS` | unset | Set to `1` to disable background scheduler/delivery threads (tests, single-process debugging). |
| `PORT` | `5000` | Port used by `python server.py`. |

On Windows, `tzdata` is installed by `requirements.txt` so IANA names such as
`Asia/Kolkata` resolve correctly. Browser aliases such as `Asia/Calcutta` are
canonicalized by the server before being stored.

### Try it quickly

1. Click **Create account** and register a patient, then a caregiver.
2. Use the patient's **Family access** card to generate an invite code and approve the caregiver's request.
3. Use the new **Medicines** tab to add a full schedule (times, repeat days and duration), the **Appointments** tab to book a doctor visit, and the **Medicine stock** tab to add a refill entry. The patient and approved caregiver see shared records.
4. Try an instant alert. The patient account receives a notification and a toast/sound cue while its page is open.
5. Register a provider account with a facility name to activate that facility's request desk. Trigger an SOS from the patient account; the request appears in the provider's **Incoming emergency requests** list.
6. Choose **English**, **বাংলা** or **हिन्दी** in the header. The choice is saved to the account and restored after logout/login.
7. To start clean with the default database, delete `data/elderguard.db` and restart the server. For tests, set `ELDERGUARD_DB` to a temporary path instead.

There are no demo accounts. Creating a provider account activates an in-app request desk for the named facility. This is prototype-level participation only; no ambulance service or external dispatch API is connected.

There are **no latitude/longitude fields in signup**. When an SOS is triggered, the app asks the browser for your location. If permission is denied or unavailable, the SOS is still sent and simply shows "Location not shared". Coordinates are used only to label a request as nearby; registered facility desks still receive the request record.

---

## How the MVP works

### Roles

- **Patient** — sees large medicine buttons, incoming alerts, SOS, medical ID, emergency contacts, family-access requests, and a notification inbox.
- **Caregiver** — selects an approved patient, adds medicines, sends instant alerts, watches emergency status, and manages a profile.
- **Provider** — registered to a facility request desk; sees incoming SOS requests, facility details, and request counts, and may acknowledge or decline them.

Every role has a **View / Edit profile** dialog in the header. Name, phone and city are editable; email and role are fixed after signup. Patients also have a separate **Medical ID** editor for blood group, allergies, conditions, doctor details and SOS sharing consent.

### Consent model

A caregiver cannot see or change anything until:

1. patient creates an invite code (`POST /api/family/invite`);
2. caregiver submits it (`POST /api/family/request`);
3. patient approves and chooses permissions (`POST /api/family/<id>/approve`).

Permissions are stored per relationship (`can_manage_meds`, `can_view_health`) and
checked on every patient-scoped endpoint.

#### How to use the patient invitation code (step by step)

1. **Patient signs in** and opens the **🔗 Family access** card.
2. Click **Generate invite code**. A short code appears (valid for 24 hours).
3. **Share that code** with the caregiver by WhatsApp/SMS/in person.
4. **Caregiver signs in** and opens the **👨‍👩‍👧 Family connection** card.
5. Type the code into **Enter patient's invite code** and click **Request**.
6. **Patient** sees the request in the same **Family access** card and clicks **Allow medicines** (or **Decline**).
7. Once approved, the patient appears in the caregiver's patient selector and the caregiver can add medicines and send alerts.

You do **not** type the code anywhere else. The patient *creates* it; the caregiver *enters* it; the patient *approves* it.

### Medicine reminders

- Schedules are stored in `medications`.
- When a caregiver adds a medicine, a persistent notification is stored for the patient and a toast/sound cue is pushed over SSE while the patient page is open.
- A background worker creates a `medication_events` row when a dose becomes due and stores another notification for the patient and approved caregivers.
- The patient taps **Taken** or **Snooze**. Snooze creates a new event 10 minutes later.
- Doses older than two hours are marked `missed`.
- Caregivers see the same status immediately over SSE.
- Browser audio and desktop notifications only work while the page is open and has been interacted with.

### Enhanced medication plans

The **Medicines** tab extends the original schedule without breaking old records:

- frequency: once, twice, three times daily or custom exact times;
- repeat on selected weekdays (all days by default);
- continuous use, a fixed end date, or a number of days;
- optional description/purpose, instructions and notification type
  (in-app, push where supported, alarm/sound where supported);
- edit, delete, upcoming-dose preview and medication history; patients and
  authorized caregivers can remove one entry or clear the whole history.

The scheduler backfills a short window, marks missed doses, respects the plan's
start/end dates and repeat days, and uses a deduplication table so a restarted
process does not create duplicate notifications. Snoozed doses keep the
original 10-minute behaviour.

### Appointments and calendar

- Add, edit, cancel and delete doctor appointments with hospital/clinic, date,
  time, reason and notes.
- Times are stored in UTC and displayed in the user's saved IANA time zone.
- A complete month grid in the top-bar Calendar dropdown combines appointments
  with due medication history, including adjacent-month dates and a localized
  full month/date label. Select a day to see its items; no separate calendar page.
- Background jobs create one 24-hour reminder and one 1-hour reminder per
  appointment; completed/cancelled appointments stop future reminders.

### Medicine stock and refill alerts

- Each stock entry has quantity, units per dose, daily consumption, threshold,
  optional refill date and pharmacy notes, and may be linked to a medication.
- **Record refill** adds stock; edit can set an exact quantity. Taking a linked
  dose decrements the quantity automatically.
- Low stock raises one persistent refill alert for the patient and stakeholders.
  It appears as a page-level banner, an in-app toast, a chime and a desktop
  notification when the page is open. Restocking above the threshold clears the
  episode so a later drop alerts again.

### Languages and time zone

Translations are centralized in `static/i18n.js`. Only interface strings are
translated; medicine names, appointment notes and other user-entered content are
never rewritten. The selected language is stored on the user record via
`PUT /api/me/preferences`, so it survives logout/login in addition to the local
browser value. The browser's IANA time zone is saved with it and controls how
appointment and medication times are displayed, and Calendar month/date labels
follow the selected language. SOS speaks the localized sending prompt immediately
when the hold completes, then the localized sent confirmation. Speech uses a
Bengali (`bn-BD`) or Hindi (`hi-IN`) browser voice when available; devices without
an installed voice for that language fall back to the browser's default voice.

### Instant alerts

Types: Take Your Medicine, Please Check Your Phone, Health Check-In,
Emergency: Contact Me Immediately, and Custom. Every alert records delivery rows
so acknowledgement is visible instead of assumed.

### Notification inbox

The bell in the header opens a persistent inbox for medicine additions, due doses,
family alerts and SOS requests. Items stay unread until opened or marked read.
SSE adds an immediate toast and sound cue on top of the stored record; no push
notification is claimed when the browser is closed.

### SOS

- Requires a **2-second hold** in the UI plus a **60-second server cooldown** to reduce accidental triggers.
- Browser geolocation is used when available; otherwise the saved profile location is used and labelled as such.
- Every registered facility desk receives a request record. Matching facility/patient city or a distance within 25 km is added to the delivery label; it does not restrict the in-app inbox.
- Unverified emergency contacts are marked failed. Contact channels are records, not sent messages.
- A worker escalates unacknowledged SOS requests after three minutes.
- Providers may **acknowledge** or report **unable**. The UI never says "ambulance dispatched".
- The request detail view shares the patient's name, phone and city with authorized caregivers/providers. The patient's Medical ID is shown on the caregiver family card and the provider request card. Medical details (blood group, allergies, conditions, doctor) are included only when the patient enables **Share in SOS**; otherwise the screen says they were not shared.

---

## Honest limitations (important for judging)

These cannot be fixed reliably in a plain browser and are intentionally documented:

1. **Background audio** — Web Audio only plays while the page is open and has been interacted with. A locked phone or closed tab cannot be guaranteed to ring. Production needs a native app with Firebase Cloud Messaging / high-priority push and OS-level alarm behaviour.
2. **True lock-screen button** — browsers cannot place a persistent button on the OS lock screen. Use Android/iOS shortcuts, widgets or a native app for that.
3. **SMS / real emergency services** — contact channels are recorded, not sent. Provider facilities receive an in-app request desk only; no partner dispatch API is connected.
4. **End-to-end encryption** — data is protected at rest in SQLite and in transit if deployed over HTTPS, but this prototype does not implement E2E encryption for medical records.
5. **Delivery confirmation** — in-app delivery is confirmed when the browser receives SSE. Push/SMS confirmation needs a real provider.
6. **Push/alarm choices** — selecting **push** or **alarm** records a delivery row so the workflow can be demonstrated. It does not register a device with FCM or guarantee a native alarm; only in-app notification and sound while the page is open are real.

Do not present the prototype as dispatching ambulances or guaranteeing locked-device alarms.

---

## Tests

Run the automated suite with an isolated temporary database (no worker threads):

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

`tests/test_features.py` covers enhanced medication CRUD and duration rules,
scheduler dedupe/missed doses, appointment CRUD/calendar/reminders, stock
calculations/refill dedupe/dose sync, language and time-zone persistence,
migration of a legacy database with existing rows, permissions, and the original
MVP alert/medication/events endpoints.

A migration check against a copy of `data/elderguard.db` verified that existing
users, medications, events and notifications are preserved while the new tables
and columns are added. The original database is never mutated by the test suite.

---

## Suggested next improvements

1. Move to Flutter/React Native + FCM for reliable background notifications.
2. Replace SQLite with PostgreSQL/Firestore and add database-level row security.
3. Add real invite verification (SMS/OTP) for emergency contacts.
4. Sign a data-sharing agreement with participating facilities before enabling any external dispatch integration.
5. Add audit-log export and consent revocation.

---

## API overview

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Accounts and sessions |
| GET | `/api/auth/me` | Current user |
| GET/PUT | `/api/me/profile` | View/edit account profile (all roles) |
| GET/PUT | `/api/me/preferences` | Language and IANA time-zone preference |
| GET | `/api/notifications` | Persistent notification inbox |
| POST | `/api/notifications/<id>/read`, `/api/notifications/read-all` | Mark notifications read |
| POST | `/api/family/invite` | Patient creates invite code |
| POST | `/api/family/request` | Caregiver requests access |
| GET/POST | `/api/family/requests`, `/api/family/<id>/approve` | Consent workflow |
| POST | `/api/emergency-contacts/<cid>/verify` | Verify an emergency contact |
| GET | `/api/family/patients` | Caregiver's approved patients |
| GET/POST/PUT | `/api/patients/<pid>/profile`, `/emergency-contacts`, `/medications`, `/alerts`, `/sos`, `/activity` | Patient-scoped data |
| POST | `/api/medications/<id>/acknowledge` | Taken / snooze (also decrements linked stock) |
| PUT/DELETE | `/api/medications/<id>` | Edit / deactivate an enhanced medication plan |
| GET | `/api/patients/<pid>/medications/upcoming`, `/medications/history` | Upcoming doses and due-dose history |
| DELETE | `/api/medication-history/<id>` | Remove one medication history entry |
| DELETE | `/api/patients/<pid>/medications/history` | Clear all medication history for a patient |
| GET/POST | `/api/patients/<pid>/appointments` | Doctor appointments |
| PUT | `/api/appointments/<id>` | Edit an appointment |
| POST | `/api/appointments/<id>/cancel` | Cancel an appointment |
| DELETE | `/api/appointments/<id>` | Delete an appointment |
| GET | `/api/patients/<pid>/calendar` | Month calendar (appointments + medication history) |
| GET/POST | `/api/patients/<pid>/stock` | Medicine stock entries |
| PUT | `/api/stock/<id>` | Edit stock details, including an exact quantity |
| POST | `/api/stock/<id>/update` | Record a refill (`amount` adds; `set_quantity` sets an exact amount) |
| DELETE | `/api/stock/<id>` | Remove a stock entry |
| POST | `/api/alerts/<id>/acknowledge` | Alert acknowledgement |
| DELETE | `/api/patients/<pid>/sos` | Clear emergency requests (authorized caregiver/patient) |
| DELETE | `/api/patients/<pid>/activity` | Clear recent activity (authorized caregiver/patient) |
| POST | `/api/sos/<id>/acknowledge`, `/respond`, `/resolve` | Emergency status updates |
| GET | `/api/provider/requests` | Facility inbox |
| GET | `/api/events` | Authenticated per-user SSE |

Full details are in `server.py`. The old `README (2).md` is kept for reference but
describes the previous demo, not this simplified MVP.
