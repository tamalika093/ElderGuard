/*
 * ElderGuard central translation system.
 *
 * Every visible string used by the new features lives here. Static markup in
 * index.html is translated through the STATIC_TEXT map below, so user-entered
 * content (medicine names, appointment notes, etc.) is never rewritten.
 */
(function () {
  'use strict';

  const I18N = {
    en: {
      tagline: 'Care Beyond Distance',
      sign_in: 'Sign in', create_account: 'Create account', email: 'Email',
      password: 'Password', phone: 'Phone', your_name: 'Your name', i_am: 'I am a',
      patient_role: 'Patient / Elderly user', caregiver_role: 'Family member / Caregiver',
      provider_role: 'Healthcare provider', facility_name: 'Facility name',
      facility_address: 'Facility address', facility_city: 'Facility city', city: 'City',
      show: 'Show', hide: 'Hide', sign_out: 'Sign out', notifications: 'Notifications',
      mark_all_read: 'Mark all read', no_notifications: 'No notifications yet.',
      up_to_date: "You're up to date", unread: 'unread', language: 'Language',
      live: 'Live', connecting: 'Connecting', reconnecting: 'Reconnecting',
      got_it: 'Got it', refresh: 'Refresh', view_profile: 'View profile',
      edit_profile: 'Edit profile', close: 'Close', save_changes: 'Save changes',
      edit: 'Edit', cancel: 'Cancel', delete: 'Delete', add: 'Add', save: 'Save',
      today: 'Today', overview: 'Overview', medicines: 'Medicines',
      appointments: 'Appointments', calendar: 'Calendar', stock: 'Medicine stock',
      next: 'Next', previous: 'Previous', none: 'None', yes: 'Yes', no: 'No',
      not_set: 'Not set', loading: 'Loading…', error: 'Something went wrong',
      success: 'Saved successfully',
      care_plan: 'Care plan', health_tools: 'Health tools',

      caregiver_workspace: 'Caregiver workspace', caregiver_dashboard: 'Your care dashboard',
      caregiver_sub: 'Plan medicines, appointments and refills in one calm place.',
      patient_home: 'Patient home', good_day: 'Good day',
      patient_sub: 'Your medicines, appointments and family messages — all in one reassuring place.',
      todays_progress: "Today's progress", medicines_count: 'Medicines',
      active_patients: 'Active patients', open_emergencies: 'Open emergencies',
      todays_meds: "Today's medicines", instant_alert: 'Instant family alert',
      one_tap: 'One tap, sent now', send_alert: 'Send alert',
      optional_message: 'Optional message', emergency_status: 'Emergency status',
      family_connection: 'Family connection', my_profile: 'My profile',
      recent_activity: 'Recent activity', messages_family: 'Messages from family',
      emergency: 'Emergency', press_hold: 'Press and hold for 2 seconds',
      sos_holding: 'Keep holding...', sos_sending: 'Sending emergency request...',
      sos_voice: 'Emergency request sent to your contacts and participating facilities.',
      medical_id: 'Medical ID', emergency_contacts: 'Emergency contacts',
      family_access: 'Family access', generate_invite: 'Generate invite code',
      no_meds: 'No medicines scheduled yet.', no_alerts: 'No alerts yet.',
      no_contacts: 'No contacts added.', no_family_requests: 'No family requests.',
      no_activity: 'No activity yet.', no_requests: 'No requests yet',
      taken: 'Taken', due: 'Due', missed: 'Missed', snoozed: 'Snoozed',
      taken_today: 'Taken today', new_messages: 'New messages',
      scheduled: 'Scheduled', seen: 'Seen', verified: 'Verified', unverified: 'Unverified',
      verify: 'Verify', clear_requests: 'Clear', clear_activity: 'Clear',
      success_contact_verified: 'Contact verified.',
      success_requests_cleared: 'Emergency requests cleared.',
      success_activity_cleared: 'Recent activity cleared.',
      clear_requests_confirm: 'Clear all emergency requests?',
      clear_activity_confirm: 'Clear all recent activity?',

      med_name: 'Medicine name', dosage: 'Dose', description: 'Description / purpose',
      start_date: 'Start date', duration_type: 'Medication duration',
      continuous: 'Continuous (no end date)', fixed_duration: 'Fixed duration',
      end_date: 'End date', duration_days: 'Number of days',
      reminder_frequency: 'Reminder frequency', once_daily: 'Once daily',
      twice_daily: 'Twice daily', three_daily: 'Three times daily',
      custom_frequency: 'Custom', repeat_days: 'Repeat on these days',
      reminder_times: 'Reminder times', add_time: 'Add another time',
      notification_type: 'Notification type', in_app: 'In-app notification',
      push: 'Push notification (where supported)', alarm: 'Alarm / sound (where supported)',
      instructions: 'Instructions', condition: 'Condition / purpose',
      save_schedule: 'Save schedule', edit_medication: 'Edit medication',
      delete_medication: 'Delete medication', med_details: 'Medication details',
      upcoming_doses: 'Upcoming doses', history: 'Medication history',
      no_upcoming: 'No upcoming doses.', no_history: 'No medication history yet.',
      clear_all: 'Clear all', clear_history_confirm: 'Clear all medication history? This cannot be undone.',
      reminder_times_help: 'Choose the exact times this medicine should be taken.',
      repeat_help: 'Leave all days selected for every day.',
      linked_medication: 'Link to medication', taken_count: 'Taken',
      missed_count: 'Missed', pending_count: 'Pending',

      appt_section: 'Doctor appointments', doctor_name: "Doctor's name",
      hospital_clinic: 'Hospital / clinic', appointment_date: 'Appointment date',
      appointment_time: 'Appointment time', reason: 'Reason for appointment',
      notes: 'Additional notes', schedule_appointment: 'Schedule appointment',
      upcoming_appointments: 'Upcoming appointments',
      completed_appointments: 'Completed appointments',
      cancelled_appointments: 'Cancelled appointments',
      no_appointments: 'No appointments in this list.',
      view_details: 'View details', cancel_appointment: 'Cancel appointment',
      edit_appointment: 'Edit appointment', appointment_reminder_24: 'Reminder 24 hours before',
      appointment_reminder_1: 'Reminder 1 hour before',
      appointment_completed: 'Appointment completed automatically.',
      appointment_cancelled: 'Appointment cancelled.',
      past_time_error: 'Appointment time cannot be in the past.',

      calendar_section: 'Calendar', selected_date: 'Selected date',
      no_events: 'Nothing scheduled for this date.', appointment_event: 'Appointment',
      medication_event: 'Medication', item: 'item', items: 'items',

      stock_section: 'Medicine stock & refill alerts', current_quantity: 'Current quantity',
      daily_consumption: 'Daily consumption', refill_threshold: 'Refill threshold',
      refill_date: 'Optional refill date', pharmacy_notes: 'Pharmacy / refill notes',
      units_per_dose: 'Units per dose', add_stock: 'Add stock entry',
      low_stock: 'Low stock', estimated_days_left: 'Estimated days left',
      run_out_estimate: 'Estimated run-out date', no_stock: 'No stock entries yet.',
      refill_needed: 'Refill needed', update_stock: 'Update stock',
      amount_to_add: 'Amount to add', set_quantity: 'Set exact quantity',
      restock: 'Record refill', days_left_unknown: 'Unknown (add daily consumption)',
      low_stock_alert: 'Refill alert: low stock', stock_ok: 'Stock is sufficient',

      notif_due_patient_title: 'Time for your medicine',
      notif_due_caregiver_title: 'Medication due',
      notif_due_body: '{name} {dose} is due now.',
      notif_med_added_title: 'New medicine scheduled',
      notif_med_added_body: '{by} added {name} {dose} at {time}.',
      notif_appt_created_title: 'Appointment scheduled',
      notif_appt_created_body: 'Appointment with {name} at {hospital}.',
      notif_appt_24_title: 'Appointment in 24 hours',
      notif_appt_1_title: 'Appointment in 1 hour',
      notif_appt_body: 'Appointment with {name} at {hospital}.',
      notif_appt_cancelled_title: 'Appointment cancelled',
      notif_appt_cancelled_body: 'Appointment with {name} was cancelled.',
      notif_refill_title: 'Medicine refill needed',
      notif_refill_body: '{name} is low ({quantity} left).',
      success_preferences_saved: 'Language and time zone saved.',
      success_medication_created: 'Medication scheduled.',
      success_medication_updated: 'Medication updated.',
      success_medication_deleted: 'Medication removed.',
      success_appointment_created: 'Appointment scheduled.',
      success_appointment_updated: 'Appointment updated.',
      success_appointment_cancelled: 'Appointment cancelled.',
      success_appointment_deleted: 'Appointment deleted.',
      success_stock_created: 'Stock entry added.',
      success_stock_updated: 'Stock updated.',
      success_stock_refilled: 'Stock quantity updated.',
      success_stock_deleted: 'Stock entry removed.',
      success_history_deleted: 'Medication history entry removed.',
      success_history_cleared: 'Medication history cleared.',
      error_generic: 'Please check the information and try again.',
      error_unauthorized: 'You are not authorized for this patient.',
      error_not_found: 'Record not found.',
      mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun'
    },

    bn: {
      tagline: 'দূর থেকে যত্ন',
      sign_in: 'সাইন ইন', create_account: 'অ্যাকাউন্ট তৈরি করুন', email: 'ইমেইল',
      password: 'পাসওয়ার্ড', phone: 'ফোন', your_name: 'আপনার নাম', i_am: 'আমি একজন',
      patient_role: 'রোগী / বয়স্ক ব্যবহারকারী', caregiver_role: 'পরিবারের সদস্য / যত্নশীল',
      provider_role: 'স্বাস্থ্য সেবা প্রদানকারী', facility_name: 'সুবিধার নাম',
      facility_address: 'সুবিধার ঠিকানা', facility_city: 'সুবিধার শহর', city: 'শহর',
      show: 'দেখান', hide: 'লুকান', sign_out: 'সাইন আউট', notifications: 'বিজ্ঞপ্তি',
      mark_all_read: 'সব পড়া হয়ে গেছে', no_notifications: 'এখনো কোনো বিজ্ঞপ্তি নেই।',
      up_to_date: 'আপনি আপ টু ডেট', unread: 'অপঠিত', language: 'ভাষা',
      live: 'লাইভ', connecting: 'সংযোগ হচ্ছে', reconnecting: 'আবার সংযোগ হচ্ছে',
      got_it: 'বুঝেছি', refresh: 'রিফ্রেশ', view_profile: 'প্রোফাইল দেখুন',
      edit_profile: 'প্রোফাইল সম্পাদনা', close: 'বন্ধ করুন', save_changes: ' পরিবর্তন সংরক্ষণ',
      edit: 'সম্পাদনা', cancel: 'বাতিল', delete: 'মুছুন', add: 'যোগ করুন', save: 'সংরক্ষণ',
      today: 'আজ', overview: 'সারসংক্ষেপ', medicines: 'ওষুধ',
      appointments: 'অ্যাপয়েন্টমেন্ট', calendar: 'ক্যালেন্ডার', stock: 'ওষুধের মজুদ',
      next: 'পরবর্তী', previous: 'আগের', none: 'কিছু নেই', yes: 'হ্যাঁ', no: 'না',
      not_set: 'নির্ধারিত নেই', loading: 'লোড হচ্ছে…', error: 'কিছু ভুল হয়েছে',
      success: 'সফলভাবে সংরক্ষিত',
      care_plan: 'যত্ন পরিকল্পনা', health_tools: 'স্বাস্থ্য সরঞ্জাম',

      caregiver_workspace: 'যত্নশীলের কর্মক্ষেত্র', caregiver_dashboard: 'আপনার যত্ন ড্যাশবোর্ড',
      caregiver_sub: 'ওষুধ, অ্যাপয়েন্টমেন্ট এবং রিফিল এক জায়গায় পরিকল্পনা করুন।',
      patient_home: 'রোগীর হোম', good_day: 'শুভ দিন',
      patient_sub: 'আপনার ওষুধ, অ্যাপয়েন্টমেন্ট এবং পরিবারের বার্তা — এক জায়গায়।',
      todays_progress: 'আজকের অগ্রগতি', medicines_count: 'ওষুধ',
      active_patients: 'সক্রিয় রোগী', open_emergencies: 'চলমান জরুরি অবস্থা',
      todays_meds: 'আজকের ওষুধ', instant_alert: 'তাৎক্ষণিক পারিবারিক সতর্কতা',
      one_tap: 'এক টিপেই পাঠানো যাবে', send_alert: 'সতর্কতা পাঠান',
      optional_message: 'ঐচ্ছিক বার্তা', emergency_status: 'জরুরি অবস্থা',
      family_connection: 'পারিবারিক সংযোগ', my_profile: 'আমার প্রোফাইল',
      recent_activity: 'সাম্প্রতিক কার্যকলাপ', messages_family: 'পরিবারের বার্তা',
      emergency: 'জরুরি', press_hold: '২ সেকেন্ড চেপে ধরুন',
      sos_holding: 'ধরে রাখুন...', sos_sending: 'জরুরি অনুরোধ পাঠানো হচ্ছে...',
      sos_voice: 'আপনার পরিচিতি এবং অংশগ্রহণকারী সুবিধাগুলোতে জরুরি অনুরোধ পাঠানো হয়েছে।',
      medical_id: 'মেডিকেল আইডি', emergency_contacts: 'জরুরি যোগাযোগ',
      family_access: 'পারিবারিক প্রবেশ', generate_invite: 'আমন্ত্রণ কোড তৈরি করুন',
      no_meds: 'এখনো কোনো ওষুধ নির্ধারিত নেই।', no_alerts: 'এখনো কোনো সতর্কতা নেই।',
      no_contacts: 'কোনো যোগাযোগ যোগ করা হয়নি।', no_family_requests: 'কোনো পারিবারিক অনুরোধ নেই।',
      no_activity: 'এখনো কোনো কার্যকলাপ নেই।', no_requests: 'কোনো অনুরোধ নেই',
      taken: 'খাওয়া হয়েছে', due: 'সময় হয়েছে', missed: 'মিস হয়েছে', snoozed: 'পরে',
      taken_today: 'আজ খাওয়া হয়েছে', new_messages: 'নতুন বার্তা',
      scheduled: 'নির্ধারিত', seen: 'দেখা হয়েছে', verified: 'যাচাইকৃত', unverified: 'অযাচাইকৃত',
      verify: 'যাচাই করুন', clear_requests: 'সাফ করুন', clear_activity: 'সাফ করুন',
      success_contact_verified: 'যোগাযোগ যাচাইকৃত।',
      success_requests_cleared: 'জরুরি অনুরোধ সাফ করা হয়েছে।',
      success_activity_cleared: 'সাম্প্রতিক কার্যকলাপ সাফ করা হয়েছে।',
      clear_requests_confirm: 'সমস্ত জরুরি অনুরোধ সাফ করবেন?',
      clear_activity_confirm: 'সমস্ত সাম্প্রতিক কার্যকলাপ সাফ করবেন?',

      med_name: 'ওষুধের নাম', dosage: 'মাত্রা', description: 'বিবরণ / উদ্দেশ্য',
      start_date: 'শুরুর তারিখ', duration_type: 'ওষুধের সময়কাল',
      continuous: 'ধারাবাহিক (শেষ তারিখ নেই)', fixed_duration: 'নির্দিষ্ট সময়কাল',
      end_date: 'শেষ তারিখ', duration_days: 'দিনের সংখ্যা',
      reminder_frequency: 'মনে করিয়ে দেওয়ার ফ্রিকোয়েন্সি', once_daily: 'দিনে একবার',
      twice_daily: 'দিনে দুইবার', three_daily: 'দিনে তিনবার',
      custom_frequency: 'কাস্টম', repeat_days: 'এই দিনগুলিতে পুনরাবৃত্তি',
      reminder_times: 'মনে করিয়ে দেওয়ার সময়', add_time: 'আর একটি সময় যোগ করুন',
      notification_type: 'বিজ্ঞপ্তির ধরন', in_app: 'অ্যাপের ভেতরে বিজ্ঞপ্তি',
      push: 'পুশ বিজ্ঞপ্তি (যেখানে সমর্থিত)', alarm: 'অ্যালার্ম / শব্দ (যেখানে সমর্থিত)',
      instructions: 'নির্দেশনা', condition: 'অবস্থা / উদ্দেশ্য',
      save_schedule: 'সময়সূচী সংরক্ষণ', edit_medication: 'ওষুধ সম্পাদনা',
      delete_medication: 'ওষুধ মুছুন', med_details: 'ওষুধের বিবরণ',
      upcoming_doses: 'আগামী ডোজ', history: 'ওষুধের ইতিহাস',
      no_upcoming: 'কোনো আগামী ডোজ নেই।', no_history: 'এখনো ওষুধের ইতিহাস নেই।',
      clear_all: 'সব মুছুন', clear_history_confirm: 'সম্পূর্ণ ওষুধের ইতিহাস মুছে ফেলবেন? এটি ফিরিয়ে আনা যাবে না।',
      reminder_times_help: 'ওষুধটি কখন খেতে হবে তার নির্দিষ্ট সময় বেছে নিন।',
      repeat_help: 'প্রতিদিনের জন্য সব দিন নির্বাচিত রাখুন।',
      linked_medication: 'ওষুধের সাথে সংযোগ', taken_count: 'খাওয়া হয়েছে',
      missed_count: 'মিস হয়েছে', pending_count: 'অপেক্ষমাণ',

      appt_section: 'ডাক্তারের অ্যাপয়েন্টমেন্ট', doctor_name: 'ডাক্তারের নাম',
      hospital_clinic: 'হাসপাতাল / ক্লিনিক', appointment_date: 'অ্যাপয়েন্টমেন্টের তারিখ',
      appointment_time: 'অ্যাপয়েন্টমেন্টের সময়', reason: 'কারণ',
      notes: 'অতিরিক্ত নোট', schedule_appointment: 'অ্যাপয়েন্টমেন্ট নির্ধারণ',
      upcoming_appointments: 'আগামী অ্যাপয়েন্টমেন্ট',
      completed_appointments: 'সম্পন্ন অ্যাপয়েন্টমেন্ট',
      cancelled_appointments: 'বাতিল অ্যাপয়েন্টমেন্ট',
      no_appointments: 'এই তালিকায় কোনো অ্যাপয়েন্টমেন্ট নেই।',
      view_details: 'বিবরণ দেখুন', cancel_appointment: 'অ্যাপয়েন্টমেন্ট বাতিল',
      edit_appointment: 'অ্যাপয়েন্টমেন্ট সম্পাদনা', appointment_reminder_24: '২৪ ঘন্টা আগে মনে করিয়ে দিন',
      appointment_reminder_1: '১ ঘন্টা আগে মনে করিয়ে দিন',
      appointment_completed: 'অ্যাপয়েন্টমেন্ট স্বয়ংক্রিয়ভাবে সম্পন্ন হয়েছে।',
      appointment_cancelled: 'অ্যাপয়েন্টমেন্ট বাতিল হয়েছে।',
      past_time_error: 'অ্যাপয়েন্টমেন্টের সময় অতীত হতে পারে না।',

      calendar_section: 'ক্যালেন্ডার', selected_date: 'নির্বাচিত তারিখ',
      no_events: 'এই তারিখে কিছু নির্ধারিত নেই।', appointment_event: 'অ্যাপয়েন্টমেন্ট',
      medication_event: 'ওষুধ', item: 'আইটেম', items: 'আইটেম',

      stock_section: 'ওষুধের মজুদ ও রিফিল সতর্কতা', current_quantity: 'বর্তমান পরিমাণ',
      daily_consumption: 'দৈনিক ব্যবহার', refill_threshold: 'রিফিল সীমা',
      refill_date: 'ঐচ্ছিক রিফিল তারিখ', pharmacy_notes: 'ফার্মাসি / রিফিল নোট',
      units_per_dose: 'প্রতি ডোজে একক', add_stock: 'মজুদ এন্ট্রি যোগ করুন',
      low_stock: 'কম মজুদ', estimated_days_left: 'আনুমানিক বাকি দিন',
      run_out_estimate: 'আনুমানিক শেষ হওয়ার তারিখ', no_stock: 'এখনো মজুদ এন্ট্রি নেই।',
      refill_needed: 'রিফিল প্রয়োজন', update_stock: 'মজুদ আপডেট',
      amount_to_add: 'যোগ করার পরিমাণ', set_quantity: 'নির্দিষ্ট পরিমাণ সেট করুন',
      restock: 'রিফিল নিবন্ধন', days_left_unknown: 'অজানা (দৈনিক ব্যবহার যোগ করুন)',
      low_stock_alert: 'রিফিল সতর্কতা: কম মজুদ', stock_ok: 'মজুদ যথেষ্ট',

      notif_due_patient_title: 'আপনার ওষুধের সময় হয়েছে',
      notif_due_caregiver_title: 'ওষুধের সময়',
      notif_due_body: '{name} {dose} এর সময় এখন।',
      notif_med_added_title: 'নতুন ওষুধ নির্ধারিত',
      notif_med_added_body: '{by} {time} এ {name} {dose} যোগ করেছেন।',
      notif_appt_created_title: 'অ্যাপয়েন্টমেন্ট নির্ধারিত',
      notif_appt_created_body: '{hospital} এ {name} এর সাথে অ্যাপয়েন্টমেন্ট।',
      notif_appt_24_title: '২৪ ঘন্টার মধ্যে অ্যাপয়েন্টমেন্ট',
      notif_appt_1_title: '১ ঘন্টার মধ্যে অ্যাপয়েন্টমেন্ট',
      notif_appt_body: '{hospital} এ {name} এর সাথে অ্যাপয়েন্টমেন্ট।',
      notif_appt_cancelled_title: 'অ্যাপয়েন্টমেন্ট বাতিল',
      notif_appt_cancelled_body: '{name} এর সাথে অ্যাপয়েন্টমেন্ট বাতিল হয়েছে।',
      notif_refill_title: 'ওষুধ রিফিল প্রয়োজন',
      notif_refill_body: '{name} কমে গেছে ({quantity} বাকি)।',
      success_preferences_saved: 'ভাষা ও সময় অঞ্চল সংরক্ষিত।',
      success_medication_created: 'ওষুধ নির্ধারিত হয়েছে।',
      success_medication_updated: 'ওষুধ আপডেট হয়েছে।',
      success_medication_deleted: 'ওষুধ মুছে ফেলা হয়েছে।',
      success_appointment_created: 'অ্যাপয়েন্টমেন্ট নির্ধারিত হয়েছে।',
      success_appointment_updated: 'অ্যাপয়েন্টমেন্ট আপডেট হয়েছে।',
      success_appointment_cancelled: 'অ্যাপয়েন্টমেন্ট বাতিল হয়েছে।',
      success_appointment_deleted: 'অ্যাপয়েন্টমেন্ট মুছে ফেলা হয়েছে।',
      success_stock_created: 'মজুদ এন্ট্রি যোগ করা হয়েছে।',
      success_stock_updated: 'মজুদ আপডেট হয়েছে।',
      success_stock_refilled: 'মজুদের পরিমাণ আপডেট হয়েছে।',
      success_stock_deleted: 'মজুদ এন্ট্রি মুছে ফেলা হয়েছে।',
      success_history_deleted: 'ওষুধের ইতিহাস এন্ট্রি মুছে ফেলা হয়েছে।',
      success_history_cleared: 'ওষুধের ইতিহাস মুছে ফেলা হয়েছে।',
      error_generic: 'তথ্য পর্যালোচনা করে আবার চেষ্টা করুন।',
      error_unauthorized: 'আপনি এই রোগীর জন্য অনুমোদিত নন।',
      error_not_found: 'রেকর্ড পাওয়া যায়নি।',
      mon: 'সোম', tue: 'মঙ্গল', wed: 'বুধ', thu: 'বৃহঃ', fri: 'শুক্র', sat: 'শনি', sun: 'রবি'
    },

    hi: {
      tagline: 'दूर से देखभाल',
      sign_in: 'साइन इन', create_account: 'खाता बनाएँ', email: 'ईमेल',
      password: 'पासवर्ड', phone: 'फ़ोन', your_name: 'आपका नाम', i_am: 'मैं हूँ',
      patient_role: 'मरीज़ / वृद्ध उपयोगकर्ता', caregiver_role: 'परिवार का सदस्य / देखभालकर्ता',
      provider_role: 'स्वास्थ्य सेवा प्रदाता', facility_name: 'सुविधा का नाम',
      facility_address: 'सुविधा का पता', facility_city: 'सुविधा का शहर', city: 'शहर',
      show: 'दिखाएँ', hide: 'छिपाएँ', sign_out: 'साइन आउट', notifications: 'सूचनाएँ',
      mark_all_read: 'सभी पढ़ा हुआ करें', no_notifications: 'अभी कोई सूचना नहीं है।',
      up_to_date: 'आप अद्यतन हैं', unread: 'अपठित', language: 'भाषा',
      live: 'लाइव', connecting: 'कनेक्ट हो रहा है', reconnecting: 'फिर से कनेक्ट हो रहा है',
      got_it: 'समझ गया', refresh: 'रिफ़्रेश', view_profile: 'प्रोफ़ाइल देखें',
      edit_profile: 'प्रोफ़ाइल संपादित करें', close: 'बंद करें', save_changes: 'बदलाव सहेजें',
      edit: 'संपादित करें', cancel: 'रद्द करें', delete: 'हटाएँ', add: 'जोड़ें', save: 'सहेजें',
      today: 'आज', overview: 'सारांश', medicines: 'दवाएँ',
      appointments: 'अपॉइंटमेंट', calendar: 'कैलेंडर', stock: 'दवा स्टॉक',
      next: 'अगला', previous: 'पिछला', none: 'कोई नहीं', yes: 'हाँ', no: 'नहीं',
      not_set: 'सेट नहीं', loading: 'लोड हो रहा है…', error: 'कुछ गलत हो गया',
      success: 'सफलतापूर्वक सहेजा गया',
      care_plan: 'देखभाल योजना', health_tools: 'स्वास्थ्य उपकरण',

      caregiver_workspace: 'देखभालकर्ता कार्यक्षेत्र', caregiver_dashboard: 'आपका देखभाल डैशबोर्ड',
      caregiver_sub: 'दवाएँ, अपॉइंटमेंट और रिफ़िल एक ही जगह से देखें।',
      patient_home: 'मरीज़ होम', good_day: 'शुभ दिन',
      patient_sub: 'आपकी दवाएँ, अपॉइंटमेंट और परिवार के संदेश — एक ही जगह।',
      todays_progress: 'आज की प्रगति', medicines_count: 'दवाएँ',
      active_patients: 'सक्रिय मरीज़', open_emergencies: 'चल रही आपदाएँ',
      todays_meds: 'आज की दवाएँ', instant_alert: 'तुरंत परिवार सूचना',
      one_tap: 'एक टैप में भेजें', send_alert: 'सूचना भेजें',
      optional_message: 'वैकल्पिक संदेश', emergency_status: 'आपदा स्थिति',
      family_connection: 'परिवार कनेक्शन', my_profile: 'मेरी प्रोफ़ाइल',
      recent_activity: 'हाल की गतिविधि', messages_family: 'परिवार के संदेश',
      emergency: 'आपदा', press_hold: '2 सेकंड दबाकर रखें',
      sos_holding: 'पकड़े रखें...', sos_sending: 'आपदा अनुरोध भेजा जा रहा है...',
      sos_voice: 'आपके संपर्कों और भाग लेने वाली सुविधाओं को आपदा अनुरोध भेज दिया गया है।',
      medical_id: 'मेडिकल आईडी', emergency_contacts: 'आपदा संपर्क',
      family_access: 'परिवार पहुँच', generate_invite: 'आमंत्रण कोड बनाएँ',
      no_meds: 'अभी कोई दवा निर्धारित नहीं है।', no_alerts: 'अभी कोई सूचना नहीं है।',
      no_contacts: 'कोई संपर्क नहीं जोड़ा गया।', no_family_requests: 'कोई परिवार अनुरोध नहीं है।',
      no_activity: 'अभी कोई गतिविधि नहीं है।', no_requests: 'कोई अनुरोध नहीं',
      taken: 'ली गई', due: 'समय हो गया', missed: 'छूट गई', snoozed: 'स्थगित',
      taken_today: 'आज ली गईं', new_messages: 'नए संदेश',
      scheduled: 'निर्धारित', seen: 'देखा गया', verified: 'सत्यापित', unverified: 'असत्यापित',
      verify: 'सत्यापित करें', clear_requests: 'साफ़ करें', clear_activity: 'साफ़ करें',
      success_contact_verified: 'संपर्क सत्यापित हो गया।',
      success_requests_cleared: 'आपदा अनुरोध साफ़ कर दिए गए।',
      success_activity_cleared: 'हाल की गतिविधि साफ़ कर दी गई।',
      clear_requests_confirm: 'सभी आपदा अनुरोध साफ़ करें?',
      clear_activity_confirm: 'सभी हाल की गतिविधियाँ साफ़ करें?',

      med_name: 'दवा का नाम', dosage: 'खुराक', description: 'विवरण / उद्देश्य',
      start_date: 'प्रारंभ तिथि', duration_type: 'दवा की अवधि',
      continuous: 'निरंतर (कोई अंतिम तिथि नहीं)', fixed_duration: 'निर्धारित अवधि',
      end_date: 'अंतिम तिथि', duration_days: 'दिनों की संख्या',
      reminder_frequency: 'रिमाइंडर आवृत्ति', once_daily: 'दिन में एक बार',
      twice_daily: 'दिन में दो बार', three_daily: 'दिन में तीन बार',
      custom_frequency: 'कस्टम', repeat_days: 'इन दिनों दोहराएँ',
      reminder_times: 'रिमाइंडर समय', add_time: 'एक और समय जोड़ें',
      notification_type: 'सूचना प्रकार', in_app: 'ऐप में सूचना',
      push: 'पुश सूचना (जहाँ समर्थित)', alarm: 'अलार्म / ध्वनि (जहाँ समर्थित)',
      instructions: 'निर्देश', condition: 'स्थिति / उद्देश्य',
      save_schedule: 'अनुसूची सहेजें', edit_medication: 'दवा संपादित करें',
      delete_medication: 'दवा हटाएँ', med_details: 'दवा विवरण',
      upcoming_doses: 'आगामी खुराक', history: 'दवा इतिहास',
      no_upcoming: 'कोई आगामी खुराक नहीं है।', no_history: 'अभी दवा इतिहास नहीं है।',
      clear_all: 'सभी हटाएँ', clear_history_confirm: 'पूरा दवा इतिहास हटाएँ? इसे वापस नहीं लाया जा सकता।',
      reminder_times_help: 'दवा लेने के सटीक समय चुनें।',
      repeat_help: 'हर दिन के लिए सभी दिन चुने रखें।',
      linked_medication: 'दवा से जोड़ें', taken_count: 'ली गई',
      missed_count: 'छूटी', pending_count: 'लंबित',

      appt_section: 'डॉक्टर अपॉइंटमेंट', doctor_name: 'डॉक्टर का नाम',
      hospital_clinic: 'अस्पताल / क्लिनिक', appointment_date: 'अपॉइंटमेंट तिथि',
      appointment_time: 'अपॉइंटमेंट समय', reason: 'कारण',
      notes: 'अतिरिक्त नोट', schedule_appointment: 'अपॉइंटमेंट तय करें',
      upcoming_appointments: 'आगामी अपॉइंटमेंट',
      completed_appointments: 'पूरे हुए अपॉइंटमेंट',
      cancelled_appointments: 'रद्द अपॉइंटमेंट',
      no_appointments: 'इस सूची में कोई अपॉइंटमेंट नहीं है।',
      view_details: 'विवरण देखें', cancel_appointment: 'अपॉइंटमेंट रद्द करें',
      edit_appointment: 'अपॉइंटमेंट संपादित करें', appointment_reminder_24: '24 घंटे पहले याद दिलाएँ',
      appointment_reminder_1: '1 घंटे पहले याद दिलाएँ',
      appointment_completed: 'अपॉइंटमेंट स्वतः पूर्ण हो गया।',
      appointment_cancelled: 'अपॉइंटमेंट रद्द हो गया।',
      past_time_error: 'अपॉइंटमेंट समय अतीत में नहीं हो सकता।',

      calendar_section: 'कैलेंडर', selected_date: 'चुनी हुई तिथि',
      no_events: 'इस तिथि पर कुछ निर्धारित नहीं है।', appointment_event: 'अपॉइंटमेंट',
      medication_event: 'दवा', item: 'आइटम', items: 'आइटम',

      stock_section: 'दवा स्टॉक और रिफ़िल अलर्ट', current_quantity: 'वर्तमान मात्रा',
      daily_consumption: 'दैनिक खपत', refill_threshold: 'रिफ़िल सीमा',
      refill_date: 'वैकल्पिक रिफ़िल तिथि', pharmacy_notes: 'फार्मेसी / रिफ़िल नोट',
      units_per_dose: 'प्रति खुराक इकाई', add_stock: 'स्टॉक entries जोड़ें',
      low_stock: 'कम स्टॉक', estimated_days_left: 'अनुमानित बचे दिन',
      run_out_estimate: 'अनुमानित समाप्ति तिथि', no_stock: 'अभी कोई स्टॉक entry नहीं है।',
      refill_needed: 'रिफ़िल ज़रूरी', update_stock: 'स्टॉक अपडेट करें',
      amount_to_add: 'जोड़ने की मात्रा', set_quantity: 'सटीक मात्रा सेट करें',
      restock: 'रिफ़िल दर्ज करें', days_left_unknown: 'अज्ञात (दैनिक खपत जोड़ें)',
      low_stock_alert: 'रिफ़िल अलर्ट: कम स्टॉक', stock_ok: 'स्टॉक पर्याप्त है',

      notif_due_patient_title: 'आपकी दवा का समय हो गया',
      notif_due_caregiver_title: 'दवा का समय',
      notif_due_body: '{name} {dose} का समय हो गया है।',
      notif_med_added_title: 'नई दवा निर्धारित',
      notif_med_added_body: '{by} ने {time} पर {name} {dose} जोड़ी।',
      notif_appt_created_title: 'अपॉइंटमेंट तय',
      notif_appt_created_body: '{hospital} में {name} से अपॉइंटमेंट।',
      notif_appt_24_title: '24 घंटे में अपॉइंटमेंट',
      notif_appt_1_title: '1 घंटे में अपॉइंटमेंट',
      notif_appt_body: '{hospital} में {name} से अपॉइंटमेंट।',
      notif_appt_cancelled_title: 'अपॉइंटमेंट रद्द',
      notif_appt_cancelled_body: '{name} से अपॉइंटमेंट रद्द हो गया।',
      notif_refill_title: 'दवा रिफ़िल ज़रूरी',
      notif_refill_body: '{name} कम है ({quantity} शेष)।',
      success_preferences_saved: 'भाषा और समयक्षेत्र सहेजे गए।',
      success_medication_created: 'दवा निर्धारित हो गई।',
      success_medication_updated: 'दवा अपडेट हो गई।',
      success_medication_deleted: 'दवा हटा दी गई।',
      success_appointment_created: 'अपॉइंटमेंट तय हो गया।',
      success_appointment_updated: 'अपॉइंटमेंट अपडेट हो गया।',
      success_appointment_cancelled: 'अपॉइंटमेंट रद्द हो गया।',
      success_appointment_deleted: 'अपॉइंटमेंट हटाया गया।',
      success_stock_created: 'स्टॉक entry जोड़ी गई।',
      success_stock_updated: 'स्टॉक अपडेट हो गया।',
      success_stock_refilled: 'स्टॉक मात्रा अपडेट हो गई।',
      success_stock_deleted: 'स्टॉक entry हटाई गई।',
      success_history_deleted: 'दवा इतिहास प्रविष्टि हटाई गई।',
      success_history_cleared: 'दवा इतिहास साफ़ हो गया।',
      error_generic: 'जानकारी जाँचें और फिर से कोशिश करें।',
      error_unauthorized: 'आप इस मरीज़ के लिए अधिकृत नहीं हैं।',
      error_not_found: 'रिकॉर्ड नहीं मिला।',
      mon: 'सोम', tue: 'मंगल', wed: 'बुध', thu: 'गुरु', fri: 'शुक्र', sat: 'शनि', sun: 'रवि'
    }
  };

  // Additional labels that are written directly in the legacy index.html
  // markup. Keeping them here avoids touching the original inline app code.
  const EXTRA = {
    patient_label: ['Patient', 'রোগী', 'रोगी'],
    name_label: ['Name:', 'নাম:', 'नाम:'],
    caregivers_label: ['Connected caregivers:', 'সংযুক্ত যত্নশীল:', 'जुड़े देखभालकर्ता:'],
    blood_group: ['Blood group:', 'রক্তের গ্রুপ:', 'रक्त समूह:'],
    allergies_label: ['Allergies:', 'অ্যালার্জি:', 'एलर्जी:'],
    none_recorded: ['None recorded', 'কিছু রেকর্ড নেই', 'कुछ दर्ज नहीं'],
    conditions_label: ['Conditions:', 'অবস্থা:', 'स्थितियाँ:'],
    doctor_label: ['Doctor:', 'ডাক্তার:', 'डॉक्टर:'],
    share_in_sos_label: ['Share in SOS:', 'SOS-এ শেয়ার:', 'SOS में साझा करें:'],
    share_medical: ['Share medical info in an SOS', 'SOS-এ চিকিৎসা তথ্য শেয়ার করুন', 'SOS में चिकित्सा जानकारी साझा करें'],
    sos_help: ["Shares your location with approved contacts and nearby participating facilities.",
      'অনুমোদিত যোগাযোগ এবং নিকটবর্তী অংশগ্রহণকারী সুবিধার সাথে আপনার অবস্থান শেয়ার করে।',
      'स्वीकृत संपर्कों और आस-पास की भागीदार सुविधाओं के साथ आपका स्थान साझा करता है।'],
    invite_help: ["Share this code with your caregiver. When they enter it, their request will appear below for you to approve.",
      'এই কোডটি আপনার যত্নশীলের সাথে শেয়ার করুন। তিনি এটি দিলে অনুরোধটি নিচে দেখা যাবে।',
      'यह कोड अपने देखभालकर्ता को दें। उन्हें दर्ज करते ही अनुरोध नीचे दिखेगा।'],
    invite_request_help: ['Ask the patient for their invite code, then enter it here.',
      'রোগীর কাছ থেকে আমন্ত্রণ কোড নিন, তারপর এখানে দিন।',
      'मरीज़ से आमंत्रण कोड लें, फिर यहाँ दर्ज करें।'],
    approval_help: ['Access becomes active only after the patient approves your request.',
      'রোগী অনুরোধ অনুমোদন করলেই প্রবেশ সক্রিয় হয়।',
      'मरीज़ के अनुमोदन के बाद ही पहुँच सक्रिय होती है।'],
    delivery_help: ["Delivery status is shown in activity. In-app delivery is instant while the patient's page is open.",
      'ডেলিভারি স্থিতি কার্যকলাপে দেখানো হয়। রোগীর পৃষ্ঠা খোলা থাকলে অ্যাপের ভেতরে ডেলিভারি তাৎক্ষণিক।',
      'डिलीवरी स्थिति गतिविधि में दिखती है। मरीज़ का पेज खुला होने पर ऐप में डिलीवरी तुरंत होती है।'],
    account_details: ['Account details', 'অ্যাকাউন্টের বিবরণ', 'खाता विवरण'],
    account_help: ['Email and role are fixed after signup. Contact an administrator if they need changing.',
      'সাইনআপের পর ইমেইল ও ভূমিকা বদলানো যাবে না। পরিবর্তন দরকারে প্রশাসকের সাথে যোগাযোগ করুন।',
      'साइनअप के बाद ईमेल और भूमिका बदली नहीं जा सकती। बदलाव के लिए प्रशासक से संपर्क करें।'],
    request: ['Request', 'অনুরোধ', 'अनुरोध'],
    request_desk_help: ['Requests are recorded here for your desk to acknowledge or decline. This never dispatches an ambulance or medical service.',
      'অনুরোধগুলো এখানে রেকর্ড হয় যাতে আপনার ডেস্ক স্বীকার বা প্রত্যাখ্যান করতে পারে। এটি কখনো অ্যাম্বুলেন্স বা চিকিৎসা সেবা পাঠায় না।',
      'अनुरोध यहाँ दर्ज होते हैं ताकि आपका डेस्क स्वीकार या अस्वीकार कर सके। यह कभी एम्बुलेंस या चिकित्सा सेवा नहीं भेजता।'],
    no_dispatch_help: ['This screen reports delivery and acknowledgement only. It never confirms an ambulance or medical dispatch.',
      'এই পর্দা শুধু ডেলিভারি ও স্বীকারোক্তি দেখায়। এটি অ্যাম্বুলেন্স বা চিকিৎসা ডিসপ্যাচ নিশ্চিত করে না।',
      'यह स्क्रीन केवल डिलीवरी और स्वीकारोक्ति दिखाती है। यह एम्बुलेंस या चिकित्सा डिस्पैच की पुष्टि नहीं करती।']
  };
  Object.entries(EXTRA).forEach(([key, values]) => {
    I18N.en[key] = values[0];
    I18N.bn[key] = values[1];
    I18N.hi[key] = values[2];
  });

  // Exact static strings from index.html → translation key. Only text nodes
  // that exactly match are changed, so patient-entered values stay untouched.
  const STATIC_TEXT = {
    'Care Beyond Distance.': 'tagline', 'Care Beyond Distance': 'tagline',
    'Sign in': 'sign_in', 'Create account': 'create_account',
    'Your name': 'your_name', 'I am a': 'i_am',
    'Patient / Elderly user': 'patient_role', 'Family member / Caregiver': 'caregiver_role',
    'Healthcare provider (participating facility)': 'provider_role',
    'Facility name': 'facility_name', 'Facility address': 'facility_address',
    'Facility city': 'facility_city', 'City': 'city', 'Email': 'email',
    'Password': 'password', 'Show': 'show', 'Hide': 'hide', 'Phone': 'phone',
    'Sign out': 'sign_out', 'Notifications': 'notifications',
    'Mark all read': 'mark_all_read', "You're up to date": 'up_to_date',
    'Connecting': 'connecting', 'Live': 'live', 'Reconnecting': 'reconnecting',
    'Got it': 'got_it', 'Refresh': 'refresh', 'View profile': 'view_profile',
    'Caregiver workspace': 'caregiver_workspace', 'Your care dashboard': 'caregiver_dashboard',
    'Plan medicines, send instant family alerts, and watch emergency status in one calm place.':
      'caregiver_sub',
    'Medicines': 'medicines', 'Active patients': 'active_patients',
    'Open emergencies': 'open_emergencies', "+ Add": 'add',
    'Today\'s medicines': 'todays_meds', 'Instant family alert': 'instant_alert',
    'One tap, sent now': 'one_tap', 'Optional message': 'optional_message',
    'Send alert': 'send_alert', 'Emergency status': 'emergency_status',
    'Family connection': 'family_connection', 'My profile': 'my_profile',
    'Open': 'view_profile', 'Recent activity': 'recent_activity',
    'Patient home': 'patient_home', 'Good day': 'good_day',
    'Your medicines, family messages and emergency help — all in one reassuring place.':
      'patient_sub',
    "Today's progress": 'todays_progress', 'My medicines today': 'todays_meds',
    'Messages from family': 'messages_family', 'Emergency': 'emergency',
    'Press and hold for 2 seconds': 'press_hold', 'View / Edit': 'edit_profile',
    'Medical ID': 'medical_id', 'Emergency contacts': 'emergency_contacts',
    'Add contact': 'add', 'Family access': 'family_access',
    'Generate invite code': 'generate_invite', 'Provider workspace': 'caregiver_workspace',
    'Facility request desk': 'caregiver_dashboard',
    'Review SOS requests routed to your registered desk. Acknowledge or decline only — no dispatch is performed.':
      'caregiver_sub',
    'Open requests': 'open_emergencies', 'Acknowledged': 'seen', 'Total requests': 'no_requests',
    'Your facility request desk': 'facility_name', 'Incoming emergency requests': 'no_requests',
    'No medicines scheduled yet.': 'no_meds', 'No medicines scheduled.': 'no_meds',
    'No alerts yet.': 'no_alerts', 'No contacts added.': 'no_contacts',
    'No family requests.': 'no_family_requests', 'No activity yet.': 'no_activity',
    'No emergency requests.': 'no_requests', 'No requests yet': 'no_requests',
    'Taken': 'taken', 'Snooze': 'snoozed', 'Seen': 'seen', 'Got it': 'got_it',
    'Verified': 'verified', 'Unverified': 'unverified', 'Search': 'refresh',
    'PATIENT HOME': 'patient_home', 'Language': 'language', 'Patient': 'patient_label',
    "Today's medicines": 'todays_meds', 'Add': 'add', 'Save schedule': 'save_schedule',
    'Instant family alert': 'instant_alert', 'Emergency status': 'emergency_status',
    'Family connection': 'family_connection', 'My profile': 'my_profile',
    'Recent activity': 'recent_activity', 'Emergency contacts': 'emergency_contacts',
    'Family access': 'family_access', 'Medical ID': 'medical_id', 'Edit': 'edit',
    'Save': 'save', 'No': 'no', 'Edit profile': 'edit_profile', 'Snoozed': 'snoozed',
    'Messages from family': 'messages_family', 'Name:': 'name_label', 'City:': 'city',
    'Connected caregivers:': 'caregivers_label', 'Medicines:': 'medicines',
    'Blood group:': 'blood_group', 'Not set': 'not_set', 'Allergies:': 'allergies_label',
    'None recorded': 'none_recorded', 'Conditions:': 'conditions_label',
    'Doctor:': 'doctor_label', 'Share in SOS:': 'share_in_sos_label',
    'Share medical info in an SOS': 'share_medical',
    'Shares your location with approved contacts and nearby participating facilities.': 'sos_help',
    'Share this code with your caregiver. When they enter it, their request will appear below for you to approve.': 'invite_help',
    'Ask the patient for their invite code, then enter it here.': 'invite_request_help',
    'Access becomes active only after the patient approves your request.': 'approval_help',
    'Delivery status is shown in activity. In-app delivery is instant while the patient\'s page is open.': 'delivery_help',
    'Plan medicines, appointments and refills in one calm place.': 'caregiver_sub',
    'Account details': 'account_details', 'Full name': 'your_name',
    'Email and role are fixed after signup. Contact an administrator if they need changing.': 'account_help',
    'Save changes': 'save_changes', 'Cancel': 'cancel', 'Close': 'close',
    'Request': 'request',
    'Requests are recorded here for your desk to acknowledge or decline. This never dispatches an ambulance or medical service.': 'request_desk_help',
    'This screen reports delivery and acknowledgement only. It never confirms an ambulance or medical dispatch.': 'no_dispatch_help',
    'Your medicines, appointments and family messages — all in one reassuring place.': 'patient_sub'
  };

  const STATIC_PLACEHOLDER = {
    'e.g. Anita Sharma': 'your_name', 'Registered clinic / hospital desk': 'facility_name',
    'Street / area': 'facility_address', 'e.g. New Delhi': 'city',
    'you@example.com': 'email', 'At least 6 characters': 'password', '+91 ...': 'phone',
    'Medicine name': 'med_name', 'Dose, e.g. 500mg': 'dosage', 'Instructions': 'instructions',
    'Optional message': 'optional_message', "Enter patient's invite code": 'language',
    'Blood group': 'not_set', 'Allergies (comma separated)': 'description',
    'Conditions': 'condition', 'Doctor name': 'doctor_name', 'Doctor phone': 'phone',
    'Contact name': 'your_name', 'Phone number': 'phone', 'Relation': 'notes'
  };

  let currentLang = 'en';

  function normalize(lang) {
    const value = String(lang || 'en').toLowerCase();
    if (value.startsWith('bn') || value.startsWith(' Bengali')) return 'bn';
    if (value.startsWith('hi')) return 'hi';
    return 'en';
  }

  function t(key, params) {
    const table = I18N[currentLang] || I18N.en;
    let value = table[key];
    if (value === undefined) value = I18N.en[key];
    if (value === undefined) return key;
    if (params) {
      Object.entries(params).forEach(([name, replacement]) => {
        value = value.replace(new RegExp('\\{' + name + '\\}', 'g'), String(replacement ?? ''));
      });
    }
    return value;
  }

  function applyTranslations(root) {
    const scope = root || document;
    if (scope.querySelectorAll) {
      scope.querySelectorAll('[data-i18n]').forEach(el => {
        el.textContent = t(el.getAttribute('data-i18n'));
      });
      scope.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        el.placeholder = t(el.getAttribute('data-i18n-placeholder'));
      });
      scope.querySelectorAll('[data-i18n-title]').forEach(el => {
        el.title = t(el.getAttribute('data-i18n-title'));
      });
      scope.querySelectorAll('[data-i18n-aria-label]').forEach(el => {
        el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
      });
      if (scope === document) {
        // Remember the English source on first translation. Without this, a
        // second language switch would see only the already-translated text.
        document.querySelectorAll('*').forEach(el => {
          if (el.closest('[data-no-i18n]') || el.children.length > 0) return;
          const changedSinceLastPass = el.dataset.i18nVersion === '2' &&
            el.dataset.i18nLast !== undefined && el.textContent !== el.dataset.i18nLast;
          if (el.dataset.i18nVersion !== '2' || changedSinceLastPass) {
            el.dataset.i18nOriginal = el.textContent;
            el.dataset.i18nVersion = '2';
          }
          const key = STATIC_TEXT[(el.dataset.i18nOriginal || '').trim()];
          if (key) el.textContent = t(key);
          el.dataset.i18nLast = el.textContent;
        });
        document.querySelectorAll('[placeholder]').forEach(el => {
          if (el.dataset.i18nPlaceholderVersion !== '2') {
            el.dataset.i18nPlaceholderOriginal = el.placeholder;
            el.dataset.i18nPlaceholderVersion = '2';
          }
          const key = STATIC_PLACEHOLDER[el.dataset.i18nPlaceholderOriginal];
          if (key) el.placeholder = t(key);
        });
      }
    }
  }

  function setLanguage(lang, persist) {
    currentLang = normalize(lang);
    document.documentElement.lang = currentLang === 'bn' ? 'bn' : currentLang === 'hi' ? 'hi' : 'en';
    if (persist !== false) {
      try { localStorage.setItem('elderguard.language', currentLang); } catch (_) {}
    }
    applyTranslations(document);
    document.dispatchEvent(new CustomEvent('elderguard:languagechange', { detail: { language: currentLang } }));
    return currentLang;
  }

  function initLanguage() {
    let saved = '';
    try { saved = localStorage.getItem('elderguard.language') || ''; } catch (_) {}
    return setLanguage(saved || 'en', false);
  }

  window.ElderGuardI18n = {
    t, setLanguage, initLanguage, applyTranslations,
    get current() { return currentLang; },
    languages: [
      { code: 'en', label: 'English' },
      { code: 'bn', label: 'বাংলা' },
      { code: 'hi', label: 'हिन्दी' }
    ]
  };
})();
