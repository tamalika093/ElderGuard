/*
 * ElderGuard extended UI: enhanced medications, appointments, calendar,
 * medicine stock and language selection.
 *
 * This file plugs into the existing index.html app instead of replacing it.
 * It reuses the global state, api(), render(), refresh() and showToast()
 * helpers from the inline script.
 */
(function () {
  'use strict';

  const I = window.ElderGuardI18n;
  const t = (key, params) => I.t(key, params);
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const F = {
    tab: 'overview',
    appointments: [], stock: [], upcoming: [], history: [], calendar: [],
    summary: {}, calendarMonth: new Date(), selectedDate: null,
    medTimes: ['09:00'], editingMedId: null, editingApptId: null,
    editingStockId: null, sse: null, refreshTimer: null, built: false,
    languageApplied: false, refillBannerDismissed: false
  };

  const DAYS = [
    ['sun', 0], ['mon', 1], ['tue', 2], ['wed', 3],
    ['thu', 4], ['fri', 5], ['sat', 6]
  ];

  function currentRole() { return state && state.user ? state.user.role : null; }
  function pid() {
    if (!state || !state.user) return null;
    return currentRole() === 'patient' ? state.user.id : state.selectedPatientId;
  }
  function canManage() {
    if (!state || !state.user) return false;
    if (currentRole() === 'patient') return true;
    if (currentRole() !== 'caregiver') return false;
    const row = (state.patients || []).find(p => p.id === pid());
    return !row || row.can_manage_meds !== 0;
  }
  function dateKey(d) {
    const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function monthBounds(d) {
    const first = new Date(d.getFullYear(), d.getMonth(), 1);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return [dateKey(first), dateKey(last)];
  }
  function displayLocale() {
    const lang = window.ElderGuardI18n ? ElderGuardI18n.current : 'en';
    return lang === 'bn' ? 'bn-BD' : lang === 'hi' ? 'hi-IN' : 'en-US';
  }
  function dateFromKey(key) {
    const [year, month, day] = String(key || '').split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }
  function formatDate(value) {
    if (!value) return '';
    try { return new Date(value).toLocaleDateString(); } catch (_) { return value; }
  }
  function messageOf(data) {
    return data && data.message_key ? t(data.message_key) : (data && data.message) || t('success');
  }

  async function apiFeature(path, options) {
    return api(path, options);
  }

  // -------------------------------------------------------------------------
  // UI shell construction
  // -------------------------------------------------------------------------

  function injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .eg-tabs { display:flex; gap:.4rem; overflow-x:auto; padding:.45rem; margin-bottom:1.15rem;
        background:rgba(255,255,255,.9); border:1px solid var(--line); border-radius:16px;
        box-shadow:0 8px 24px rgba(23,36,59,.05); }
      @media (min-width: 881px) { .eg-tabs { display:none; } }
      .eg-tab { flex:0 0 auto; padding:.55rem 1rem; border-radius:12px; font-weight:800;
        font-size:.86rem; color:var(--muted); background:transparent; border:1px solid transparent; }
      .eg-tab.active { color:var(--brand-dark); background:#eff6ff; border-color:#bfdbfe; }
      .eg-grid { display:grid; gap:1.15rem; }
      @media (min-width: 900px) { .eg-grid.two { grid-template-columns: minmax(0,1.1fr) minmax(0,.9fr); } }
      .eg-day { min-height:5.4rem; border:1px solid var(--line); border-radius:14px; padding:.55rem;
        background:#fff; text-align:left; font-size:.8rem; transition:transform .15s, border-color .15s, box-shadow .15s; }
      .eg-day:hover { border-color:#93c5fd; transform:translateY(-1px); box-shadow:0 8px 18px rgba(23,36,59,.06); }
      .eg-day.selected { border-color:var(--brand-bright); box-shadow:inset 0 0 0 2px rgba(59,130,246,.18); }
      .eg-day.outside { opacity:.55; background:#f8fafc; }
      .calendar-dropdown .eg-day { min-height:2.7rem; padding:.3rem; }
      .eg-dot { display:inline-block; width:.5rem; height:.5rem; border-radius:9999px; margin-right:.22rem; }
      .eg-empty { padding:1rem; border:1px dashed #cbd5e1; border-radius:14px;
        background:linear-gradient(180deg,#f8fafc,#fff); color:var(--muted); font-size:.88rem; }
      .eg-list-item { border:1px solid #e6edf3; border-radius:16px; padding:14px;
        background:linear-gradient(180deg,#ffffff,#fbfdff); }
      .eg-form-section { border:1px solid #e6edf3; border-radius:16px; padding:14px;
        background:linear-gradient(180deg,#f8fafc,#ffffff); }
      .eg-label { display:block; font-size:.74rem; font-weight:800; color:var(--muted);
        margin-bottom:.3rem; text-transform:uppercase; letter-spacing:.04em; }
      .eg-inline { display:flex; flex-wrap:wrap; gap:.45rem; }
      .eg-check { display:inline-flex; align-items:center; gap:.32rem; padding:.4rem .6rem;
        border:1px solid var(--line); border-radius:10px; font-size:.8rem; background:#fff; }
      .eg-date-badge { min-width:56px; text-align:center; border-radius:14px; padding:.5rem .35rem;
        background:#eef2ff; border:1px solid #c7d2fe; color:#4338ca; }
      .eg-danger { color:#e11d48; } .eg-success { color:var(--brand-dark); }
      .eg-mono { font-variant-numeric:tabular-nums; }`;
    document.head.appendChild(style);
  }

  function languageSelectorHtml() {
    const options = I.languages.map(l =>
      `<option value="${l.code}" ${I.current === l.code ? 'selected' : ''}>${l.label}</option>`
    ).join('');
    return `<label class="hidden sm:block text-[11px] font-extrabold text-slate-500" for="eg-language">
      ${esc(t('language'))}</label>
      <select id="eg-language" onchange="egChangeLanguage(event)" aria-label="${esc(t('language'))}"
        class="bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-700">
        ${options}
      </select>`;
  }

  function tabsHtml() {
    const tabs = [
      ['overview', 'overview'], ['medicines', 'medicines'],
      ['appointments', 'appointments'], ['stock', 'stock']
    ];
    return `<nav id="eg-feature-tabs" class="eg-tabs hidden" aria-label="${esc(t('overview'))}">
      ${tabs.map(([key, label]) => `
        <button type="button" class="eg-tab ${F.tab === key ? 'active' : ''}"
          data-eg-tab="${key}" onclick="egTab('${key}')">
           <span data-i18n="${label}">${esc(t(label))}</span>
        </button>`).join('')}
    </nav>`;
  }

  function medFormHtml() {
    const dayChecks = DAYS.map(([key, num]) => `
      <label class="eg-check"><input type="checkbox" name="day" value="${num}" checked />
        ${esc(t(key))}</label>`).join('');
    return `
      <form id="eg-med-form" onsubmit="egSaveMed(event)" class="space-y-3 eg-grid two">
        <div class="space-y-2">
          <div><label class="eg-label">${esc(t('med_name'))}</label>
            <input name="name" class="field" data-no-i18n required /></div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="eg-label">${esc(t('dosage'))}</label>
              <input name="dose" class="field" data-no-i18n /></div>
            <div><label class="eg-label">${esc(t('start_date'))}</label>
              <input name="start_date" type="date" class="field" data-no-i18n /></div>
          </div>
          <div><label class="eg-label">${esc(t('description'))}</label>
            <input name="description" class="field" data-no-i18n /></div>
          <div><label class="eg-label">${esc(t('condition'))}</label>
            <input name="condition" class="field" data-no-i18n /></div>
          <div><label class="eg-label">${esc(t('reminder_frequency'))}</label>
            <select name="frequency" id="eg-med-frequency" class="field" onchange="egFrequencyChanged()">
              <option value="once">${esc(t('once_daily'))}</option>
              <option value="twice">${esc(t('twice_daily'))}</option>
              <option value="three">${esc(t('three_daily'))}</option>
              <option value="custom">${esc(t('custom_frequency'))}</option>
            </select></div>
          <div><label class="eg-label">${esc(t('reminder_times'))}</label>
            <div id="eg-med-times" class="space-y-2"></div>
            <button type="button" onclick="egAddTime()" class="text-blue-700 text-sm font-bold mt-1">
              + ${esc(t('add_time'))}</button>
            <p class="text-[11px] text-slate-500">${esc(t('reminder_times_help'))}</p></div>
          <div><label class="eg-label">${esc(t('repeat_days'))}</label>
            <div class="eg-inline">${dayChecks}</div>
            <p class="text-[11px] text-slate-500">${esc(t('repeat_help'))}</p></div>
        </div>
        <div class="space-y-2">
          <div><label class="eg-label">${esc(t('duration_type'))}</label>
            <select name="duration_type" id="eg-med-duration" class="field" onchange="egDurationChanged()">
              <option value="continuous">${esc(t('continuous'))}</option>
              <option value="end_date">${esc(t('fixed_duration'))}</option>
              <option value="days">${esc(t('duration_days'))}</option>
            </select></div>
          <div id="eg-med-end-wrap" class="hidden"><label class="eg-label">${esc(t('end_date'))}</label>
            <input name="end_date" type="date" class="field" data-no-i18n /></div>
          <div id="eg-med-days-wrap" class="hidden"><label class="eg-label">${esc(t('duration_days'))}</label>
            <input name="duration_days" type="number" min="1" max="3650" class="field" value="30" /></div>
          <div><label class="eg-label">${esc(t('notification_type'))}</label>
            <select name="notification_type" class="field">
              <option value="in_app">${esc(t('in_app'))}</option>
              <option value="push">${esc(t('push'))}</option>
              <option value="alarm">${esc(t('alarm'))}</option>
            </select></div>
          <div><label class="eg-label">${esc(t('instructions'))}</label>
            <input name="instructions" class="field" data-no-i18n /></div>
          <input type="hidden" name="id" id="eg-med-id" value="" />
          <div class="flex gap-2 pt-1">
            <button type="submit" id="eg-med-submit"
              class="btn btn-primary flex-1">${esc(t('save_schedule'))}</button>
            <button type="button" onclick="egResetMedForm()" class="btn btn-secondary">${esc(t('cancel'))}</button>
          </div>
        </div>
      </form>`;
  }

  function apptFormHtml() {
    return `
      <form id="eg-appt-form" onsubmit="egSaveAppt(event)" class="space-y-3 eg-grid two">
        <div class="space-y-2">
          <div><label class="eg-label">${esc(t('doctor_name'))}</label>
            <input name="doctor_name" class="field" data-no-i18n required /></div>
          <div><label class="eg-label">${esc(t('hospital_clinic'))}</label>
            <input name="hospital" class="field" data-no-i18n required /></div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="eg-label">${esc(t('appointment_date'))}</label>
              <input name="appointment_date" type="date" class="field" required /></div>
            <div><label class="eg-label">${esc(t('appointment_time'))}</label>
              <input name="appointment_time" type="time" class="field" value="09:00" required /></div>
          </div>
        </div>
        <div class="space-y-2">
          <div><label class="eg-label">${esc(t('reason'))}</label>
            <input name="reason" class="field" data-no-i18n /></div>
          <div><label class="eg-label">${esc(t('notes'))}</label>
            <textarea name="notes" class="field" rows="2" data-no-i18n></textarea></div>
          <input type="hidden" name="id" id="eg-appt-id" value="" />
          <div class="flex gap-2">
            <button type="submit" id="eg-appt-submit"
              class="btn btn-primary flex-1">${esc(t('schedule_appointment'))}</button>
            <button type="button" onclick="egResetApptForm()" class="btn btn-secondary">${esc(t('cancel'))}</button>
          </div>
        </div>
      </form>`;
  }

  function stockFormHtml() {
    const medOptions = (state && state.meds ? state.meds : []).map(m =>
      `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
    return `
      <form id="eg-stock-form" onsubmit="egSaveStock(event)" class="space-y-3 eg-grid two">
        <div class="space-y-2">
          <div><label class="eg-label">${esc(t('med_name'))}</label>
            <input name="name" class="field" data-no-i18n required /></div>
          <div><label class="eg-label">${esc(t('linked_medication'))}</label>
            <select name="medication_id" class="field">
              <option value="">${esc(t('none'))}</option>${medOptions}
            </select></div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="eg-label">${esc(t('current_quantity'))}</label>
              <input name="quantity" type="number" min="0" step="any" class="field" value="0" required /></div>
            <div><label class="eg-label">${esc(t('units_per_dose'))}</label>
              <input name="units_per_dose" type="number" min="0.001" step="any" class="field" value="1" required /></div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="eg-label">${esc(t('daily_consumption'))}</label>
              <input name="daily_consumption" type="number" min="0" step="any" class="field" value="0" /></div>
            <div><label class="eg-label">${esc(t('refill_threshold'))}</label>
              <input name="threshold" type="number" min="0" step="any" class="field" value="0" /></div>
          </div>
        </div>
        <div class="space-y-2">
          <div><label class="eg-label">${esc(t('refill_date'))}</label>
            <input name="refill_date" type="date" class="field" /></div>
          <div><label class="eg-label">${esc(t('pharmacy_notes'))}</label>
            <textarea name="pharmacy_notes" class="field" rows="2" data-no-i18n></textarea></div>
          <input type="hidden" name="id" id="eg-stock-id" value="" />
          <div class="flex gap-2">
            <button type="submit" id="eg-stock-submit"
              class="btn btn-primary flex-1">${esc(t('add_stock'))}</button>
            <button type="button" onclick="egResetStockForm()" class="btn btn-secondary">${esc(t('cancel'))}</button>
          </div>
        </div>
      </form>`;
  }

  function panelHtml(panel) {
    if (panel === 'medicines') return `
      <div class="card">
        <div class="card-head">
          <h2><span data-i18n="med_details">${esc(t('med_details'))}</span></h2>
          <button onclick="egToggleMedForm()" class="card-action">+ <span data-i18n="add">${esc(t('add'))}</span></button>
        </div>
        <div id="eg-med-form-wrap" class="hidden eg-form-section">${medFormHtml()}</div>
      </div>
      <div class="eg-grid two">
        <div class="card">
          <div class="card-head">
            <h2><span data-i18n="medicines">${esc(t('medicines'))}</span></h2>
            <span class="text-xs text-slate-500" data-i18n="todays_meds">${esc(t('todays_meds'))}</span>
          </div>
          <div id="eg-med-list" class="space-y-3"></div>
        </div>
        <div class="app-stack">
          <div class="card">
            <div class="card-head"><h2><span data-i18n="upcoming_doses">${esc(t('upcoming_doses'))}</span></h2></div>
            <div id="eg-upcoming-list" class="space-y-2"></div>
          </div>
          <div class="card">
            <div class="card-head">
              <h2><span data-i18n="history">${esc(t('history'))}</span></h2>
              ${canManage() ? `<button onclick="egClearHistory()" class="btn btn-secondary text-[10px] px-2 py-1 eg-danger" data-i18n="clear_all">${esc(t('clear_all'))}</button>` : ''}
            </div>
            <div id="eg-history-list" class="space-y-1 text-sm"></div>
          </div>
        </div>
      </div>`;
    if (panel === 'appointments') return `
      <div class="card">
        <div class="card-head">
          <h2><span data-i18n="appt_section">${esc(t('appt_section'))}</span></h2>
          <button onclick="egToggleApptForm()" class="card-action">+ <span data-i18n="add">${esc(t('add'))}</span></button>
        </div>
        <div id="eg-appt-form-wrap" class="hidden eg-form-section">${apptFormHtml()}</div>
      </div>
      <div class="eg-grid two">
        <div class="card">
          <div class="card-head">
            <h2><span data-i18n="upcoming_appointments">${esc(t('upcoming_appointments'))}</span></h2>
            <span id="eg-appt-count" class="pill bg-blue-50 border border-blue-200 text-blue-700">0</span>
          </div>
          <div id="eg-appt-upcoming" class="space-y-3"></div>
        </div>
        <div class="app-stack">
          <div class="card">
            <div class="card-head"><h2><span data-i18n="completed_appointments">${esc(t('completed_appointments'))}</span></h2></div>
            <div id="eg-appt-completed" class="space-y-2"></div>
          </div>
          <div class="card">
            <div class="card-head"><h2><span data-i18n="cancelled_appointments">${esc(t('cancelled_appointments'))}</span></h2></div>
            <div id="eg-appt-cancelled" class="space-y-2"></div>
          </div>
        </div>
      </div>`;
    return `
      <div id="eg-low-banner" class="hidden rounded-2xl border border-slate-200 bg-white p-4 font-bold text-slate-800"></div>
      <div class="card">
        <div class="card-head">
          <h2><span data-i18n="stock_section">${esc(t('stock_section'))}</span></h2>
          <button onclick="egToggleStockForm()" class="card-action">+ <span data-i18n="add">${esc(t('add'))}</span></button>
        </div>
        <div id="eg-stock-form-wrap" class="hidden eg-form-section">${stockFormHtml()}</div>
      </div>
      <div class="card">
        <div class="card-head">
          <h2><span data-i18n="stock">${esc(t('stock'))}</span></h2>
          <span id="eg-stock-count" class="pill bg-slate-100 border border-slate-300 text-slate-700">0</span>
        </div>
        <div id="eg-stock-list" class="space-y-3"></div>
      </div>`;
  }

  function labelControls(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('label.eg-label').forEach(label => {
      const control = label.nextElementSibling;
      if (control && /^(INPUT|SELECT|TEXTAREA)$/.test(control.tagName) &&
          !control.hasAttribute('aria-label')) {
        control.setAttribute('aria-label', label.textContent.trim());
      }
    });
  }

  function formState() {
    const kinds = ['med', 'appt', 'stock'];
    const snapshot = {
      open: {}, values: {},
      editing: { med: F.editingMedId, appt: F.editingApptId, stock: F.editingStockId }
    };
    kinds.forEach(kind => {
      const wrap = $(`eg-${kind}-form-wrap`);
      const form = $(`eg-${kind}-form`);
      if (!wrap || !form) return;
      snapshot.open[kind] = !wrap.classList.contains('hidden');
      const values = {};
      Array.from(form.elements).forEach(el => {
        if (!el.name || el.disabled || el.type === 'submit' || el.type === 'button') return;
        if (el.type === 'checkbox' || el.type === 'radio') {
          if (el.checked) {
            values[el.name] = values[el.name] === undefined
              ? el.value
              : [].concat(values[el.name], el.value);
          }
        } else {
          values[el.name] = el.value;
        }
      });
      snapshot.values[kind] = values;
    });
    return snapshot;
  }

  function restoreFormState(snapshot) {
    if (!snapshot) return;
    F.editingMedId = snapshot.editing.med;
    F.editingApptId = snapshot.editing.appt;
    F.editingStockId = snapshot.editing.stock;
    ['med', 'appt', 'stock'].forEach(kind => {
      const wrap = $(`eg-${kind}-form-wrap`);
      const form = $(`eg-${kind}-form`);
      if (!wrap || !form) return;
      const values = snapshot.values[kind] || {};
      Object.keys(values).forEach(name => {
        const field = form.elements[name];
        if (!field) return;
        const fields = field.tagName ? [field] : Array.from(field);
        fields.forEach(el => {
          if (el.type === 'checkbox' || el.type === 'radio') {
            const selected = [].concat(values[name]);
            el.checked = selected.indexOf(el.value) !== -1;
          } else {
            el.value = values[name];
          }
        });
      });
      if (snapshot.open[kind]) wrap.classList.remove('hidden');
    });
    const medSubmit = $('eg-med-submit');
    if (medSubmit && F.editingMedId) medSubmit.textContent = t('save_changes');
    const apptSubmit = $('eg-appt-submit');
    if (apptSubmit && F.editingApptId) apptSubmit.textContent = t('save_changes');
    const stockSubmit = $('eg-stock-submit');
    if (stockSubmit && F.editingStockId) stockSubmit.textContent = t('save_changes');
  }

  function rebuildPanels() {
    // Internal element IDs are role-independent, so keep panels for only one
    // role in the DOM at a time. Otherwise getElementById() resolves to a
    // hidden panel and the visible role shows stale placeholder content.
    // Preserve any form the user has open so a background refresh cannot
    // close it before submission.
    const snapshot = formState();
    ['patient', 'caregiver'].forEach(role => {
      ['medicines', 'appointments', 'stock'].forEach(panel => {
        const node = $(`eg-panel-${role}-${panel}`);
        if (node) {
          node.innerHTML = panelHtml(panel);
          labelControls(node);
        }
      });
    });
    const lang = $('eg-language');
    if (lang) {
      lang.setAttribute('aria-label', t('language'));
      I.languages.forEach(l => {
        const option = lang.querySelector(`option[value="${l.code}"]`);
        if (option) option.textContent = l.label;
      });
    }
    renderMedTimes();
    I.applyTranslations(document);
    restoreFormState(snapshot);
  }

  function buildUI() {
    if (F.built || !$('app-screen')) return;
    F.built = true;
    injectStyles();
    const badge = $('role-badge');
    if (badge) badge.insertAdjacentHTML('beforebegin', languageSelectorHtml());
    const banner = $('honesty-banner');
    if (banner) banner.insertAdjacentHTML('afterend', tabsHtml());

    ['patient', 'caregiver'].forEach(role => {
      const section = $(`view-${role}`);
      if (!section) return;
      const overview = document.createElement('div');
      overview.id = `eg-overview-${role}`;
      overview.className = 'app-stack';
      Array.from(section.children).slice(1).forEach(child => overview.appendChild(child));
      section.appendChild(overview);
      ['medicines', 'appointments', 'stock'].forEach(panel => {
        const node = document.createElement('div');
        node.id = `eg-panel-${role}-${panel}`;
        node.className = 'hidden app-stack';
        node.innerHTML = panelHtml(panel);
        section.appendChild(node);
      });
    });
    rebuildPanels();
    setupSse();
  }

  function syncNav(tab, role) {
    const allowed = role === 'patient' || role === 'caregiver';
    document.querySelectorAll('[data-eg-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-eg-tab') === tab);
    });
    document.querySelectorAll('[data-eg-nav]').forEach(btn => {
      const key = btn.getAttribute('data-eg-nav');
      btn.classList.toggle('active', key === tab && (allowed || key === 'overview'));
    });
    const featureNav = $('eg-side-feature-nav');
    if (featureNav) featureNav.classList.toggle('hidden', !allowed);
  }

  window.egTab = function (tab) {
    F.tab = tab;
    syncNav(tab, currentRole());
    ['patient', 'caregiver'].forEach(role => {
      const overview = $(`eg-overview-${role}`);
      if (overview) overview.classList.toggle('hidden', tab !== 'overview');
      ['medicines', 'appointments', 'stock'].forEach(panel => {
        const node = $(`eg-panel-${role}-${panel}`);
        if (node) node.classList.toggle('hidden', panel !== tab);
      });
    });
    renderFeaturePanels();
  };

  // -------------------------------------------------------------------------
  // Medication form helpers
  // -------------------------------------------------------------------------

  function renderMedTimes() {
    const host = $('eg-med-times');
    if (!host) return;
    host.innerHTML = F.medTimes.map((value, index) => `
      <div class="flex items-center gap-2">
        <input type="time" class="field eg-time-input" data-no-i18n value="${esc(value)}"
          onchange="egTimeChanged()" aria-label="${esc(t('reminder_times'))} ${index + 1}" />
        ${F.medTimes.length > 1
          ? `<button type="button" onclick="egRemoveTime(${index})" class="text-rose-600 font-bold">Remove</button>`
          : ''}
      </div>`).join('');
  }
  window.egTimeChanged = function () {
    F.medTimes = Array.from(document.querySelectorAll('.eg-time-input')).map(el => el.value || '09:00');
  };
  window.egAddTime = function () {
    window.egTimeChanged();
    if (F.medTimes.length >= 8) return;
    F.medTimes.push('20:00');
    renderMedTimes();
  };
  window.egRemoveTime = function (index) {
    window.egTimeChanged();
    if (F.medTimes.length > 1) F.medTimes.splice(index, 1);
    renderMedTimes();
  };
  window.egFrequencyChanged = function () {
    const value = $('eg-med-frequency') ? $('eg-med-frequency').value : 'once';
    if (value !== 'custom') {
      F.medTimes = { once: ['09:00'], twice: ['09:00', '21:00'], three: ['08:00', '14:00', '20:00'] }[value];
      renderMedTimes();
    }
  };
  window.egDurationChanged = function () {
    const value = $('eg-med-duration') ? $('eg-med-duration').value : 'continuous';
    $('eg-med-end-wrap').classList.toggle('hidden', value !== 'end_date');
    $('eg-med-days-wrap').classList.toggle('hidden', value !== 'days');
  };
  window.egToggleMedForm = function () {
    $('eg-med-form-wrap').classList.toggle('hidden');
  };
  window.egResetMedForm = function () {
    F.editingMedId = null;
    const form = $('eg-med-form');
    if (form) form.reset();
    F.medTimes = ['09:00'];
    renderMedTimes();
    window.egDurationChanged();
    const submit = $('eg-med-submit');
    if (submit) submit.textContent = t('save_schedule');
    $('eg-med-form-wrap').classList.add('hidden');
  };

  window.egSaveMed = async function (event) {
    event.preventDefault();
    const form = event.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const days = Array.from(form.querySelectorAll('input[name=day]:checked')).map(el => Number(el.value));
    const durationType = data.duration_type || 'continuous';
    const payload = {
      name: data.name, dose: data.dose, description: data.description,
      condition: data.condition, instructions: data.instructions,
      frequency: data.frequency, times: F.medTimes,
      repeat_days: days.length ? days : [0, 1, 2, 3, 4, 5, 6],
      notification_type: data.notification_type
    };
    if (data.start_date) payload.start_date = data.start_date;
    if (durationType === 'end_date') {
      payload.end_date = data.end_date || null;
      payload.duration_days = null;
    } else if (durationType === 'days') {
      payload.duration_days = data.duration_days ? Number(data.duration_days) : null;
      payload.end_date = null;
    } else {
      payload.end_date = null;
      payload.duration_days = null;
    }
    if (!data.description && data.condition) payload.description = data.condition;
    try {
      const res = F.editingMedId
        ? await apiFeature(`/api/medications/${F.editingMedId}`, { method: 'PUT', body: payload })
        : await apiFeature(`/api/patients/${pid()}/medications`, { method: 'POST', body: payload });
      showToast(messageOf(res), '', 'success');
      window.egResetMedForm();
      await refresh();
    } catch (err) {
      showToast(t('error'), err.message, 'warning');
    }
  };

  window.egEditMed = function (id) {
    const med = (state.meds || []).find(m => m.id === id);
    if (!med) return;
    F.editingMedId = id;
    const form = $('eg-med-form');
    if (!form) return;
    form.name.value = med.name || '';
    form.dose.value = med.dose || '';
    form.description.value = med.description || med.condition || '';
    form.condition.value = med.condition || '';
    form.instructions.value = med.instructions || '';
    form.frequency.value = med.frequency || 'once';
    form.notification_type.value = med.notification_type || 'in_app';
    form.start_date.value = med.start_date || '';
    F.medTimes = med.reminder_times && med.reminder_times.length ? med.reminder_times : [med.schedule_time || '09:00'];
    renderMedTimes();
    form.querySelectorAll('input[name=day]').forEach(el => {
      el.checked = (med.repeat_days || [0, 1, 2, 3, 4, 5, 6]).includes(Number(el.value));
    });
    if (med.end_date) {
      form.duration_type.value = 'end_date';
      form.end_date.value = med.end_date;
    } else if (med.duration_days) {
      form.duration_type.value = 'days';
      form.duration_days.value = med.duration_days;
    } else {
      form.duration_type.value = 'continuous';
    }
    window.egDurationChanged();
    $('eg-med-form-wrap').classList.remove('hidden');
    $('eg-med-submit').textContent = t('save_changes');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  window.egDeleteMed = async function (id) {
    if (!window.confirm(t('delete') + '?')) return;
    try {
      const res = await apiFeature(`/api/medications/${id}`, { method: 'DELETE' });
      showToast(messageOf(res), '', 'success');
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  window.egDeleteHistory = async function (id) {
    if (!window.confirm(t('delete') + '?')) return;
    try {
      const res = await apiFeature(`/api/medication-history/${id}`, { method: 'DELETE' });
      showToast(messageOf(res), '', 'success');
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  window.egClearHistory = async function () {
    if (!window.confirm(t('clear_history_confirm'))) return;
    try {
      const res = await apiFeature(`/api/patients/${pid()}/medications/history`, { method: 'DELETE' });
      showToast(messageOf(res), '', 'success');
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  // -------------------------------------------------------------------------
  // Appointment helpers
  // -------------------------------------------------------------------------

  window.egToggleApptForm = function () { $('eg-appt-form-wrap').classList.toggle('hidden'); };
  window.egResetApptForm = function () {
    F.editingApptId = null;
    const form = $('eg-appt-form');
    if (form) {
      form.reset();
      form.appointment_time.value = '09:00';
    }
    const submit = $('eg-appt-submit');
    if (submit) submit.textContent = t('schedule_appointment');
    $('eg-appt-form-wrap').classList.add('hidden');
  };

  function appointmentPayload(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    const local = new Date(`${data.appointment_date}T${data.appointment_time || '09:00'}:00`);
    return {
      doctor_name: data.doctor_name, hospital: data.hospital,
      appointment_date: data.appointment_date,
      appointment_time: data.appointment_time,
      appointment_at: local.toISOString(),
      reason: data.reason, notes: data.notes
    };
  }

  window.egSaveAppt = async function (event) {
    event.preventDefault();
    const payload = appointmentPayload(event.target);
    try {
      const res = F.editingApptId
        ? await apiFeature(`/api/appointments/${F.editingApptId}`, { method: 'PUT', body: payload })
        : await apiFeature(`/api/patients/${pid()}/appointments`, { method: 'POST', body: payload });
      showToast(messageOf(res), '', 'success');
      window.egResetApptForm();
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  window.egEditAppt = function (id) {
    const appt = F.appointments.find(a => a.id === id);
    if (!appt) return;
    F.editingApptId = id;
    const form = $('eg-appt-form');
    form.doctor_name.value = appt.doctor_name || '';
    form.hospital.value = appt.hospital || '';
    form.appointment_date.value = appt.local_date || '';
    form.appointment_time.value = appt.local_time || '09:00';
    form.reason.value = appt.reason || '';
    form.notes.value = appt.notes || '';
    $('eg-appt-form-wrap').classList.remove('hidden');
    $('eg-appt-submit').textContent = t('save_changes');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  window.egCancelAppt = async function (id) {
    if (!window.confirm(t('cancel_appointment') + '?')) return;
    try {
      const res = await apiFeature(`/api/appointments/${id}/cancel`, { method: 'POST', body: {} });
      showToast(messageOf(res), '', 'success');
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  window.egDeleteAppt = async function (id) {
    if (!window.confirm(t('delete') + '?')) return;
    try {
      const res = await apiFeature(`/api/appointments/${id}`, { method: 'DELETE' });
      showToast(messageOf(res), '', 'success');
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  window.egViewAppt = function (id) {
    const appt = F.appointments.find(a => a.id === id);
    if (!appt) return;
    const text = [
      `${t('doctor_name')}: ${appt.doctor_name}`,
      `${t('hospital_clinic')}: ${appt.hospital}`,
      `${t('appointment_date')}: ${appt.local_date} ${appt.local_time}`,
      `${t('reason')}: ${appt.reason || t('none')}`,
      `${t('notes')}: ${appt.notes || t('none')}`,
      `${t('scheduled')}: ${appt.reminder_24h_at ? t('appointment_reminder_24') : '—'} / ${appt.reminder_1h_at ? t('appointment_reminder_1') : '—'}`
    ].join('\n');
    window.alert(text);
  };

  // -------------------------------------------------------------------------
  // Stock helpers
  // -------------------------------------------------------------------------

  function applyStockResult(res, removedId) {
    if (res && res.stock) {
      const next = res.stock;
      const index = F.stock.findIndex(row => row.id === next.id);
      if (index >= 0) F.stock[index] = next;
      else F.stock.push(next);
      F.stock.sort((a, b) => Number(b.is_low) - Number(a.is_low) ||
        String(a.name).localeCompare(String(b.name)));
    } else if (removedId) {
      F.stock = F.stock.filter(row => row.id !== removedId);
    }
    renderFeaturePanels();
  }

  window.egToggleStockForm = function () { $('eg-stock-form-wrap').classList.toggle('hidden'); };
  window.egResetStockForm = function () {
    F.editingStockId = null;
    const form = $('eg-stock-form');
    if (form) form.reset();
    const submit = $('eg-stock-submit');
    if (submit) submit.textContent = t('add_stock');
    $('eg-stock-form-wrap').classList.add('hidden');
  };
  function stockPayload(form) {
    const data = Object.fromEntries(new FormData(form).entries());
    return {
      name: data.name, medication_id: data.medication_id || null,
      quantity: Number(data.quantity), units_per_dose: Number(data.units_per_dose),
      daily_consumption: Number(data.daily_consumption), threshold: Number(data.threshold),
      refill_date: data.refill_date || null, pharmacy_notes: data.pharmacy_notes
    };
  }
  window.egSaveStock = async function (event) {
    event.preventDefault();
    const payload = stockPayload(event.target);
    try {
      const res = F.editingStockId
        ? await apiFeature(`/api/stock/${F.editingStockId}`, { method: 'PUT', body: payload })
        : await apiFeature(`/api/patients/${pid()}/stock`, { method: 'POST', body: payload });
      showToast(messageOf(res), '', 'success');
      window.egResetStockForm();
      applyStockResult(res);
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };
  window.egEditStock = function (id) {
    const stock = F.stock.find(s => s.id === id);
    if (!stock) return;
    F.editingStockId = id;
    const form = $('eg-stock-form');
    form.name.value = stock.name || '';
    form.medication_id.value = stock.medication_id || '';
    form.quantity.value = stock.quantity;
    form.units_per_dose.value = stock.units_per_dose;
    form.daily_consumption.value = stock.daily_consumption;
    form.threshold.value = stock.threshold;
    form.refill_date.value = stock.refill_date || '';
    form.pharmacy_notes.value = stock.pharmacy_notes || '';
    $('eg-stock-form-wrap').classList.remove('hidden');
    $('eg-stock-submit').textContent = t('save_changes');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  window.egRefillStock = async function (id) {
    const input = $(`eg-refill-${id}`);
    const amount = Number(input && input.value);
    if (!Number.isFinite(amount) || amount <= 0) { showToast(t('error'), '', 'warning'); return; }
    try {
      const res = await apiFeature(`/api/stock/${id}/update`, {
        method: 'POST', body: { amount, pharmacy_notes: input.dataset.notes || '' }
      });
      showToast(messageOf(res), '', 'success');
      applyStockResult(res);
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };
  window.egDeleteStock = async function (id) {
    if (!window.confirm(t('delete') + '?')) return;
    try {
      const res = await apiFeature(`/api/stock/${id}`, { method: 'DELETE' });
      showToast(messageOf(res), '', 'success');
      applyStockResult(res, id);
      await refresh();
    } catch (err) { showToast(t('error'), err.message, 'warning'); }
  };

  // -------------------------------------------------------------------------
  // Calendar
  // -------------------------------------------------------------------------

  window.egToggleCalendar = async function (force) {
    const panel = $('calendar-dropdown');
    const toggle = $('calendar-toggle');
    if (!panel) return;
    const notif = $('notification-panel');
    if (notif) notif.classList.add('hidden');
    const open = force === undefined ? panel.classList.contains('hidden') : Boolean(force);
    panel.classList.toggle('hidden', !open);
    if (toggle) toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      await fetchCalendar();
      renderCalendarPanel();
    }
  };
  document.addEventListener('click', event => {
    const panel = $('calendar-dropdown');
    const toggle = $('calendar-toggle');
    if (!panel || panel.classList.contains('hidden')) return;
    if (panel.contains(event.target) || (toggle && toggle.contains(event.target))) return;
    panel.classList.add('hidden');
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  });

  window.egMonth = async function (delta) {
    if (delta === 0) F.calendarMonth = new Date();
    else F.calendarMonth = new Date(F.calendarMonth.getFullYear(), F.calendarMonth.getMonth() + delta, 1);
    F.selectedDate = null;
    await fetchCalendar();
    renderCalendarPanel();
  };
  window.egSelectDate = async function (key) {
    const date = dateFromKey(key);
    if (date && (date.getMonth() !== F.calendarMonth.getMonth() ||
                 date.getFullYear() !== F.calendarMonth.getFullYear())) {
      F.calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      await fetchCalendar();
    }
    F.selectedDate = key;
    renderCalendarPanel();
  };

  async function fetchCalendar() {
    const target = pid();
    if (!target) return;
    const [start, end] = monthBounds(F.calendarMonth);
    try {
      const res = await apiFeature(`/api/patients/${target}/calendar?start=${start}&end=${end}`);
      F.calendar = res.items || [];
    } catch (err) { console.warn('Calendar unavailable:', err.message); }
  }

  // -------------------------------------------------------------------------
  // Rendering
  // -------------------------------------------------------------------------

  function statusText(status) {
    const key = String(status || '').toLowerCase();
    if (['taken', 'pending', 'missed', 'snoozed', 'scheduled', 'upcoming',
      'completed', 'cancelled'].includes(key)) return t(key);
    return esc(status);
  }
  function statusClass(status) {
    return {
      taken: 'bg-blue-50 text-blue-700 border-blue-200',
      pending: 'bg-amber-50 text-amber-700 border-amber-200',
      missed: 'bg-rose-50 text-rose-600 border-rose-200',
      snoozed: 'bg-violet-50 text-violet-700 border-violet-200',
      scheduled: 'bg-slate-100 text-slate-700 border-slate-300',
      upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
      completed: 'bg-slate-100 text-slate-600 border-slate-300',
      cancelled: 'bg-rose-50 text-rose-600 border-rose-200'
    }[String(status || '').toLowerCase()] || 'bg-slate-100 text-slate-700 border-slate-300';
  }
  function pill(status) {
    return `<span class="pill border ${statusClass(status)}">${statusText(status)}</span>`;
  }

  function renderMedPanel() {
    const list = $('eg-med-list');
    if (!list) return;
    const meds = state.meds || [];
    list.innerHTML = meds.length ? meds.map(m => `
      <div class="eg-list-item" data-no-i18n>
        <div class="flex items-start gap-3">
          
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-extrabold text-lg leading-tight">${esc(m.name)} <span class="text-blue-700">${esc(m.dose)}</span></p>
                <p class="text-xs font-semibold text-slate-600 mt-1">${esc((m.reminder_times || [m.schedule_time]).join(', '))} · ${
                  esc((m.repeat_days || []).map(d => t(DAYS.find(x => x[1] === d)?.[0] || 'mon')).join(' '))}</p>
                <p class="text-sm text-slate-600 mt-1">${esc(m.description || m.condition || '')}</p>
                <p class="text-[11px] text-slate-500 mt-1">${esc(m.is_continuous ? t('continuous') :
                  (m.end_date ? `${t('end_date')}: ${m.end_date}` : `${t('duration_days')}: ${m.duration_days}`))}
                   · ${esc(t(m.notification_type === 'alarm' ? 'alarm' : m.notification_type === 'push' ? 'push' : 'in_app'))}</p>
              </div>
              <div class="shrink-0">${pill(m.today_status || 'scheduled')}</div>
            </div>
            ${canManage() ? `<div class="eg-inline mt-3 pt-3 border-t border-slate-100">
              <button onclick="egEditMed('${m.id}')" class="btn btn-secondary text-sm">${esc(t('edit'))}</button>
              <button onclick="egDeleteMed('${m.id}')" class="btn btn-secondary text-sm eg-danger">${esc(t('delete'))}</button>
            </div>` : ''}
          </div>
        </div>
      </div>`).join('') : `<div class="eg-empty">${esc(t('no_meds'))}</div>`;

    const upcoming = $('eg-upcoming-list');
    if (upcoming) upcoming.innerHTML = F.upcoming.length ? F.upcoming.slice(0, 12).map(u => `
      <div class="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2" data-no-i18n>
        
        <span class="font-bold text-sm flex-1 min-w-0">${esc(u.name)} <span class="text-blue-700">${esc(u.dose)}</span></span>
        <span class="eg-mono text-xs text-slate-600">${esc(formatDate(u.due_at))}</span>
      </div>`).join('') : `<div class="eg-empty">${esc(t('no_upcoming'))}</div>`;

    const history = $('eg-history-list');
    if (history) history.innerHTML = F.history.length ? F.history.slice(0, 20).map(h => `
      <div class="flex items-center justify-between gap-2 border-b border-slate-100 py-2" data-no-i18n>
        <span class="flex items-center gap-2 min-w-0">${pill(h.status)} <span class="text-slate-700 truncate">${esc(h.medication_name || '')}</span></span>
        <span class="flex items-center gap-2 shrink-0">
          <span class="text-[11px] text-slate-500 eg-mono">${esc(formatDate(h.due_at))}</span>
          ${canManage() ? `<button onclick="egDeleteHistory('${h.id}')" class="btn btn-secondary text-[10px] px-2 py-1 eg-danger">${esc(t('delete'))}</button>` : ''}
        </span>
      </div>`).join('') : `<div class="eg-empty">${esc(t('no_history'))}</div>`;
  }

  function apptCard(appt, editable) {
    return `<div class="eg-list-item" data-no-i18n>
      <div class="flex items-start gap-3">
        <div class="eg-date-badge">
          <p class="text-[10px] font-extrabold uppercase">${esc((appt.local_date || '').slice(5, 7) ? new Date(`${appt.local_date}T00:00:00`).toLocaleDateString(undefined, { month: 'short' }) : '')}</p>
          <p class="text-lg font-extrabold leading-tight">${esc((appt.local_date || '').slice(8, 10))}</p>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="font-extrabold text-lg leading-tight">${esc(appt.doctor_name)}</p>
              <p class="text-sm text-slate-600">${esc(appt.hospital)}</p>
              <p class="text-sm font-bold text-blue-700 eg-mono mt-1">${esc(appt.local_date)} · ${esc(appt.local_time)}</p>
              ${appt.reason ? `<p class="text-sm mt-1">${esc(appt.reason)}</p>` : ''}
              ${appt.notes ? `<p class="text-xs text-slate-500 mt-1">${esc(appt.notes)}</p>` : ''}
              <p class="text-[11px] text-slate-500 mt-1">
                ${[
                  appt.reminder_24h_at ? t('appointment_reminder_24') : '',
                  appt.reminder_1h_at ? t('appointment_reminder_1') : ''
                ].filter(Boolean).join(' · ')}
              </p>
            </div>
            ${pill(appt.status)}
          </div>
          <div class="eg-inline mt-3 pt-3 border-t border-slate-100">
            <button onclick="egViewAppt('${appt.id}')" class="btn btn-secondary text-sm">${esc(t('view_details'))}</button>
            ${editable && appt.status === 'upcoming' ? `
              <button onclick="egEditAppt('${appt.id}')" class="btn btn-secondary text-sm">${esc(t('edit'))}</button>
              <button onclick="egCancelAppt('${appt.id}')" class="btn btn-secondary text-sm">${esc(t('cancel'))}</button>` : ''}
            ${editable ? `<button onclick="egDeleteAppt('${appt.id}')" class="btn btn-secondary text-sm eg-danger">${esc(t('delete'))}</button>` : ''}
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderApptPanel() {
    const upcoming = $('eg-appt-upcoming');
    if (!upcoming) return;
    const groups = {
      upcoming: F.appointments.filter(a => a.status === 'upcoming'),
      completed: F.appointments.filter(a => a.status === 'completed'),
      cancelled: F.appointments.filter(a => a.status === 'cancelled')
    };
    upcoming.innerHTML = groups.upcoming.length
      ? groups.upcoming.map(a => apptCard(a, canManage())).join('')
      : `<div class="eg-empty">${esc(t('no_appointments'))}</div>`;
    $('eg-appt-count').textContent = groups.upcoming.length;
    $('eg-appt-completed').innerHTML = groups.completed.length
      ? groups.completed.map(a => apptCard(a, canManage())).join('')
      : `<div class="eg-empty">${esc(t('no_appointments'))}</div>`;
    $('eg-appt-cancelled').innerHTML = groups.cancelled.length
      ? groups.cancelled.map(a => apptCard(a, canManage())).join('')
      : `<div class="eg-empty">${esc(t('no_appointments'))}</div>`;
  }

  function renderCalendarPanel() {
    const grid = $('eg-calendar-grid');
    if (!grid) return;
    const locale = displayLocale();
    const year = F.calendarMonth.getFullYear();
    const month = F.calendarMonth.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    $('eg-calendar-month').textContent = first.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    const byDate = {};
    F.calendar.forEach(item => {
      byDate[item.date] = byDate[item.date] || [];
      byDate[item.date].push(item);
    });
    const start = new Date(year, month, 1 - first.getDay());
    const totalCells = Math.ceil((first.getDay() + daysInMonth) / 7) * 7;
    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = dateKey(date);
      const outside = date.getMonth() !== month;
      const items = byDate[key] || [];
      const fullDate = date.toLocaleDateString(locale, {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      });
      const dots = (items.some(x => x.type === 'appointment') ? '<span class="eg-dot bg-blue-500"></span>' : '') +
        (items.some(x => x.type === 'medication') ? '<span class="eg-dot bg-amber-500"></span>' : '');
      cells.push(`<button type="button" onclick="egSelectDate('${key}')"
        class="eg-day ${outside ? 'outside' : ''} ${F.selectedDate === key ? 'selected' : ''}"
        aria-label="${esc(fullDate)}" title="${esc(fullDate)}" data-no-i18n>
        <span class="font-bold text-sm">${date.getDate()}</span><br />${dots}
        <span class="text-[10px] text-slate-500">${items.length ? items.length + ' ' + esc(t(items.length === 1 ? 'item' : 'items')) : ''}</span>
      </button>`);
    }
    grid.innerHTML = cells.join('');
    const selected = F.selectedDate ? (byDate[F.selectedDate] || []) : [];
    const selectedDate = dateFromKey(F.selectedDate);
    $('eg-selected-date').textContent = selectedDate
      ? selectedDate.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : '';
    $('eg-calendar-details').innerHTML = selected.length ? selected.map(item => `
      <div class="eg-list-item flex justify-between gap-2" data-no-i18n>
        <div><p class="font-bold">${esc(item.title)}</p>
          <p class="text-sm text-slate-600">${esc(item.subtitle)} ${esc(item.time)}</p></div>
        <div class="text-right">${pill(item.status)}
          <p class="text-[11px] text-slate-500">${esc(t(item.type === 'appointment' ? 'appointment_event' : 'medication_event'))}</p>
        </div>
      </div>`).join('') : `<div class="eg-empty">${esc(t('no_events'))}</div>`;
  }

  function renderGlobalRefillBanner() {
    const banner = $('eg-refill-banner');
    if (!banner) return;
    const low = (F.stock || []).filter(s => s.is_low);
    if (!low.length) {
      F.refillBannerDismissed = false;
      banner.classList.add('hidden');
      return;
    }
    banner.classList.toggle('hidden', F.refillBannerDismissed);
    if (F.refillBannerDismissed) return;
    banner.innerHTML = `<span data-no-i18n>${esc(t('low_stock_alert'))}: ${esc(low.map(s => s.name).join(', '))}</span>
      <button type="button" onclick="egTab('stock')" class="ml-3 underline" data-i18n="stock">${esc(t('stock'))}</button>
      <button type="button" onclick="dismissRefillBanner()" class="ml-3 text-slate-500 hover:text-slate-800 font-bold" aria-label="Close" data-i18n-aria-label="close">&times;</button>`;
    I.applyTranslations(banner);
  }

  window.dismissRefillBanner = function () {
    F.refillBannerDismissed = true;
    const banner = $('eg-refill-banner');
    if (banner) banner.classList.add('hidden');
  };

  function renderStockPanel() {
    const list = $('eg-stock-list');
    if (!list) return;
    const low = F.stock.filter(s => s.is_low);
    const banner = $('eg-low-banner');
    banner.classList.toggle('hidden', low.length === 0);
    banner.textContent = `${t('low_stock_alert')}: ${low.map(s => s.name).join(', ')}`;
    renderGlobalRefillBanner();
    $('eg-stock-count').textContent = F.stock.length;
    list.innerHTML = F.stock.length ? F.stock.map(s => `
      <div class="eg-list-item ${s.is_low ? 'border-blue-200 bg-blue-50' : ''}" data-no-i18n>
        <div class="flex items-start gap-3">
          
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-extrabold text-lg leading-tight">${esc(s.name)}</p>
                <p class="text-sm text-slate-600 mt-1">${t('current_quantity')}: <strong>${esc(s.quantity)}</strong> ·
                  ${t('refill_threshold')}: ${esc(s.threshold)}</p>
                <p class="text-sm mt-1">${t('estimated_days_left')}: ${
                  s.days_left === null ? esc(t('days_left_unknown')) : esc(s.days_left)}</p>
                <p class="text-xs text-slate-500 mt-1">${t('run_out_estimate')}: ${esc(s.run_out_date || t('none'))}</p>
                ${s.pharmacy_notes ? `<p class="text-xs text-slate-500 mt-1">${esc(s.pharmacy_notes)}</p>` : ''}
              </div>
              <span class="pill border ${statusClass(s.is_low ? 'missed' : 'taken')}">${esc(t(s.is_low ? 'low_stock' : 'stock_ok'))}</span>
            </div>
            ${canManage() ? `<div class="eg-inline mt-3 pt-3 border-t border-slate-100">
              <input id="eg-refill-${s.id}" data-notes="${esc(s.pharmacy_notes || '')}" type="number" min="0" step="any"
                placeholder="${esc(t('amount_to_add'))}" class="field w-32" />
              <button onclick="egRefillStock('${s.id}')" class="btn btn-primary text-sm">${esc(t('restock'))}</button>
              <button onclick="egEditStock('${s.id}')" class="btn btn-secondary text-sm">${esc(t('edit'))}</button>
              <button onclick="egDeleteStock('${s.id}')" class="btn btn-secondary text-sm eg-danger">${esc(t('delete'))}</button>
            </div>` : ''}
          </div>
        </div>
      </div>`).join('') : `<div class="eg-empty">${esc(t('no_stock'))}</div>`;
  }

  function ensureRolePanels(role) {
    if (!role || (role !== 'patient' && role !== 'caregiver')) return;
    let changed = false;
    ['patient', 'caregiver'].forEach(candidate => {
      const section = $(`view-${candidate}`);
      if (!section) return;
      ['medicines', 'appointments', 'stock'].forEach(panel => {
        const node = $(`eg-panel-${candidate}-${panel}`);
        if (candidate === role) {
          if (!node) {
            const fresh = document.createElement('div');
            fresh.id = `eg-panel-${role}-${panel}`;
            fresh.className = 'hidden space-y-5';
            fresh.innerHTML = panelHtml(panel);
            section.appendChild(fresh);
            changed = true;
          }
        } else if (node) {
          node.remove();
          changed = true;
        }
      });
    });
    // Rebuilding on every refresh would reset an open form while the user is
    // still typing. Only rebuild when the role panels actually changed.
    if (changed) rebuildPanels();
  }

  function renderFeaturePanels() {
    if (!F.built || !state || !state.user) return;
    const role = currentRole();
    ensureRolePanels(role);
    const nav = $('eg-feature-tabs');
    if (nav) nav.classList.toggle('hidden', role === 'provider');
    const calendarToggle = $('calendar-toggle');
    if (calendarToggle) calendarToggle.classList.toggle('hidden', role === 'provider');
    syncNav(F.tab, role);
    if (role === 'provider') {
      const dropdown = $('calendar-dropdown');
      if (dropdown) dropdown.classList.add('hidden');
      const refillBanner = $('eg-refill-banner');
      if (refillBanner) refillBanner.classList.add('hidden');
      return;
    }
    if (role === 'patient' || role === 'caregiver') {
      const active = $(`eg-panel-${role}-${F.tab}`) || $(`eg-overview-${role}`);
      if (!active) return;
      renderMedPanel();
      renderApptPanel();
      renderCalendarPanel();
      renderStockPanel();
    }
  }

  // -------------------------------------------------------------------------
  // Data loading and integrations
  // -------------------------------------------------------------------------

  async function refreshFeatures() {
    if (!F.built || !state || !state.user) return;
    const role = currentRole();
    const target = pid();
    if (role === 'provider' || !target) {
      F.appointments = []; F.stock = []; F.upcoming = []; F.history = []; F.calendar = [];
      renderFeaturePanels();
      return;
    }
    const [start, end] = monthBounds(F.calendarMonth);
    try {
      const [summary, appts, stock, upcoming, history, calendar] = await Promise.all([
        apiFeature(`/api/patients/${target}/summary`),
        apiFeature(`/api/patients/${target}/appointments`),
        apiFeature(`/api/patients/${target}/stock`),
        apiFeature(`/api/patients/${target}/medications/upcoming`),
        apiFeature(`/api/patients/${target}/medications/history`),
        apiFeature(`/api/patients/${target}/calendar?start=${start}&end=${end}`)
      ]);
      F.summary = summary || {};
      F.appointments = appts.appointments || [];
      F.stock = stock.stock || [];
      F.upcoming = upcoming.upcoming || [];
      F.history = history.events || [];
      F.calendar = calendar.items || [];
      renderFeaturePanels();
    } catch (err) {
      console.warn('Extended data refresh failed:', err.message);
      renderFeaturePanels();
    }
  }

  // Wrap the existing global functions so every existing refresh keeps the
  // new panels in sync, without changing the MVP code path.
  const originalRefresh = window.refresh;
  if (typeof originalRefresh === 'function') {
    window.refresh = async function () {
      const result = await originalRefresh.apply(this, arguments);
      await refreshFeatures();
      return result;
    };
  }
  const originalRender = window.render;
  if (typeof originalRender === 'function') {
    window.render = function () {
      // A refresh can finish after sign-out; the legacy render() assumes a
      // signed-in user, so skip that stale call instead of throwing.
      if (!state || !state.user) {
        F.languageApplied = false;
        return undefined;
      }
      const result = originalRender.apply(this, arguments);
      I.applyTranslations(document);
      renderFeaturePanels();
      // Login happens after window.load, so the bootstrap hook has already
      // run. Apply the signed-in user's saved language/timezone once here.
      if (!F.languageApplied) {
        applyUserLanguage().then(() => refreshFeatures());
      }
      return result;
    };
  }
  const originalSelectPatient = window.selectPatient;
  if (typeof originalSelectPatient === 'function') {
    window.selectPatient = function (id) {
      F.selectedDate = null;
      return originalSelectPatient.call(this, id);
    };
  }
  const originalLogout = window.logout;
  if (typeof originalLogout === 'function') {
    window.logout = async function () {
      const result = await originalLogout.apply(this, arguments);
      F.languageApplied = false;
      F.tab = 'overview';
      return result;
    };
  }

  // -------------------------------------------------------------------------
  // Language preference
  // -------------------------------------------------------------------------

  async function savePreferences(language) {
    if (!state || !state.user) return;
    try {
      await apiFeature('/api/me/preferences', {
        method: 'PUT',
        body: {
          language: language || I.current,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        }
      });
    } catch (err) { console.warn('Preference save failed:', err.message); }
  }

  window.egChangeLanguage = async function (event) {
    // setLanguage() dispatches elderguard:languagechange, which already
    // rebuilds the panels. Calling rebuildPanels() here would do it twice.
    const language = I.setLanguage(event.target.value);
    renderFeaturePanels();
    await savePreferences(language);
  };

  async function applyUserLanguage() {
    F.languageApplied = true;
    const language = state && state.user && state.user.language;
    // Avoid a needless rebuild when the saved language is already active;
    // otherwise an open form would close during login/refresh.
    const effective = language && I.current !== language
      ? I.setLanguage(language)
      : I.current;
    const select = $('eg-language');
    if (select) select.value = effective;
    await savePreferences(effective);
  }

  document.addEventListener('elderguard:languagechange', () => {
    const select = $('eg-language');
    if (select) select.value = I.current;
    rebuildPanels();
    renderFeaturePanels();
  });

  // -------------------------------------------------------------------------
  // Realtime updates (independent of the MVP's own SSE connection)
  // -------------------------------------------------------------------------

  function setupSse() {
    if (F.sse || typeof EventSource === 'undefined') return;
    try {
      F.sse = new EventSource('/api/events');
      F.sse.onmessage = event => {
        let payload;
        try { payload = JSON.parse(event.data); } catch (_) { return; }
        if (!payload || payload.type === 'CONNECTED') return;
        const data = payload.data || {};
        const names = {
          APPOINTMENT_REMINDER: data.lead_hours === 1 ? 'notif_appt_1_title' : 'notif_appt_24_title',
          REFILL_ALERT: 'notif_refill_title',
          APPOINTMENTS_UPDATED: 'appointments',
          STOCK_UPDATED: 'stock',
          MEDICATIONS_UPDATED: 'medicines'
        };
        if (names[payload.type]) {
          const message = t(names[payload.type]);
          if (payload.type === 'REFILL_ALERT') {
            const body = t('notif_refill_body', {
              name: data.name || '', quantity: data.quantity ?? ''
            });
            F.refillBannerDismissed = false;
            showToast(message, body, 'warning');
            if (window.playChime) playChime();
            if (window.speak) speak(`${message}. ${body}`);
            if (window.desktopNotify) desktopNotify(message, body);
            if (window.refresh) refresh();
          } else if (payload.type === 'APPOINTMENT_REMINDER') {
            showToast(message, t('notif_appt_body', {
              name: data.doctor_name || '', hospital: data.hospital || ''
            }), 'warning');
            if (window.playChime) playChime();
            if (window.desktopNotify) desktopNotify(message, t('notif_appt_body', {
              name: data.doctor_name || '', hospital: data.hospital || ''
            }));
          }
          clearTimeout(F.refreshTimer);
          F.refreshTimer = setTimeout(() => refreshFeatures(), 250);
        }
      };
    } catch (_) { /* SSE is an enhancement; polling via refresh still works. */ }
  }

  // -------------------------------------------------------------------------
  // Bootstrap after the inline MVP script has authenticated the user.
  // -------------------------------------------------------------------------

  window.addEventListener('load', async () => {
    I.initLanguage();
    buildUI();
    for (let attempt = 0; attempt < 60 && !(state && state.user); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (state && state.user) {
      await applyUserLanguage();
      await refreshFeatures();
    }
  });
})();
