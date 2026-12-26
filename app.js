/* ==========================================================================
   SevaSetu — Online CSC Portal · app.js
   Interactive UI logic · mock data · i18n (EN/HI) · Web Speech guide ·
   voice search · scanner simulation · role previews
   --------------------------------------------------------------------------
   FIREBASE INTEGRATION MAP (next sprint):
   TODO: Connect Firebase Auth     → staff-login + user OTP login
   TODO: Connect Firestore         → collections: users, requests,
                                     latest_forms, feedback_requests,
                                     audit_logs, operators, services
   TODO: Connect Firebase Storage  → document vault uploads (encrypted)
   TODO: Connect Cloud Functions   → OTP issue/revoke, auto-delete (3 days),
                                     receipt backup window (10–15 days)
   ========================================================================== */
'use strict';

/* ============================ 1. Helpers ================================= */
const $  = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const inr = (n) => n === 0 ? 'FREE' : '₹' + n;

/* ---------------------------- Icon set (lucide-style) -------------------- */
const IC = (p) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICONS = {
  logo: IC('<path d="M12 2 2 8.5l10 6.5 10-6.5L12 2Z"/><path d="m4.5 11-2.5 1.6L12 19l10-6.4L19.5 11"/><path d="m4.5 15.4-2.5 1.6L12 23.5 22 17l-2.5-1.6" opacity=".55"/>'),
  search: IC('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
  mic: IC('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v5"/>'),
  sun: IC('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.3 11.3 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: IC('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>'),
  volume: IC('<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/>'),
  flame: IC('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
  sparkles: IC('<path d="m12 3 1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3Z"/>'),
  arrowRight: IC('<path d="M5 12h14m-6-6 6 6-6 6"/>'),
  chevronRight: IC('<path d="m9 18 6-6-6-6"/>'),
  clock: IC('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  calendar: IC('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4m8-4v4M3 9h18"/>'),
  check: IC('<path d="m4 12.5 5.5 5.5L20 6.5"/>'),
  checkCircle: IC('<circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>'),
  x: IC('<path d="M18 6 6 18M6 6l12 12"/>'),
  plus: IC('<path d="M12 5v14M5 12h14"/>'),
  bell: IC('<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/>'),
  user: IC('<circle cx="12" cy="8" r="4.5"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>'),
  users: IC('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.5 3.1-6 7-6s7 2.5 7 6"/><path d="M16 4.5a4 4 0 0 1 0 7M22 21c0-3-2-5.2-5-5.7"/>'),
  shield: IC('<path d="M12 2 4 5.5v5c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11v-5L12 2Z"/>'),
  shieldCheck: IC('<path d="M12 2 4 5.5v5c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11v-5L12 2Z"/><path d="m8.8 11.8 2.3 2.3 4.2-4.6"/>'),
  lock: IC('<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  unlock: IC('<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 7.7-1.5"/>'),
  eye: IC('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: IC('<path d="m3 3 18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.9 3.9M6.6 6.6A16.6 16.6 0 0 0 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  fileText: IC('<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5Z"/><path d="M14 2v5h5M9 13h6M9 17h6"/>'),
  fileCheck: IC('<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7l-5-5Z"/><path d="m9 14 2 2 4-4.5"/>'),
  idCard: IC('<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 17c.6-1.6 1.7-2.5 3-2.5s2.4.9 3 2.5M14 9h5M14 13h5M14 17h3"/>'),
  camera: IC('<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>'),
  scan: IC('<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M3 12h18"/>'),
  image: IC('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>'),
  pen: IC('<path d="m14 5 5 5L8 21H3v-5L14 5Z"/><path d="m12 7 5 5"/>'),
  graduation: IC('<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11.5V17c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.5M22 9v6"/>'),
  banknote: IC('<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>'),
  wallet: IC('<path d="M3 7a2 2 0 0 1 2-2h13v3"/><path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="14" r="1.2"/>'),
  receipt: IC('<path d="M5 2h14v20l-2.3-1.5L14.4 22l-2.4-1.5L9.6 22l-2.3-1.5L5 22V2Z"/><path d="M9 7h6M9 11h6M9 15h4"/>'),
  rupee: IC('<path d="M6 3h12M6 8h12M6 13h3m-3 0c6 0 8-1 8-5M6 13l8 8"/>'),
  phone: IC('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.8.7a2 2 0 0 1 1.7 2Z"/>'),
  message: IC('<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4c-1.5 0-3-.4-4.2-1L3 20l1.1-5.3A8.4 8.4 0 1 1 21 11.5Z"/>'),
  headphones: IC('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>'),
  home: IC('<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7h-6v7H5a2 2 0 0 1-2-2V10Z"/>'),
  dashboard: IC('<rect x="3" y="3" width="8" height="10" rx="2"/><rect x="13" y="3" width="8" height="6" rx="2"/><rect x="13" y="11" width="8" height="10" rx="2"/><rect x="3" y="15" width="8" height="6" rx="2"/>'),
  listChecks: IC('<path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/><path d="M11 6h10M11 12h10M11 18h10"/>'),
  inbox: IC('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z"/>'),
  star: IC('<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z"/>'),
  refresh: IC('<path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/>'),
  upload: IC('<path d="M12 16V4m-5 5 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
  download: IC('<path d="M12 4v12m-5-5 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>'),
  alert: IC('<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4m0 3h.01"/>'),
  fingerprint: IC('<path d="M12 11a3 3 0 0 0-3 3c0 2.5-.5 4.5-1.5 6M12 11a3 3 0 0 1 3 3c0 2 0 4-.3 5.5"/><path d="M5 10a7 7 0 0 1 14 0c0 1.5 0 3-.1 4.5M8.5 5.4A7 7 0 0 0 5 10M12 7a4 4 0 0 0-4 4c0 2.5-.6 5-1.7 7M12 7a4 4 0 0 1 4 4c0 2-.1 4-.4 5.8M12 7V5.5"/>'),
  send: IC('<path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/>'),
  ban: IC('<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>'),
  activity: IC('<path d="M22 12h-4l-3 8-6-16-3 8H2"/>'),
  zap: IC('<path d="M13 2 3 14h8l-1 8 11-14h-9l1-6Z"/>'),
  settings: IC('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  logout: IC('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>'),
  translate: IC('<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1"/><path d="m22 22-5-10-5 10M14 18h6"/>'),
  briefcase: IC('<rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 13h20"/>'),
  trending: IC('<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>'),
  key: IC('<circle cx="8" cy="15" r="4.5"/><path d="m11 12 9.5-9.5M15 8l3 3M18 5l2.5 2.5"/>'),
  qr: IC('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-2"/>'),
  card: IC('<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>'),
  landmark: IC('<path d="m3 9 9-6 9 6M4 9v11M20 9v11M8 9v11M12 9v11M16 9v11M2 20h20"/>'),
  vote: IC('<path d="m9 12 2 2 4-4"/><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 2v4M16 2v4"/>'),
  wheat: IC('<path d="M2 22s2-9 9-9M2 22c0-4 1-6 3-7M11 13c0-4-1-6-3-7M11 13c4 0 6-1 7-3M11 13c0 4-1 6-3 7M18 10c4 0 4 0 4-8-8 0-8 0-8 4M13 14l9-9"/>'),
  heart: IC('<path d="M19 14c1.5-1.5 3-3.3 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.2 1.5 4 3 5.5l7 7 7-7Z"/>'),
  menu: IC('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  timer: IC('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>'),
  userCheck: IC('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.5 3.1-6 7-6 2.4 0 4.5.8 5.9 2.2"/><path d="m16 16 2 2 4-4.5"/>'),
  userX: IC('<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.5 3.1-6 7-6 2.4 0 4.5.8 5.9 2.2"/><path d="m17 13 5 5M22 13l-5 5"/>'),
  clipboard: IC('<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2M9 11h6M9 15h4"/>'),
  info: IC('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/>'),
  wifi: IC('<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M2 9a15 15 0 0 1 20 0"/>'),
  mail: IC('<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m2 7 10 6L22 7"/>'),
  globe: IC('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>'),
};
const icon = (name) => ICONS[name] || ICONS.info;

/* ============================ 2. State =================================== */
const state = {
  lang: localStorage.getItem('csc-lang') || 'en',
  theme: document.documentElement.dataset.theme || 'light',
  user: JSON.parse(localStorage.getItem('csc-user') || 'null'),
};
const L = (o) => (typeof o === 'string' ? o : o[state.lang] || o.en);
const STR = {
  listen: { en: 'Listen', hi: 'Suno' },
  stop: { en: 'Stop', hi: 'Ruko' },
  select: { en: 'Select · Form Bharwayein', hi: 'चुनें · फॉर्म भरवाएँ' },
  apply: { en: 'Start Request', hi: 'अनुरोध शुरू करें' },
};

/* ============================ 3. Mock data =============================== */
/* TODO: Connect Firestore — replace these constants with onSnapshot()
   listeners on: services, latest_forms, requests, users, operators,
   feedback_requests, audit_logs. All write-actions below already carry
   "// TODO: Connect Firebase …" markers at the call site. */

const DOC_PRESETS = {
  aadhaar:   { en: 'Aadhaar Card', hi: 'आधार कार्ड', fmt: 'JPEG/PDF · ≤ 50 KB · 300 DPI', ic: 'idCard' },
  pan:       { en: 'PAN Card', hi: 'पैन कार्ड', fmt: 'JPEG · ≤ 50 KB · 300 DPI', ic: 'idCard' },
  photo:     { en: 'Passport Photo', hi: 'पासपोर्ट फोटो', fmt: 'JPEG · 20–50 KB · white bg', ic: 'image' },
  signature: { en: 'Signature', hi: 'हस्ताक्षर', fmt: 'JPEG · ≤ 20 KB · blue/black ink', ic: 'pen' },
  marksheet: { en: 'Marksheet (Latest)', hi: 'मार्कशीट (नवीनतम)', fmt: 'PDF · ≤ 100 KB', ic: 'fileText' },
  income:    { en: 'Income Proof', hi: 'आय प्रमाण', fmt: 'PDF · ≤ 100 KB', ic: 'banknote' },
  caste:     { en: 'Caste Certificate', hi: 'जाति प्रमाण पत्र', fmt: 'PDF · ≤ 100 KB', ic: 'fileCheck' },
  bank:      { en: 'Bank Passbook (front)', hi: 'बैंक पासबुक', fmt: 'JPEG/PDF · ≤ 100 KB', ic: 'landmark' },
  bill:      { en: 'Electricity Bill', hi: 'बिजली बिल', fmt: 'PDF · ≤ 100 KB', ic: 'zap' },
};

const SERVICES = [
  { id: 'pan-new',    cat: 'identity',  g: 'g-indigo', ic: 'idCard',      gov: 107, svc: 60, eta: '7–10', docs: ['aadhaar', 'photo', 'signature'], pop: 1, en: 'New PAN Card',           hi: 'नया पैन कार्ड',          den: 'NSDL e-PAN with home delivery',            dhi: 'NSDL ई-पैन, होम डिलीवरी सहित' },
  { id: 'income',     cat: 'cert',      g: 'g-teal',   ic: 'banknote',    gov: 30,  svc: 50, eta: '5–7',  docs: ['aadhaar', 'photo', 'bill'],        pop: 1, en: 'Income Certificate',      hi: 'आय प्रमाण पत्र',          den: 'Tehsil-verified income proof',             dhi: 'तहसील-सत्यापित आय प्रमाण' },
  { id: 'caste',      cat: 'cert',      g: 'g-violet', ic: 'fileCheck',   gov: 30,  svc: 50, eta: '7–15', docs: ['aadhaar', 'photo', 'bill'],        en: 'Caste Certificate',        hi: 'जाति प्रमाण पत्र',        den: 'SC/ST/OBC state certificate',              dhi: 'SC/ST/OBC राज्य प्रमाण पत्र' },
  { id: 'domicile',   cat: 'cert',      g: 'g-sky',    ic: 'home',        gov: 30,  svc: 50, eta: '7–15', docs: ['aadhaar', 'photo', 'bill'],        en: 'Domicile Certificate',     hi: 'निवास प्रमाण पत्र',       den: 'State residence proof',                    dhi: 'राज्य निवास प्रमाण' },
  { id: 'scholar',    cat: 'education', g: 'g-warm',   ic: 'graduation',  gov: 0,   svc: 80, eta: '3–5',  docs: ['aadhaar', 'photo', 'marksheet', 'bank', 'income'], pop: 1, en: 'Scholarship Forms', hi: 'छात्रवृत्ति फॉर्म', den: 'NSP + state scholarships',      dhi: 'NSP + राज्य छात्रवृत्ति' },
  { id: 'exam',       cat: 'education', g: 'g-indigo', ic: 'fileText',    gov: 100, svc: 60, eta: '1–2',  docs: ['aadhaar', 'photo', 'signature', 'marksheet'], en: 'Exam Form Filling', hi: 'परीक्षा फॉर्म', den: 'Board, university & competitive', dhi: 'बोर्ड, विश्वविद्यालय व प्रतियोगी' },
  { id: 'bills',      cat: 'utility',   g: 'g-teal',   ic: 'zap',         gov: 0,   svc: 10, eta: '0',    docs: [], en: 'Bill Payments', hi: 'बिल भुगतान', den: 'Electricity, water, DTH, mobile', dhi: 'बिजली, पानी, DTH, मोबाइल' },
  { id: 'aadhaar-up', cat: 'identity',  g: 'g-green',  ic: 'fingerprint', gov: 50,  svc: 50, eta: '5–10', docs: ['aadhaar'], en: 'Aadhaar Update', hi: 'आधार अपडेट', den: 'Address / mobile / email correction', dhi: 'पता / मोबाइल / ईमेल सुधार' },
  { id: 'voter',      cat: 'identity',  g: 'g-sky',    ic: 'vote',        gov: 0,   svc: 40, eta: '10–15', docs: ['aadhaar', 'photo'], en: 'Voter ID Card', hi: 'वोटर आईडी कार्ड', den: 'New EPIC + corrections', dhi: 'नया EPIC + सुधार' },
  { id: 'ration',     cat: 'utility',   g: 'g-warm',   ic: 'wheat',       gov: 0,   svc: 40, eta: '15–30', docs: ['aadhaar', 'photo', 'income'], en: 'Ration Card', hi: 'राशन कार्ड', den: 'New card + member add/remove', dhi: 'नया कार्ड + सदस्य जोड़/हटाएँ' },
];
const CATS = [
  { id: 'all', en: 'All', hi: 'सभी' },
  { id: 'identity', en: 'Identity', hi: 'पहचान' },
  { id: 'cert', en: 'Certificates', hi: 'प्रमाण पत्र' },
  { id: 'education', en: 'Education', hi: 'शिक्षा' },
  { id: 'utility', en: 'Utilities', hi: 'उपयोगिताएँ' },
];

const LATEST_FORMS = [
  { id: 'lf-pmkisan',  cat: 'Agriculture', catHi: 'कृषि',   g: 'g-green',  ic: 'wheat',     gov: 0,   svc: 30, days: 4,  date: '28 Feb 2026', docs: ['aadhaar', 'bank', 'photo'], en: 'PM-KISAN eKYC Update', hi: 'पीएम-किसान ईकेवाईसी', den: 'Mandatory eKYC for ₹6,000 instalment', dhi: '₹6,000 किस्त हेतु अनिवार्य ईकेवाईसी' },
  { id: 'lf-ayushman', cat: 'Health',      catHi: 'स्वास्थ्य', g: 'g-warm', ic: 'heart',    gov: 0,   svc: 40, days: 9,  date: '05 Mar 2026', docs: ['aadhaar', 'photo', 'ration' in DOC_PRESETS ? 'ration' : 'bill'], en: 'Ayushman Card 2.0', hi: 'आयुष्मान कार्ड 2.0', den: '₹5 lakh free health cover', dhi: '₹5 लाख मुफ्त स्वास्थ्य कवर' },
  { id: 'lf-nsp',      cat: 'Education',   catHi: 'शिक्षा',  g: 'g-indigo', ic: 'graduation', gov: 0,  svc: 80, days: 19, date: '15 Mar 2026', docs: ['aadhaar', 'marksheet', 'bank', 'income'], en: 'NSP Scholarship Renewal', hi: 'NSP छात्रवृत्ति नवीनीकरण', den: '2025–26 renewal window open', dhi: '2025–26 नवीनीकरण विंडो खुली' },
  { id: 'lf-psc',      cat: 'Exams',       catHi: 'परीक्षा', g: 'g-violet', ic: 'fileText',  gov: 100, svc: 60, days: 2,  date: '24 Feb 2026', docs: ['aadhaar', 'photo', 'signature', 'marksheet'], en: 'State PSC Group-C Form', hi: 'राज्य PSC ग्रुप-C फॉर्म', den: 'Closing soon — 1,240 posts', dhi: 'जल्द बंद — 1,240 पद' },
  { id: 'lf-ujjwala',  cat: 'Utilities',   catHi: 'उपयोगिता', g: 'g-teal',  ic: 'zap',       gov: 0,   svc: 35, days: 35, date: '31 Mar 2026', docs: ['aadhaar', 'bank', 'photo'], en: 'PM Ujjwala Free LPG', hi: 'पीएम उज्ज्वला मुफ्त गैस', den: 'Free connection + first refill', dhi: 'मुफ्त कनेक्शन + पहला रिफिल' },
  { id: 'lf-intern',   cat: 'Career',      catHi: 'करियर',   g: 'g-sky',    ic: 'briefcase', gov: 0,    svc: 50, days: 12, date: '08 Mar 2026', docs: ['aadhaar', 'marksheet', 'bank'], en: 'PM Internship Scheme', hi: 'पीएम इंटर्नशिप योजना', den: '₹5,000/month + top companies', dhi: '₹5,000/माह + शीर्ष कंपनियाँ' },
];

const ORDERS = [];
const TRACK_STEPS = [
  { en: 'Submitted', hi: 'जमा हुआ' }, { en: 'Docs Verified', hi: 'दस्तावेज़ जांच' },
  { en: 'Processing', hi: 'प्रोसेसिंग' }, { en: 'Draft Ready', hi: 'ड्राफ्ट तैयार' }, { en: 'Completed', hi: 'पूर्ण' },
];

const VAULT = [];
const AUDIT = [];

const OP_TASKS = [];
const OP_STATS = { done: 0, rating: 0, commission: 0, streak: 0 };

const ADMIN_KPIS = [
  { ic: 'fileText', g: 'g-indigo', val: 0,    lbl: { en: 'Active Forms', hi: 'सक्रिय फॉर्म' },       delta: 'Live Firestore' },
  { ic: 'clock',    g: 'g-warm',   val: 0,    lbl: { en: 'Pending Reviews', hi: 'लंबित समीक्षाएँ' }, delta: 'Live Firestore' },
  { ic: 'rupee',    g: 'g-teal',   val: '₹0', lbl: { en: 'Revenue (Live)', hi: 'आय (लाइव)' },       delta: 'Payments pending' },
  { ic: 'users',    g: 'g-violet', val: 0,    lbl: { en: 'Operators', hi: 'ऑपरेटर' },                delta: 'Live Firestore' },
];
const PENDING_FORMS = [];
const PUBLISHED_FORMS = [];
const OPERATORS = [];
const FINANCE = { days: [0, 0, 0, 0, 0, 0, 0], labels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'], month: 0, payouts: [] };
const SECURITY_LOG = [];
const INBOX = [];
const INBOX_STATUSES = ['open', 'reviewed', 'planned', 'resolved'];

const svcById = (id) => SERVICES.find((s) => s.id === id);
const formById = (id) => LATEST_FORMS.find((f) => f.id === id);

/* ============================ 4. Speech ================================== */
let speaking = null;
function speak(text) {
  if (!('speechSynthesis' in window)) { toast({ en: 'Audio guide not supported on this browser', hi: 'इस ब्राउज़र में ऑडियो गाइड उपलब्ध नहीं' }, 'err'); return; }
  if (speaking) { speechSynthesis.cancel(); speaking?.classList.remove('speaking'); if (speaking.dataset.sayEn === text || speaking.dataset.sayHi === text) { speaking = null; return; } }
  const u = new SpeechSynthesisUtterance(text);
  u.lang = state.lang === 'hi' ? 'hi-IN' : 'en-IN';
  u.rate = .95;
  const voices = speechSynthesis.getVoices();
  const v = voices.find((v) => v.lang.startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
const listenBtn = (sayEn, sayHi) =>
  `<button class="listen-btn" data-say-en="${esc(sayEn)}" data-say-hi="${esc(sayHi)}" aria-label="Listen">${ICONS.volume}<span data-en="Listen" data-hi="Suno">${STR.listen[state.lang]}</span></button>`;

document.addEventListener('click', (e) => {
  const b = e.target.closest('.listen-btn');
  if (!b) return;
  const was = b.classList.contains('speaking');
  $$('.listen-btn.speaking').forEach((x) => x.classList.remove('speaking'));
  if (was) { speechSynthesis?.cancel(); return; }
  b.classList.add('speaking');
  speak(state.lang === 'hi' ? b.dataset.sayHi : b.dataset.sayEn);
  const t = setInterval(() => { if (!speechSynthesis.speaking) { b.classList.remove('speaking'); clearInterval(t); } }, 300);
});

/* ============================ 5. Toasts / Modal / Drawer ================= */
function toast(msg, type = '', ms = 3400) {
  let root = $('.toasts');
  if (!root) { root = document.createElement('div'); root.className = 'toasts'; document.body.appendChild(root); }
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `${type === 'err' ? ICONS.alert : type === 'ok' ? ICONS.checkCircle : ICONS.info}<span>${esc(L(msg))}</span>`;
  root.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 420); }, ms);
}
function openModal(html, wide = false) {
  let root = $('.modal-root');
  if (!root) { root = document.createElement('div'); root.className = 'modal-root'; root.innerHTML = '<div class="scrim"></div>'; document.body.appendChild(root); root.querySelector('.scrim').addEventListener('click', closeModal); }
  const old = root.querySelector('.modal'); if (old) old.remove();
  const m = document.createElement('div');
  m.className = `modal glass glass-strong${wide ? ' wide' : ''}`;
  m.innerHTML = `<button class="icon-btn modal-x" data-close>${ICONS.x}</button>${html}`;
  root.appendChild(m); root.classList.add('open');
  m.querySelector('[data-close]').addEventListener('click', closeModal);
  applyLang(m);
  return m;
}
function closeModal() { $('.modal-root')?.classList.remove('open'); }
function openDrawer(html) {
  let root = $('.drawer-root');
  if (!root) { root = document.createElement('div'); root.className = 'drawer-root'; root.innerHTML = '<div class="scrim"></div>'; document.body.appendChild(root); root.querySelector('.scrim').addEventListener('click', closeDrawer); }
  const old = root.querySelector('.drawer'); if (old) old.remove();
  const d = document.createElement('aside');
  d.className = 'drawer glass glass-strong';
  d.innerHTML = html;
  root.appendChild(d); root.classList.add('open');
  applyLang(d);
  return d;
}
function closeDrawer() { $('.drawer-root')?.classList.remove('open'); }

/* ============================ 6. i18n ==================================== */
function applyLang(root = document) {
  $$('[data-en]', root).forEach((n) => { const v = state.lang === 'hi' ? n.dataset.hi : n.dataset.en; if (v !== undefined) n.textContent = v; });
  $$('[data-en-ph]', root).forEach((n) => { n.placeholder = state.lang === 'hi' ? n.dataset.hiPh : n.dataset.enPh; });
  document.documentElement.lang = state.lang === 'hi' ? 'hi' : 'en';
}
function setLang(l) {
  state.lang = l; localStorage.setItem('csc-lang', l);
  $$('.seg-lang button').forEach((b) => b.classList.toggle('on', b.dataset.l === l));
  moveSegGlider($('.seg-lang'));
  applyLang();
  document.dispatchEvent(new CustomEvent('langchange'));
}
function setTheme(t) {
  state.theme = t; localStorage.setItem('csc-theme', t);
  document.documentElement.dataset.theme = t;
  $$('.theme-btn').forEach((b) => { b.innerHTML = t === 'dark' ? ICONS.sun : ICONS.moon; });
}

/* ============================ 7. Chrome (nav/footer/fab) ================= */
function moveSegGlider(seg) {
  if (!seg) return;
  const on = seg.querySelector('button.on'); const g = seg.querySelector('.glider');
  if (on && g) { g.style.left = on.offsetLeft + 'px'; g.style.width = on.offsetWidth + 'px'; }
}
function injectMesh() {
  const m = document.createElement('div');
  m.className = 'mesh'; m.setAttribute('aria-hidden', 'true');
  m.innerHTML = '<i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i><i class="orb o4"></i>';
  document.body.prepend(m);
}
function injectNav() {
  const page = document.body.dataset.page;
  const nav = document.createElement('div');
  nav.className = 'nav-wrap';
  nav.innerHTML = `
  <nav class="nav">
    <a class="brand" href="index.html"><span class="logo">${ICONS.logo}</span><span>SevaSetu</span><span class="brand-badge">CSC</span></a>
    <div class="nav-links">
      <a href="index.html" class="${page === 'home' ? 'active' : ''}" data-en="Home" data-hi="होम">Home</a>
      <a href="index.html#services" data-en="Services" data-hi="सेवाएँ">Services</a>
      <a href="dashboard.html" data-en="Track Order" data-hi="ऑर्डर ट्रैक करें">Track Order</a>
      <a href="dashboard.html#feedback" data-en="Request Form" data-hi="फॉर्म मांगें">Request Form</a>
    </div>
    <div class="nav-actions">
      <div class="seg seg-lang" role="group" aria-label="Language">
        <span class="glider"></span>
        <button data-l="en" class="${state.lang === 'en' ? 'on' : ''}">EN</button>
        <button data-l="hi" class="${state.lang === 'hi' ? 'on' : ''}">हिं</button>
      </div>
      <button class="icon-btn theme-btn" aria-label="Theme">${state.theme === 'dark' ? ICONS.sun : ICONS.moon}</button>
      <button class="btn btn-primary btn-sm nav-user" id="nav-login">${state.user ? ICONS.dashboard + '<span data-en="My Dashboard" data-hi="मेरा डैशबोर्ड">My Dashboard</span>' : ICONS.user + '<span data-en="Login" data-hi="लॉगिन">Login</span>'}</button>
      <a class="btn btn-ghost btn-sm hide-m" href="staff-login.html" style="font-size:12px" data-en="Staff" data-hi="स्टाफ">Staff</a>
      <button class="icon-btn" id="nav-burger" aria-label="Menu">${ICONS.menu}</button>
    </div>
  </nav>`;
  document.body.prepend(nav);
  $('.seg-lang').addEventListener('click', (e) => { const b = e.target.closest('button[data-l]'); if (b) setLang(b.dataset.l); });
  $$('.theme-btn').forEach((b) => b.addEventListener('click', () => setTheme(state.theme === 'dark' ? 'light' : 'dark')));
  $('#nav-login')?.addEventListener('click', () => state.user ? location.href = 'dashboard.html' : openLoginModal());
  $('#nav-burger')?.addEventListener('click', openSheet);
  const style = document.createElement('style'); style.textContent = '@media(max-width:899px){.hide-m{display:none!important}}'; document.head.appendChild(style);
  requestAnimationFrame(() => moveSegGlider($('.seg-lang')));
}
function openSheet() {
  let sh = $('.sheet');
  if (!sh) {
    sh = document.createElement('div'); sh.className = 'sheet';
    document.body.appendChild(sh);
    sh.addEventListener('click', (e) => { if (e.target.classList.contains('scrim')) sh.classList.remove('open'); });
  }
  sh.innerHTML = `<div class="scrim"></div>
  <div class="panel glass glass-strong">
    <div class="row between mb18"><b style="font-size:17px" data-en="Menu" data-hi="मेन्यू">Menu</b><button class="icon-btn" onclick="this.closest('.sheet').classList.remove('open')">${ICONS.x}</button></div>
    <a class="big" href="index.html">${ICONS.home}<span data-en="Home & Services" data-hi="होम व सेवाएँ">Home & Services</span></a>
    <a class="big" href="dashboard.html">${ICONS.dashboard}<span data-en="My Dashboard" data-hi="मेरा डैशबोर्ड">My Dashboard</span></a>
    <a class="big" href="request.html">${ICONS.scan}<span data-en="New Request + AI Scanner" data-hi="नया अनुरोध + AI स्कैनर">New Request + AI Scanner</span></a>
    <div class="divider"><span data-en="Staff preview" data-hi="स्टाफ पूर्वावलोकन">Staff preview</span></div>
    <a class="big" href="operator.html">${ICONS.headphones}<span data-en="Operator Dashboard" data-hi="ऑपरेटर डैशबोर्ड">Operator Dashboard</span></a>
    <a class="big" href="admin.html">${ICONS.shield}<span data-en="Admin Master" data-hi="एडमिन मास्टर">Admin Master</span></a>
    <a class="big" href="staff-login.html">${ICONS.key}<span data-en="Staff Login" data-hi="स्टाफ लॉगिन">Staff Login</span></a>
  </div>`;
  applyLang(sh);
  sh.classList.add('open');
}
function openLoginModal() {
  const m = openModal(`
    <div class="center">
      <div class="svc-icon g-indigo" style="margin:6px auto 14px">${ICONS.user}</div>
      <h3 style="font-size:20px;font-weight:800" data-en="Sign In to SevaSetu" data-hi="SevaSetu में लॉगिन करें">Sign In to SevaSetu</h3>
      <p class="muted mt6" style="font-size:13px" data-en="Secure Firebase Login — no fake OTP" data-hi="सुरक्षित Firebase लॉगिन — कोई डेमो OTP नहीं">Secure Firebase Login — no fake OTP</p>
    </div>
    <button class="btn btn-glass btn-block mt18" id="fb-u-google" type="button">
      ${ICONS.shieldCheck}<span data-en="Continue with Google" data-hi="Google से लॉगिन करें">Continue with Google</span>
    </button>
    <div class="divider"><span data-en="or email" data-hi="या ईमेल">or email</span></div>
    <input class="field mb12" id="fb-u-name" type="text" placeholder="Full Name (for new account)" />
    <input class="field mb12" id="fb-u-email" type="email" autocomplete="email" placeholder="you@gmail.com" />
    <input class="field" id="fb-u-pass" type="password" autocomplete="current-password" placeholder="Password (min 6 chars)" />
    <div class="row mt18" style="gap:8px">
      <button class="btn btn-primary" style="flex:1" id="fb-u-login" type="button" data-en="Sign In" data-hi="लॉगिन">Sign In</button>
      <button class="btn btn-teal" style="flex:1" id="fb-u-signup" type="button" data-en="Create Account" data-hi="नया अकाउंट">Create Account</button>
    </div>
    <p class="tiny center mt12" id="fb-u-msg"></p>`);
  const msgEl = m.querySelector('#fb-u-msg');
  const requireFb = () => {
    if (!window.SevaFirebase || !window.SevaFirebase.ready) {
      msgEl.style.color = '#dc2626';
      msgEl.textContent = 'Firebase live nahi hai — isse Netlify/HTTPS link par kholein.';
      return false;
    }
    return true;
  };
  const onDone = ({ user, role }) => {
    state.user = { uid: user.uid, name: user.displayName || user.email, email: user.email, role };
    localStorage.setItem('csc-user', JSON.stringify(state.user));
    closeModal();
    toast({ en: `Welcome, ${state.user.name}!`, hi: `स्वागत है, ${state.user.name}!` }, 'ok');
    setTimeout(() => location.href = role === 'admin' ? 'admin.html' : (role === 'operator' ? 'operator.html' : 'dashboard.html'), 650);
  };
  m.querySelector('#fb-u-google').addEventListener('click', async () => {
    if (!requireFb()) return;
    try { onDone(await window.SevaFirebase.signInWithGoogle()); }
    catch (err) { msgEl.style.color = '#dc2626'; msgEl.textContent = err.message || 'Google login failed'; }
  });
  m.querySelector('#fb-u-login').addEventListener('click', async () => {
    if (!requireFb()) return;
    const em = m.querySelector('#fb-u-email').value.trim();
    const pw = m.querySelector('#fb-u-pass').value;
    if (!em || pw.length < 6) { msgEl.style.color = '#dc2626'; msgEl.textContent = 'Valid email aur min 6-char password daalo.'; return; }
    try { onDone(await window.SevaFirebase.signInWithEmail(em, pw)); }
    catch (err) { msgEl.style.color = '#dc2626'; msgEl.textContent = err.code === 'auth/invalid-credential' ? 'Wrong email ya password.' : (err.message || 'Login failed'); }
  });
  m.querySelector('#fb-u-signup').addEventListener('click', async () => {
    if (!requireFb()) return;
    const nm = m.querySelector('#fb-u-name').value.trim();
    const em = m.querySelector('#fb-u-email').value.trim();
    const pw = m.querySelector('#fb-u-pass').value;
    if (!em || pw.length < 6) { msgEl.style.color = '#dc2626'; msgEl.textContent = 'Email aur min 6-char password daalo.'; return; }
    try { onDone(await window.SevaFirebase.signUpWithEmail(em, pw, nm)); }
    catch (err) { msgEl.style.color = '#dc2626'; msgEl.textContent = err.message || 'Sign up failed'; }
  });
}
function injectQuickHelp() {
  const qh = document.createElement('div');
  qh.className = 'quick-help';
  qh.innerHTML = `
    <div class="qh-menu">
      <a class="qh-item wa" id="qh-wa-link" href="#" onclick="const n=(window.SEVASETU_SITE&&window.SEVASETU_SITE.whatsappNumber)||'';if(!n){toast({en:'Set WhatsApp number in site-config.js',hi:'site-config.js में WhatsApp नंबर डालें'},'err');return false;}this.href='https://wa.me/'+n;" target="_blank" rel="noopener">${ICONS.message}<span data-en="WhatsApp Chat" data-hi="व्हाट्सऐप चैट">WhatsApp Chat</span></a>
      <a class="qh-item call" id="qh-call-link" href="#" onclick="const n=(window.SEVASETU_SITE&&window.SEVASETU_SITE.callNumber)||'';if(!n){toast({en:'Set Call number in site-config.js',hi:'site-config.js में कॉल नंबर डालें'},'err');return false;}this.href='tel:'+n;">${ICONS.phone}<span data-en="Assisted Mode · Call" data-hi="सहायता मोड · कॉल">Assisted Mode · Call</span></a>
    </div>
    <button class="qh-fab" aria-label="Quick help">${ICONS.headphones}</button>`;
  document.body.appendChild(qh);
  qh.querySelector('.qh-fab').addEventListener('click', () => qh.classList.toggle('open'));
}
function injectFooter() {
  if (document.body.dataset.page === 'staff-login') return;
  const f = document.createElement('footer');
  f.className = 'footer wrap';
  f.innerHTML = `
  <div class="glass">
    <div class="footer-grid">
      <div>
        <a class="brand" href="index.html" style="margin-bottom:10px"><span class="logo">${ICONS.logo}</span><span>SevaSetu</span><span class="brand-badge">CSC</span></a>
        <p class="muted" style="font-size:13px;max-width:340px" data-en="Digital Common Service Centre — government forms, certificates & payments with an AI document scanner, OTP-locked vault and human-assisted mode." data-hi="डिजिटल कॉमन सर्विस सेंटर — AI दस्तावेज़ स्कैनर, OTP-लॉक्ड वॉल्ट व सहायता मोड के साथ सरकारी फॉर्म, प्रमाण पत्र व भुगतान।">Digital Common Service Centre.</p>
        <div class="row mt12" style="flex-wrap:wrap;gap:8px">
          <span class="pill pill-glass">${ICONS.lock}<span data-en="OTP/PIN Locked" data-hi="OTP/PIN लॉक्ड">OTP/PIN Locked</span></span>
          <span class="pill pill-glass">${ICONS.timer}<span data-en="3-Day Auto-Delete" data-hi="3-दिन ऑटो-डिलीट">3-Day Auto-Delete</span></span>
        </div>
      </div>
      <div>
        <b style="font-size:13px" data-en="Portal" data-hi="पोर्टल">Portal</b>
        <a class="f-link" href="index.html#latest" data-en="Latest Forms" data-hi="नए फॉर्म">Latest Forms</a>
        <a class="f-link" href="index.html#services" data-en="Service Catalog" data-hi="सेवा सूची">Service Catalog</a>
        <a class="f-link" href="dashboard.html" data-en="Track Order" data-hi="ऑर्डर ट्रैक">Track Order</a>
        <a class="f-link" href="request.html" data-en="New Request" data-hi="नया अनुरोध">New Request</a>
      </div>
      <div>
        <b style="font-size:13px" data-en="Staff" data-hi="स्टाफ">Staff</b>
        <a class="f-link" href="staff-login.html" data-en="Staff Login" data-hi="स्टाफ लॉगिन">Staff Login</a>
        <a class="f-link" href="operator.html" data-en="Operator Dashboard" data-hi="ऑपरेटर डैशबोर्ड">Operator Dashboard</a>
        <a class="f-link" href="admin.html" data-en="Admin Master" data-hi="एडमिन मास्टर">Admin Master</a>
      </div>
    </div>
    <div class="row between mt24" style="flex-wrap:wrap;gap:10px;border-top:1px dashed var(--stroke-soft);padding-top:16px">
      <span class="tiny" data-en="© 2026 SevaSetu · A Digital India initiative concept" data-hi="© 2026 सेवासेतु · डिजिटल इंडिया अभिप्राय">© 2026 SevaSetu</span>
      <span class="tiny row" style="gap:6px">${ICONS.fingerprint}<span data-en="Biometric tasks need STQC-certified scanner (UIDAI)" data-hi="बायोमेट्रिक कार्यों हेतु STQC-प्रमाणित स्कैनर आवश्यक (UIDAI)">Biometric tasks need STQC-certified scanner (UIDAI)</span></span>
    </div>
  </div>`;
  document.body.appendChild(f);
  applyLang(f);
}

/* ============================ 8. Reveal / voice search =================== */
function initReveal() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  $$('.reveal').forEach((n) => io.observe(n));
}
function bindVoiceSearch(btn, input, onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  btn.addEventListener('click', () => {
    if (!SR) { toast({ en: 'Voice search not supported here — type instead', hi: 'यहाँ वॉइस सर्च नहीं है — टाइप करें' }, 'err'); return; }
    const r = new SR();
    r.lang = state.lang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = true;
    btn.classList.add('rec');
    r.onresult = (e) => { const txt = [...e.results].map((x) => x[0].transcript).join(''); input.value = txt; onText && onText(txt); };
    r.onend = () => btn.classList.remove('rec');
    r.onerror = () => { btn.classList.remove('rec'); toast({ en: 'Could not hear — try again', hi: 'सुन नहीं पाए — फिर कोशिश करें' }, 'err'); };
    r.start();
    toast({ en: 'Listening… speak the service name', hi: 'सुन रहे हैं… सेवा का नाम बोलें' });
  });
}

/* ============================ 9. Feedback drawer (shared) ================ */
function openFeedbackDrawer(fromRole) {
  const d = openDrawer(`
    <div class="row between mb18">
      <div><h3 style="font-size:19px;font-weight:800" data-en="Request / Suggestion" data-hi="अनुरोध / सुझाव">Request / Suggestion</h3>
      <p class="tiny" data-en="Goes straight to the admin inbox" data-hi="सीधे एडमिन इनबॉक्स में जाता है">Goes straight to the admin inbox</p></div>
      <button class="icon-btn" onclick="document.querySelector('.drawer-root').classList.remove('open')">${ICONS.x}</button>
    </div>
    <label class="label" data-en="Type" data-hi="प्रकार">Type</label>
    <div class="chip-row mb18" id="fb-types">
      ${['new_service', 'new_form', 'bug', 'suggestion', 'other'].map((t, i) => `<button class="chip ${i === (fromRole === 'user' ? 1 : 0) ? 'on' : ''}" data-t="${t}" data-en="${t.replace('_', ' ')}" data-hi="${{ new_service: 'नई सेवा', new_form: 'नया फॉर्म', bug: 'समस्या', suggestion: 'सुझाव', other: 'अन्य' }[t]}">${t}</button>`).join('')}
    </div>
    <label class="label" data-en="Title" data-hi="शीर्षक">Title</label>
    <input class="field mb18" id="fb-title" data-en-ph="e.g. Add e-Shram renewal form" data-hi-ph="जैसे: ई-श्रम नवीनीकरण फॉर्म जोड़ें" placeholder="Title">
    <label class="label" data-en="Message" data-hi="संदेश">Message</label>
    <textarea class="field mb18" id="fb-msg" data-en-ph="Describe what you need…" data-hi-ph="बताएं क्या चाहिए…" placeholder="Message"></textarea>
    <label class="label" data-en="Screenshot / link (optional)" data-hi="स्क्रीनशॉट / लिंक (वैकल्पिक)">Screenshot / link (optional)</label>
    <input class="field mb24" id="fb-link" placeholder="https://…">
    <button class="btn btn-primary btn-block" id="fb-send">${ICONS.send}<span data-en="Send to Admin" data-hi="एडमिन को भेजें">Send to Admin</span></button>
    <p class="tiny center mt12" data-en="Reviewed within 48 hours · status visible in inbox" data-hi="48 घंटे में समीक्षा · स्थिति इनबॉक्स में दिखेगी">Reviewed within 48 hours</p>`);
  d.querySelector('#fb-types').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; $$('#fb-types .chip', d).forEach((x) => x.classList.remove('on')); c.classList.add('on'); });
  d.querySelector('#fb-send').addEventListener('click', () => {
    const title = d.querySelector('#fb-title').value.trim();
    if (!title) { toast({ en: 'Please add a title', hi: 'कृपया शीर्षक लिखें' }, 'err'); return; }
    // TODO: Connect Firestore — addDoc(collection(db,'feedback_requests'), {role: fromRole, type, title, msg, link, status:'open', createdAt: serverTimestamp()})
    closeDrawer();
    toast({ en: 'Sent! Admin will review within 48 hrs', hi: 'भेज दिया! एडमिन 48 घंटे में समीक्षा करेगा' }, 'ok');
  });
}

/* ============================ 10. HOME page ============================== */
function initHome() {
  const latestWrap = $('#latest-forms');
  const svcWrap = $('#service-grid');
  if (!latestWrap || !svcWrap) return;

  const renderLatest = () => {
    const list = [...LATEST_FORMS].sort((a, b) => a.days - b.days);
    latestWrap.innerHTML = list.map((f, i) => `
      <article class="form-card glass lift reveal" style="--d:${i * 70}ms">
        <div class="top">
          <span class="badge badge-new"><span class="dot"></span>NEW</span>
          <span class="badge ${f.days <= 5 ? 'badge-urgent' : 'badge-warn'}">${ICONS.clock}<span class="mono">${f.days}d</span> · ${esc(f.date)}</span>
        </div>
        <div class="row" style="align-items:flex-start;gap:12px">
          <span class="svc-icon ${f.g}" style="width:46px;height:46px;border-radius:16px">${icon(f.ic)}</span>
          <div><h3>${esc(L({ en: f.en, hi: f.hi }))}</h3>
          <p class="tiny">${esc(L({ en: f.cat, hi: f.catHi }))} · ${esc(L({ en: f.den, hi: f.dhi }))}</p></div>
        </div>
        <div class="fee-split">
          <div class="r"><span data-en="Govt Fee" data-hi="सरकारी शुल्क">Govt Fee</span><b class="${f.gov === 0 ? 'free' : ''}" style="${f.gov === 0 ? 'color:var(--green)' : ''}">${inr(f.gov)}</b></div>
          <div class="r"><span data-en="Service Charge" data-hi="सेवा शुल्क">Service Charge</span><b>${inr(f.svc)}</b></div>
          <div class="r total"><span data-en="You pay" data-hi="कुल राशि">You pay</span><b>${inr(f.gov + f.svc)}</b></div>
        </div>
        <div class="row between">
          ${listenBtn(`${L({ en: f.en, hi: f.hi })}. Government fee ${f.gov === 0 ? 'free' : f.gov + ' rupees'}, service charge ${f.svc} rupees. Last date ${f.date}.`, `${f.hi}। सरकारी शुल्क ${f.gov === 0 ? 'शून्य' : f.gov + ' रुपये'}, सेवा शुल्क ${f.svc} रुपये। अंतिम तिथि ${f.date}।`)}
          <a class="btn btn-primary btn-sm" href="request.html?type=form&id=${f.id}"><span data-en="Select · Form Bharwayein" data-hi="चुनें · फॉर्म भरवाएँ">Select · Form Bharwayein</span>${ICONS.arrowRight}</a>
        </div>
      </article>`).join('');
    applyLang(latestWrap); initReveal();
  };

  let activeCat = 'all', query = '';
  const renderServices = () => {
    const list = SERVICES.filter((s) => (activeCat === 'all' || s.cat === activeCat) && (s.en + ' ' + s.hi).toLowerCase().includes(query.toLowerCase()));
    svcWrap.innerHTML = list.length ? list.map((s, i) => `
      <article class="svc-card glass lift reveal" style="--d:${(i % 6) * 60}ms">
        <div class="row between" style="align-items:flex-start">
          <span class="svc-icon ${s.g}">${icon(s.ic)}</span>
          ${s.pop ? `<span class="badge badge-violet">${ICONS.flame}<span data-en="Popular" data-hi="लोकप्रिय">Popular</span></span>` : ''}
        </div>
        <div><h3>${esc(L({ en: s.en, hi: s.hi }))}</h3>
        <p class="tiny mt6">${esc(L({ en: s.den, hi: s.dhi }))}</p></div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <span class="pill pill-glass">${ICONS.clock}<span class="mono">${s.eta}</span>&nbsp;<span data-en="days" data-hi="दिन">days</span></span>
          <span class="pill pill-glass">${ICONS.fileText}${s.docs.length}&nbsp;<span data-en="docs" data-hi="दस्तावेज़">docs</span></span>
        </div>
        <div class="meta">
          <div class="price">${inr(s.gov + s.svc)}<span>${s.gov ? `₹${s.gov} govt + ₹${s.svc} svc` : (state.lang === 'hi' ? 'केवल सेवा शुल्क' : 'service only')}</span></div>
          <a class="btn btn-glass btn-sm" href="request.html?type=svc&id=${s.id}"><span data-en="Apply" data-hi="आवेदन">Apply</span>${ICONS.chevronRight}</a>
        </div>
      </article>`).join('')
      : `<div class="glass card center" style="grid-column:1/-1"><p class="muted" data-en="No services match — try the custom form request below" data-hi="कोई सेवा नहीं मिली — नीचे कस्टम अनुरोध आज़माएँ">No services match.</p></div>`;
    applyLang(svcWrap); initReveal();
  };

  renderLatest(); renderServices();
  document.addEventListener('langchange', () => { renderLatest(); renderServices(); });

  // category pills
  const pills = $('#cat-pills');
  pills.innerHTML = CATS.map((c) => `<button class="chip ${c.id === 'all' ? 'on' : ''}" data-cat="${c.id}" data-en="${c.en}" data-hi="${c.hi}">${c.en}</button>`).join('');
  applyLang(pills);
  pills.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; activeCat = b.dataset.cat; $$('.chip', pills).forEach((x) => x.classList.toggle('on', x === b)); renderServices(); });

  // search + voice
  const input = $('#hero-search');
  input.addEventListener('input', () => { query = input.value; renderServices(); document.getElementById('services').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  bindVoiceSearch($('#voice-btn'), input, (t) => { query = t; renderServices(); });

  $('#custom-form-btn')?.addEventListener('click', () => openFeedbackDrawer('user'));
  $('#assisted-btn')?.addEventListener('click', () => $('.quick-help')?.classList.add('open'));
}

/* ============================ 11. REQUEST page =========================== */
function initRequest() {
  const root = $('#request-root');
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const type = params.get('type') || 'svc';
  const item = type === 'form' ? formById(params.get('id')) || LATEST_FORMS[0] : svcById(params.get('id')) || SERVICES[0];
  const docKeys = item.docs && item.docs.length ? item.docs : ['aadhaar', 'photo'];
  const docs = docKeys.map((d) => DOC_PRESETS[d] ? { key: d, ...DOC_PRESETS[d] } : { key: 'photo', ...DOC_PRESETS.photo });

  const scan = {
    step: 1, preset: docs[0], docIdx: 0, captured: false, straight: true,
    cleaned: false, merged: false, size: 50, fmt: 'JPEG', stream: null,
    done: docs.map(() => false),
  };

  /* --- header + fees + checklist --- */
  const renderHead = () => {
    $('#req-header').innerHTML = `
      <span class="svc-icon ${item.g || 'g-indigo'}">${icon(item.ic || 'fileText')}</span>
      <div class="grow">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <h1 style="font-size:clamp(1.25rem,3.5vw,1.7rem);font-weight:800;letter-spacing:-.02em">${esc(L({ en: item.en, hi: item.hi }))}</h1>
          ${type === 'form' ? '<span class="badge badge-new"><span class="dot"></span>NEW</span>' : `<span class="badge badge-info">${ICONS.sparkles}<span data-en="MVP Service" data-hi="MVP सेवा">MVP Service</span></span>`}
        </div>
        <p class="muted" style="font-size:13.5px">${esc(L({ en: item.den || '', hi: item.dhi || '' }))} · <span class="mono">${esc(item.eta || '3–7')}</span> <span data-en="days est." data-hi="दिन (अनुमानित)">days est.</span></p>
      </div>
      ${listenBtn(`${L({ en: item.en, hi: item.hi })}. Total payable ${item.gov + item.svc} rupees. You need ${docs.length} documents: ${docs.map((d) => L(d)).join(', ')}.`, `${item.hi}। कुल ${item.gov + item.svc} रुपये देय। ${docs.length} दस्तावेज़ चाहिए: ${docs.map((d) => d.hi).join(', ')}।`)}`;
    $('#req-fees').innerHTML = `
      <div class="fee-table">
        <div class="r"><span data-en="Government Fee" data-hi="सरकारी शुल्क">Government Fee</span><b class="${item.gov === 0 ? 'free' : ''}">${inr(item.gov)}</b></div>
        <div class="r"><span data-en="Service Charge" data-hi="सेवा शुल्क">Service Charge</span><b>${inr(item.svc)}</b></div>
        <div class="r"><span data-en="AI Scan Assist" data-hi="AI स्कैन सहायता">AI Scan Assist</span><b class="free" data-en="FREE" data-hi="मुफ़्त">FREE</b></div>
        <div class="r grand"><span data-en="Total Payable" data-hi="कुल देय राशि">Total Payable</span><b>${inr(item.gov + item.svc)}</b></div>
      </div>
      <div class="row mt12" style="gap:8px;flex-wrap:wrap">
        <span class="badge badge-ok">${ICONS.lock}<span data-en="OTP/PIN Locked Docs" data-hi="OTP/PIN लॉक्ड दस्तावेज़">OTP/PIN Locked Docs</span></span>
        <span class="badge badge-info">${ICONS.timer}<span data-en="3-Day Auto-Delete" data-hi="3-दिन ऑटो-डिलीट">3-Day Auto-Delete</span></span>
      </div>`;
    renderChecklist();
    applyLang(root);
  };
  const renderChecklist = () => {
    $('#checklist').innerHTML = docs.map((d, i) => `
      <li class="check-item ${scan.done[i] ? 'done' : ''}" data-doc="${i}">
        <span class="ci-ico">${scan.done[i] ? ICONS.check : icon(d.ic)}</span>
        <div class="grow">
          <h4>${esc(L(d))} ${scan.done[i] ? '<span class="badge badge-ok">OK</span>' : '<span class="badge badge-warn" data-en="Pending" data-hi="बाकी">Pending</span>'}</h4>
          <p>${esc(d.fmt)}</p>
        </div>
        ${scan.done[i] ? '' : `<button class="btn btn-glass btn-xs scan-doc" data-i="${i}">${ICONS.scan}<span data-en="Scan" data-hi="स्कैन">Scan</span></button>`}
      </li>`).join('');
    $$('#checklist .scan-doc').forEach((b) => b.addEventListener('click', () => { scan.docIdx = +b.dataset.i; scan.preset = docs[scan.docIdx]; gotoStep(2); $('#scanner-card').scrollIntoView({ behavior: 'smooth' }); }));
    applyLang($('#checklist'));
  };

  /* --- wizard --- */
  const wizBtns = $$('.wiz-nav button');
  const glider = $('.wiz-nav .glider');
  const captions = [
    { en: 'Hold the document flat…', hi: 'दस्तावेज़ को सीधा पकड़ें…' },
    { en: 'Thoda upar karo — move up a little', hi: 'थोड़ा ऊपर करो' },
    { en: 'Roshni kam hai — need more light', hi: 'रोशनी कम है' },
    { en: 'Glare aa raha hai — tilt slightly', hi: 'ग्लेयर आ रहा है — हल्का झुकाएँ' },
    { en: 'Perfect! Auto-capturing…', hi: 'परफेक्ट! ऑटो-कैप्चर…' },
  ];
  let capIdx = 0, capTimer = null, audioGuide = true;

  function gotoStep(n) {
    scan.step = n;
    wizBtns.forEach((b, i) => { b.classList.toggle('on', i + 1 === n); b.classList.toggle('done', i + 1 < n); });
    const on = wizBtns[n - 1];
    if (on && glider) { glider.style.left = on.offsetLeft + 'px'; glider.style.width = on.offsetWidth + 'px'; }
    $$('.wiz-panel').forEach((p) => p.classList.toggle('on', +p.dataset.step === n));
    if (n === 2) startCaptions(); else stopCaptions();
    if (n === 3) initCam(); else stopCam();
    if (n === 4) renderClean();
    if (n === 5) renderOutput();
    $('#wiz-title').textContent = ['', state.lang === 'hi' ? 'प्रीसेट चुनें' : 'Choose preset', state.lang === 'hi' ? 'लाइव गाइडेंस' : 'Live guidance', state.lang === 'hi' ? 'कैमरा अलाइन करें' : 'Align & capture', state.lang === 'hi' ? 'ऑटो-क्लीन व मर्ज' : 'Auto-clean & merge', state.lang === 'hi' ? 'कम्प्रेस व संलग्न' : 'Compress & attach'][n];
  }
  wizBtns.forEach((b) => b.addEventListener('click', () => gotoStep(+b.dataset.goto)));

  // step 1: presets
  const presetWrap = $('#preset-grid');
  presetWrap.innerHTML = docs.map((d, i) => `
    <button class="preset ${i === 0 ? 'on' : ''}" data-p="${i}">
      ${icon(d.ic)}<h4>${esc(L(d))}</h4><p>${esc(d.fmt)}</p>
    </button>`).join('');
  presetWrap.addEventListener('click', (e) => { const p = e.target.closest('.preset'); if (!p) return; $$('.preset', presetWrap).forEach((x) => x.classList.remove('on')); p.classList.add('on'); scan.preset = docs[+p.dataset.p]; scan.docIdx = +p.dataset.p; });
  $('#to-step2').addEventListener('click', () => gotoStep(2));

  // step 2: guidance
  function startCaptions() {
    stopCaptions();
    const el = $('#guide-caption'), meter = $('#guide-meter i');
    const tick = () => {
      el.style.opacity = 0;
      setTimeout(() => {
        const v = 35 + ((capIdx * 13) % 62);
        el.textContent = L(captions[capIdx % captions.length]); el.style.opacity = 1;
        meter.style.width = v + '%';
        const pct = $('#guide-pct'); if (pct) pct.textContent = v + '%';
        if (audioGuide) speak(L(captions[capIdx % captions.length])); capIdx++;
      }, 260);
    };
    tick(); capTimer = setInterval(tick, 3600);
  }
  function stopCaptions() { clearInterval(capTimer); speechSynthesis?.cancel(); }
  $('#guide-audio').addEventListener('click', function () { audioGuide = !audioGuide; this.classList.toggle('on', audioGuide); toast(audioGuide ? { en: 'Audio guidance ON', hi: 'ऑडियो गाइडेंस चालू' } : { en: 'Audio guidance muted', hi: 'ऑडियो बंद' }); });
  $('#to-step3').addEventListener('click', () => gotoStep(3));

  // step 3: camera
  const camFrame = $('#cam-frame');
  function initCam() {
    camFrame.innerHTML = `
      <div class="cam-doc" id="cam-doc"><i class="w60"></i><i class="w80"></i><i></i><i class="w45"></i><span class="face"></span></div>
      <div class="cam-guides"><b class="tl"></b><b class="tr"></b><b class="bl"></b><b class="br"></b></div>
      <div class="scanline"></div>
      <div class="flash" id="cam-flash"></div>
      <div class="cam-hud">
        <span class="hud-chip"><span class="rec-dot"></span><span data-en="AUTO-CAPTURE" data-hi="ऑटो-कैप्चर">AUTO-CAPTURE</span> · <b class="mono" id="cam-count">3</b></span>
        <span class="hud-chip mono">${esc(scan.preset.fmt.split('·')[0].trim())} · ${scan.size}KB</span>
      </div>`;
    applyLang(camFrame);
    let c = 3;
    const cd = $('#cam-count');
    const iv = setInterval(() => {
      c--; if (scan.step !== 3) { clearInterval(iv); return; }
      if (c <= 0) { clearInterval(iv); capture(); } else if (cd) cd.textContent = c;
    }, 1100);
  }
  function stopCam() { if (scan.stream) { scan.stream.getTracks().forEach((t) => t.stop()); scan.stream = null; } }
  function capture() {
    $('#cam-flash')?.classList.add('go');
    scan.captured = true;
    toast({ en: 'Captured! Auto-straightening…', hi: 'कैप्चर हो गया! सीधा किया जा रहा…' }, 'ok');
    setTimeout(() => gotoStep(4), 800);
  }
  $('#start-cam').addEventListener('click', async function () {
    // TODO: Production — run OpenCV.js doc-detection + TensorFlow.js glare/blur model here
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      scan.stream = stream;
      const v = document.createElement('video');
      v.autoplay = true; v.playsInline = true; v.srcObject = stream;
      camFrame.prepend(v);
      toast({ en: 'Live camera on — align the document', hi: 'लाइव कैमरा चालू — दस्तावेज़ संरेखित करें' }, 'ok');
    } catch {
      toast({ en: 'Camera unavailable — demo simulation running', hi: 'कैमरा उपलब्ध नहीं — डेमो सिम्युलेशन चल रहा' });
    }
  });
  $('#snap-btn').addEventListener('click', capture);

  // step 4: clean & merge
  function renderClean() {
    $('#clean-grid').innerHTML = `
      <div class="ba-cell"><span class="lbl" data-en="RAW" data-hi="कच्चा">RAW</span><div class="ba-doc raw"><i class="w60"></i><i class="w80"></i><i></i><i class="w45"></i></div></div>
      <div class="ba-cell"><span class="lbl" data-en="AI CLEAN" data-hi="AI क्लीन">AI CLEAN</span><div class="ba-doc clean ${scan.straight ? 'straight' : ''}"><i class="w60"></i><i class="w80"></i><i></i><i class="w45"></i></div></div>`;
    const mv = $('#merge-view');
    mv.classList.toggle('hide', !scan.merged);
    if (scan.merged) mv.innerHTML = `
      <div class="row between"><b style="font-size:13px" data-en="Merged single PDF" data-hi="मर्ज किया एक PDF">Merged single PDF</b><span class="badge badge-ok">Front + Back</span></div>
      <div class="before-after">
        <div class="ba-cell"><span class="lbl">FRONT</span><div class="ba-doc clean"><i class="w60"></i><i class="w80"></i><i></i></div></div>
        <div class="ba-cell"><span class="lbl">BACK</span><div class="ba-doc clean"><i class="w80"></i><i class="w45"></i><i></i></div></div>
      </div>`;
    applyLang($('#step4-panel'));
  }
  $('#straight-toggle').addEventListener('change', function () { scan.straight = this.checked; renderClean(); });
  $('#merge-toggle').addEventListener('change', function () { scan.merged = this.checked; if (scan.merged) scan.fmt = 'PDF'; renderClean(); });
  $('#to-step5').addEventListener('click', () => gotoStep(5));

  // step 5: output
  function renderOutput() {
    $('#out-name').textContent = `${scan.preset[state.lang]}_scan.${scan.fmt.toLowerCase()}`;
    $('#out-target').textContent = `${scan.size} KB · ${scan.fmt} · 300 DPI`;
  }
  $('#size-pills').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; $$('#size-pills .chip').forEach((x) => x.classList.remove('on')); c.classList.add('on'); scan.size = +c.dataset.size; renderOutput(); });
  $('#fmt-pills').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (!c) return; $$('#fmt-pills .chip').forEach((x) => x.classList.remove('on')); c.classList.add('on'); scan.fmt = c.dataset.fmt; renderOutput(); });
  $('#attach-btn').addEventListener('click', function () {
    this.disabled = true;
    const bar = $('#compress-bar i');
    let p = 0;
    const iv = setInterval(() => {
      p += 8 + Math.random() * 14; bar.style.width = Math.min(p, 100) + '%';
      if (p >= 100) {
        clearInterval(iv);
        // TODO: Connect Firebase Storage — uploadBytes(ref(storage, `users/${uid}/docs/${docId}.jpg`), compressedBlob)
        scan.done[scan.docIdx] = true;
        renderChecklist();
        this.disabled = false; bar.style.width = '0%';
        const next = scan.done.findIndex((d) => !d);
        toast({ en: `${L(scan.preset)} attached (${scan.size}KB ${scan.fmt})`, hi: `${scan.preset.hi} संलग्न (${scan.size}KB ${scan.fmt})` }, 'ok');
        if (next >= 0) { scan.docIdx = next; scan.preset = docs[next]; gotoStep(1); } else { gotoStep(1); $('#summary-card').scrollIntoView({ behavior: 'smooth' }); }
        updateSummary();
      }
    }, 120);
  });

  /* --- summary + checkout --- */
  function updateSummary() {
    const doneCount = scan.done.filter(Boolean).length;
    $('#sum-docs').innerHTML = `<span class="badge ${doneCount === docs.length ? 'badge-ok' : 'badge-warn'}">${ICONS.fileCheck}${doneCount}/${docs.length} <span data-en="docs ready" data-hi="दस्तावेज़ तैयार">docs ready</span></span>`;
    $('#submit-btn').disabled = doneCount !== docs.length;
    applyLang($('#sum-docs'));
  }
  $$('.pay-opt').forEach((p) => p.addEventListener('click', () => { $$('.pay-opt').forEach((x) => x.classList.remove('on')); p.classList.add('on'); $('#upi-row').classList.toggle('hide', p.dataset.pay !== 'upi'); }));
  $('#submit-btn').addEventListener('click', () => {
    if (window.SEVASETU_FIREBASE && window.SEVASETU_FIREBASE.ENABLED) {
      const liveBtn = document.querySelector('.fb-fab-bar button');
      if (liveBtn) { liveBtn.click(); return; }
    }
    // TODO: Connect Firestore — addDoc(collection(db,'requests'), {serviceId, docs, fees, status:'submitted', userId, createdAt})
    // TODO: Connect Razorpay — open checkout with order_id from Cloud Function
    const tid = 'CSC-2026-' + (8500 + Math.floor(Math.random() * 400));
    openModal(`
      <div class="center">
        <div class="check-pop">${ICONS.check}</div>
        <h3 style="font-size:21px;font-weight:800" data-en="Request Submitted!" data-hi="अनुरोध जमा हुआ!">Request Submitted!</h3>
        <p class="muted mt6" style="font-size:14px" data-en="Your documents are OTP-locked and auto-delete in 3 days." data-hi="आपके दस्तावेज़ OTP-लॉक्ड हैं और 3 दिन में ऑटो-डिलीट होंगे।">Your documents are OTP-locked.</p>
        <div class="fee-split mt18"><div class="r"><span data-en="Tracking ID" data-hi="ट्रैकिंग आईडी">Tracking ID</span><b class="mono">${tid}</b></div>
        <div class="r"><span data-en="Operator assigned" data-hi="ऑपरेटर नियुक्त">Operator assigned</span><b data-en="Pending Assignment" data-hi="असाइन होना बाकी">Pending Assignment</b></div>
        <div class="r total"><span data-en="Est. completion" data-hi="अनुमानित पूर्णता">Est. completion</span><b>${esc(item.eta || '3–7')} <span data-en="days" data-hi="दिन">days</span></b></div></div>
        <a class="btn btn-primary btn-block mt18" href="dashboard.html">${ICONS.dashboard}<span data-en="Track in Dashboard" data-hi="डैशबोर्ड में ट्रैक करें">Track in Dashboard</span></a>
      </div>`);
  });

  renderHead(); updateSummary();
  document.addEventListener('langchange', () => { renderHead(); renderChecklist(); gotoStep(scan.step); });
  gotoStep(1);
}

/* ============================ 12. DASHBOARD page ========================= */
function initDashboard() {
  const root = $('#dash-root');
  if (!root) return;
  let unlocked = false;

  const trackerHTML = (step) => {
    const allDone = step === TRACK_STEPS.length - 1;
    return `
    <div class="tracker">
      <div class="rail"><i style="width:${(step / (TRACK_STEPS.length - 1)) * 100}%"></i></div>
      <div class="steps">${TRACK_STEPS.map((s, i) => `
        <div class="st ${allDone || i < step ? 'done' : i === step ? 'now' : ''}">
          <span class="dot">${allDone || i < step ? ICONS.check : i === step ? ICONS.refresh : '<span class="mono" style="font-size:10px">' + (i + 1) + '</span>'}</span>
          <span>${esc(L(s))}</span>
        </div>`).join('')}
      </div>
    </div>`;
  };

  const renderOrders = () => {
    $('#active-requests').innerHTML = ORDERS.map((o, i) => {
      const s = svcById(o.svcId);
      return `
      <article class="order-card glass lift reveal" style="--d:${i * 80}ms">
        <div class="order-head">
          <div class="row" style="gap:12px">
            <span class="svc-icon ${s.g}" style="width:44px;height:44px;border-radius:15px">${icon(s.ic)}</span>
            <div><b style="font-size:15px">${esc(L({ en: s.en, hi: s.hi }))}</b>
            <p class="tiny mono">${o.id} · ${o.placed} · Op: ${o.op}</p></div>
          </div>
          <span class="badge ${o.step === 4 ? 'badge-ok' : 'badge-info'}">${o.step === 4 ? ICONS.checkCircle : ICONS.activity}${esc(L(TRACK_STEPS[o.step]))}</span>
        </div>
        ${trackerHTML(o.step)}
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${o.draft ? `
            <button class="btn btn-primary btn-sm" data-approve="${o.id}">${ICONS.fileCheck}<span data-en="Approve & Final Submit" data-hi="स्वीकार व अंतिम जमा">Approve & Final Submit</span></button>
            <button class="btn btn-glass btn-sm" data-change="${o.id}">${ICONS.refresh}<span data-en="Request Change" data-hi="बदलाव मांगें">Request Change</span></button>`
          : o.step === 4 ? `
            <button class="btn btn-teal btn-sm" data-receipt="${o.id}">${ICONS.download}<span data-en="Download Receipt" data-hi="रसीद डाउनलोड">Download Receipt</span></button>
            <span class="badge badge-warn">${ICONS.timer}<span data-en="Backup ends in" data-hi="बैकअप समाप्ति">Backup ends in</span>&nbsp;${o.receiptDays}d</span>`
          : `<button class="btn btn-glass btn-sm" data-nudge="${o.id}">${ICONS.bell}<span data-en="Nudge Operator" data-hi="ऑपरेटर को याद दिलाएँ">Nudge Operator</span></button>`}
          ${listenBtn(`${L({ en: s.en, hi: s.hi })}, status ${L(TRACK_STEPS[o.step])}.`, `${s.hi}, स्थिति ${TRACK_STEPS[o.step].hi}।`)}
        </div>
      </article>`;
    }).join('');
    applyLang($('#active-requests')); initReveal();
  };

  // draft approve / change / receipts / nudge
  $('#active-requests').addEventListener('click', (e) => {
    const ap = e.target.closest('[data-approve]');
    const ch = e.target.closest('[data-change]');
    const rc = e.target.closest('[data-receipt]');
    const ng = e.target.closest('[data-nudge]');
    if (ap) {
      // TODO: Connect Firestore — updateDoc(requests/{id}, {draftApproved:true, status:'final_submitted'})
      const o = ORDERS.find((x) => x.id === ap.dataset.approve); o.draft = false; o.step = 4; o.receiptDays = 15;
      renderOrders(); toast({ en: 'Draft approved — final submit done!', hi: 'ड्राफ्ट स्वीकृत — अंतिम जमा पूर्ण!' }, 'ok');
    }
    if (ch) openModal(`
      <h3 style="font-size:18px;font-weight:800" data-en="Request a change" data-hi="बदलाव का अनुरोध">Request a change</h3>
      <p class="muted mt6 mb18" style="font-size:13.5px" data-en="Tell the operator what to fix in draft ${ch.dataset.change}" data-hi="ऑपरेटर को बताएं कि ड्राफ्ट में क्या ठीक करना है">Tell the operator what to fix.</p>
      <textarea class="field mb18" data-en-ph="e.g. Father's name spelling…" data-hi-ph="जैसे: पिता के नाम की वर्तनी…" placeholder="Describe the change"></textarea>
      <button class="btn btn-primary btn-block" onclick="this.closest('.modal-root').classList.remove('open');window.__toastChange()">${ICONS.send}<span data-en="Send to Operator" data-hi="ऑपरेटर को भेजें">Send to Operator</span></button>`);
    if (rc) toast({ en: 'Receipt PDF downloading…', hi: 'रसीद PDF डाउनलोड हो रही…' }, 'ok');
    if (ng) toast({ en: 'Operator nudged — expect an update soon', hi: 'ऑपरेटर को याद दिलाया गया' }, 'ok');
  });
  window.__toastChange = () => toast({ en: 'Change request sent to operator', hi: 'बदलाव अनुरोध भेजा गया' }, 'ok');

  // session OTP/PIN lock + panic
  const sessionCard = $('#session-card');
  const renderLock = () => {
    sessionCard.innerHTML = `
      <div class="row between mb12" style="flex-wrap:wrap;gap:10px">
        <div class="row" style="gap:12px">
          <span class="svc-icon ${unlocked ? 'g-teal' : 'g-warm'}" style="width:46px;height:46px;border-radius:16px">${unlocked ? ICONS.unlock : ICONS.lock}</span>
          <div><b style="font-size:15.5px" data-en="Active Session · OTP/PIN Unlock" data-hi="सक्रिय सत्र · OTP/PIN अनलॉक">Active Session · OTP/PIN Unlock</b>
          <p class="tiny" data-en="Vault docs stay blurred until you unlock" data-hi="अनलॉक तक वॉल्ट दस्तावेज़ धुंधले रहेंगे">Vault docs stay blurred until you unlock</p></div>
        </div>
        <button class="btn btn-danger btn-sm" id="panic-btn">${ICONS.ban}<span data-en="Revoke · Panic Lock" data-hi="रद्द करें · पैनिक लॉक">Revoke · Panic Lock</span></button>
      </div>
      ${unlocked ? `
        <div class="guide-bar" style="border-color:rgba(16,185,129,.4)"><span class="glow-dot"></span>
          <div class="grow"><b style="font-size:14px" data-en="Session unlocked" data-hi="सत्र अनलॉक्ड">Session unlocked</b>
          <p class="tiny" data-en="Auto-locks in 15:00" data-hi="15:00 में ऑटो-लॉक">Auto-locks in 15:00</p></div>
          <span class="hud-chip mono" id="sess-timer" style="background:rgba(16,185,129,.15);border-color:rgba(16,185,129,.3);color:var(--green)">15:00</span>
        </div>` : `
        <div class="lock-overlay" style="position:static;border-radius:var(--r-md);padding:18px">
          <div class="center">
            <p class="tiny mb12" data-en="Enter any 4-digit demo PIN" data-hi="कोई भी 4-अंकों का डेमो PIN डालें">Enter any 4-digit demo PIN</p>
            <div class="pin-row">${'<input class="pin-cell" inputmode="numeric" maxlength="1" aria-label="PIN digit">'.repeat(4)}</div>
            <button class="btn btn-primary btn-sm mt18" id="unlock-btn">${ICONS.key}<span data-en="Unlock Session" data-hi="सत्र अनलॉक करें">Unlock Session</span></button>
          </div>
        </div>`}`;
    applyLang(sessionCard);
    const cells = $$('.pin-cell', sessionCard);
    cells.forEach((c, i) => c.addEventListener('input', () => { c.value = c.value.replace(/\D/g, ''); if (c.value && cells[i + 1]) cells[i + 1].focus(); }));
    $('#unlock-btn')?.addEventListener('click', () => {
      if (cells.some((c) => !c.value)) { toast({ en: 'Enter all 4 digits', hi: 'चारों अंक डालें' }, 'err'); return; }
      // TODO: Connect Firebase — Cloud Function verifyPin() → short-lived session token
      unlocked = true; renderLock(); renderVault(); startSessionTimer();
      toast({ en: 'Session unlocked for 15 minutes', hi: 'सत्र 15 मिनट हेतु अनलॉक' }, 'ok');
    });
    $('#panic-btn')?.addEventListener('click', () => {
      // TODO: Connect Firebase — revokeAllSessions(userId) + audit_logs entry
      unlocked = false; speechSynthesis?.cancel(); renderLock(); renderVault();
      toast({ en: 'Panic lock! All sessions revoked.', hi: 'पैनिक लॉक! सभी सत्र रद्द।' }, 'err');
    });
  };
  function startSessionTimer() {
    let s = 15 * 60;
    const el = $('#sess-timer'); if (!el) return;
    const iv = setInterval(() => {
      s--; if (!unlocked || s <= 0) { clearInterval(iv); if (unlocked) { unlocked = false; renderLock(); renderVault(); toast({ en: 'Session auto-locked', hi: 'सत्र ऑटो-लॉक हुआ' }); } return; }
      el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }, 1000);
  }

  // vault
  const renderVault = () => {
    $('#vault').innerHTML = VAULT.map((d, i) => {
      const p = DOC_PRESETS[d.preset];
      return `
      <article class="vault-card glass lift reveal ${unlocked ? '' : 'vault-blur'}" style="--d:${i * 60}ms">
        <div class="row between" style="width:100%">
          <span class="v-ico">${icon(p.ic)}</span>
          ${d.ok ? `<span class="badge badge-ok">${ICONS.checkCircle}<span data-en="Verified" data-hi="सत्यापित">Verified</span></span>` : `<span class="badge badge-warn" data-en="Review" data-hi="समीक्षा">Review</span>`}
        </div>
        <b style="font-size:14.5px">${esc(L(p))}</b>
        <p class="tiny mono">${unlocked ? esc(d.num) : '•••• •••• ••••'} · ${d.size}</p>
        <div class="row" style="gap:6px">
          <button class="btn btn-glass btn-xs">${ICONS.eye}<span data-en="View" data-hi="देखें">View</span></button>
          <button class="btn btn-glass btn-xs" data-reuse="${esc(L(p))}">${ICONS.refresh}<span data-en="Reuse" data-hi="पुनः उपयोग">Reuse</span></button>
        </div>
      </article>`;
    }).join('');
    applyLang($('#vault')); initReveal();
    $$('#vault [data-reuse]').forEach((b) => b.addEventListener('click', () => toast({ en: `${b.dataset.reuse} attached to clipboard for next form`, hi: `${b.dataset.reuse} अगले फॉर्म हेतु तैयार` }, 'ok')));
  };

  // audit log
  $('#audit-log').innerHTML = AUDIT.map((a) => `
    <div class="log-item"><span class="l-ico">${icon(a.ic)}</span>
      <div><p data-en="${esc(a.en)}" data-hi="${esc(a.hi)}">${esc(a.en)}</p><time>${a.t}</time></div>
    </div>`).join('');

  renderOrders(); renderLock(); renderVault();
  document.addEventListener('langchange', () => { renderOrders(); renderLock(); renderVault(); });
  $('#dash-feedback')?.addEventListener('click', () => openFeedbackDrawer('user'));
}

/* ============================ 13. OPERATOR page ========================== */
function initOperator() {
  const root = $('#op-root');
  if (!root) return;

  const statePill = (st) => ({
    draft: ['badge-info', 'Draft'], reupload: ['badge-urgent', 'Re-upload'], docs: ['badge-ok', 'Docs OK'],
    otp: ['badge-violet', 'Needs OTP'], receipt: ['badge-warn', 'Receipt due'],
  }[st]);

  const renderTasks = () => {
    const sorted = [...OP_TASKS].sort((a, b) => a.hrs - b.hrs);
    $('#task-queue').innerHTML = sorted.map((t, i) => {
      const s = svcById(t.svcId);
      const [cls, lbl] = statePill(t.state);
      return `
      <article class="task-card glass lift reveal" style="--d:${i * 60}ms">
        <div class="t-top">
          <div class="row" style="gap:11px">
            <span class="avatar ${s.g}">${esc(t.cust.split(' ').map((w) => w[0]).join(''))}</span>
            <div><b style="font-size:14.5px">${esc(t.cust)} · ${esc(L({ en: s.en, hi: s.hi }))}</b>
            <p class="tiny mono">${t.id}</p></div>
          </div>
          <div class="row" style="gap:7px">
            <span class="badge ${cls}">${lbl}</span>
            <span class="badge ${t.hrs <= 12 ? 'badge-urgent' : 'badge-warn'}">${ICONS.clock}${t.hrs}h</span>
          </div>
        </div>
        <p class="muted" style="font-size:13px" data-en="${esc(t.note.en)}" data-hi="${esc(t.note.hi)}">${esc(t.note.en)}</p>
        <div class="action-pills">
          <button class="btn btn-glass btn-xs" data-act="viewer" data-id="${t.id}">${ICONS.eye}<span data-en="Locked Viewer" data-hi="लॉक्ड व्यूअर">Locked Viewer</span></button>
          <button class="btn btn-glass btn-xs" data-act="reupload" data-id="${t.id}">${ICONS.upload}<span data-en="Request Re-upload" data-hi="पुनः अपलोड मांगें">Request Re-upload</span></button>
          <button class="btn btn-glass btn-xs" data-act="otp" data-id="${t.id}">${ICONS.zap}<span data-en="Send Live OTP" data-hi="लाइव OTP भेजें">Send Live OTP</span></button>
          <button class="btn btn-glass btn-xs" data-act="draft" data-id="${t.id}">${ICONS.fileText}<span data-en="Upload Draft" data-hi="ड्राफ्ट अपलोड">Upload Draft</span></button>
          <button class="btn btn-primary btn-xs" data-act="receipt" data-id="${t.id}">${ICONS.receipt}<span data-en="Receipt & Complete" data-hi="रसीद व पूर्ण">Receipt & Complete</span></button>
        </div>
      </article>`;
    }).join('');
    applyLang($('#task-queue')); initReveal();
  };

  $('#task-queue').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const t = OP_TASKS.find((x) => x.id === b.dataset.id);
    const act = b.dataset.act;
    if (act === 'reupload') { t.state = 'reupload'; renderTasks(); toast({ en: 'Re-upload request sent to customer', hi: 'ग्राहक को पुनः अपलोड अनुरोध भेजा' }, 'ok'); }
    if (act === 'otp') {
      // TODO: Connect Firebase — Cloud Function sendLiveOtp(taskId) → user popup
      openModal(`<div class="center"><div class="svc-icon g-violet" style="margin:6px auto 14px">${ICONS.zap}</div>
        <h3 style="font-size:19px;font-weight:800" data-en="Live OTP sent" data-hi="लाइव OTP भेजा गया">Live OTP sent</h3>
        <p class="muted mt6" style="font-size:13.5px" data-en="Customer sees a popup now. OTP valid 10 minutes, single use." data-hi="ग्राहक को अभी पॉपअप दिखेगा। OTP 10 मिनट, एक बार उपयोग।">Customer sees a popup now.</p>
        <div class="pin-row mt18">${'<span class="pin-cell">' + Math.floor(Math.random() * 10) + '</span>'.repeat(4)}</div></div>`);
    }
    if (act === 'draft') toast({ en: 'Draft upload started… PDF generating', hi: 'ड्राफ्ट अपलोड… PDF बन रही' }, 'ok');
    if (act === 'receipt') openModal(`
      <h3 style="font-size:18px;font-weight:800" data-en="Upload Official Receipt" data-hi="आधिकारिक रसीद अपलोड करें">Upload Official Receipt</h3>
      <p class="muted mt6 mb18" style="font-size:13px" data-en="Mandatory to complete — receipt/app no. is verified." data-hi="पूर्ण करने हेतु अनिवार्य — रसीद/ऐप नं. सत्यापित होगा।">Mandatory to complete.</p>
      <label class="label" data-en="Receipt / Application No." data-hi="रसीद / आवेदन संख्या">Receipt / Application No.</label>
      <input class="field mono mb18" id="rc-no" placeholder="GOI-2026-XXXXXX">
      <label class="label" data-en="Receipt file (PDF)" data-hi="रसीद फ़ाइल (PDF)">Receipt file (PDF)</label>
      <button class="btn btn-glass btn-block mb18">${ICONS.upload}<span data-en="Choose PDF…" data-hi="PDF चुनें…">Choose PDF…</span></button>
      <button class="btn btn-primary btn-block" id="rc-done">${ICONS.check}<span data-en="Complete Task" data-hi="कार्य पूर्ण करें">Complete Task</span></button>`)
      .querySelector('#rc-done').addEventListener('click', () => {
        const no = $('#rc-no').value.trim();
        if (no.length < 6) { toast({ en: 'Receipt / app no. is required', hi: 'रसीद/ऐप नं. आवश्यक है' }, 'err'); return; }
        // TODO: Connect Firestore — updateDoc(requests/{id},{status:'completed', receiptNo})
        OP_TASKS.splice(OP_TASKS.indexOf(t), 1); closeModal(); renderTasks();
        toast({ en: 'Task completed + receipt archived 15 days', hi: 'कार्य पूर्ण + रसीद 15 दिन संग्रहीत' }, 'ok');
      });
    if (act === 'viewer') openViewer(t);
  });

  function openViewer(t) {
    const s = svcById(t.svcId);
    // TODO: Connect Firebase — issue short-lived signed URL; log to audit_logs
    const m = openModal(`
      <div class="row between mb18" style="flex-wrap:wrap;gap:10px">
        <div><h3 style="font-size:17px;font-weight:800" data-en="Session-Locked Document Viewer" data-hi="सत्र-लॉक्ड दस्तावेज़ व्यूअर">Session-Locked Document Viewer</h3>
        <p class="tiny" data-en="Watermarked · no download · auto-locks" data-hi="वॉटरमार्क्ड · डाउनलोड नहीं · ऑटो-लॉक">Watermarked · no download · auto-locks</p></div>
        <div class="row" style="gap:8px"><span class="countdown-ring" style="--p:100" id="vw-ring"><b id="vw-time">20:00</b></span></div>
      </div>
      <div style="position:relative;border-radius:var(--r-md);overflow:hidden;border:1px solid var(--stroke-soft)">
        <div class="viewer-wm">${'<span>OPERATOR · SESSION LOCKED · ' + t.id + '</span>'.repeat(12)}</div>
        <div class="ba-doc clean" style="aspect-ratio:4/3;padding:9% 8%"><i class="w60"></i><i class="w80"></i><i></i><i class="w45"></i><i class="w80"></i><i class="w60"></i></div>
      </div>
      <div class="row between mt12" style="flex-wrap:wrap;gap:8px">
        <span class="badge badge-info">${ICONS.lock}<span data-en="Decrypted in-memory only" data-hi="केवल मेमोरी में डिक्रिप्ट">Decrypted in-memory only</span></span>
        <b style="font-size:13px">${esc(t.cust)} · ${esc(L({ en: s.en, hi: s.hi }))}</b>
      </div>`, true);
    let sec = 20 * 60;
    const ring = m.querySelector('#vw-ring'), time = m.querySelector('#vw-time');
    const iv = setInterval(() => {
      sec--;
      if (!document.body.contains(ring) || sec <= 0) { clearInterval(iv); if (document.body.contains(ring)) { closeModal(); toast({ en: 'Viewer auto-locked (20 min)', hi: 'व्यूअर ऑटो-लॉक (20 मि)' }); } return; }
      time.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      ring.style.setProperty('--p', (sec / 1200) * 100);
    }, 1000);
  }

  // comms panel
  $$('#comms-panel [data-comm]').forEach((b) => b.addEventListener('click', () => {
    const map = {
      call: { en: 'Masked call connecting via bridge…', hi: 'मास्क्ड कॉल जुड़ रही…' },
      wa: { en: 'WhatsApp template opened', hi: 'व्हाट्सऐप टेम्पलेट खुला' },
      cb: { en: 'Callback scheduled for 5:30 PM', hi: 'कॉलबैक 5:30 बजे निर्धारित' },
    };
    toast(map[b.dataset.comm], 'ok');
  }));

  // stats
  $('#op-stats').innerHTML = [
    { ic: 'checkCircle', g: 'g-teal', val: OP_STATS.done, lbl: { en: 'Tasks completed', hi: 'पूर्ण कार्य' } },
    { ic: 'star', g: 'g-warm', val: OP_STATS.rating, lbl: { en: 'Avg rating', hi: 'औसत रेटिंग' } },
    { ic: 'rupee', g: 'g-indigo', val: '₹' + OP_STATS.commission, lbl: { en: 'Commission (Feb)', hi: 'कमीशन (फरवरी)' } },
    { ic: 'zap', g: 'g-violet', val: OP_STATS.streak + 'd', lbl: { en: 'On-time streak', hi: 'समय स्ट्रीक' } },
  ].map((k, i) => `<div class="kpi-card glass lift reveal" style="--d:${i * 60}ms"><span class="k-ico ${k.g}">${icon(k.ic)}</span><span class="k-val">${k.val}</span><span class="k-lbl" data-en="${k.lbl.en}" data-hi="${k.lbl.hi}">${k.lbl.en}</span></div>`).join('');

  renderTasks();
  document.addEventListener('langchange', renderTasks);
  $('#op-feedback')?.addEventListener('click', () => openFeedbackDrawer('operator'));
}

/* ============================ 14. ADMIN page ============================= */
function initAdmin() {
  const root = $('#admin-root');
  if (!root) return;

  // KPIs
  $('#kpis').innerHTML = ADMIN_KPIS.map((k, i) => `
    <div class="kpi-card glass lift reveal" style="--d:${i * 60}ms">
      <div class="row between"><span class="k-ico ${k.g}">${icon(k.ic)}</span><span class="k-delta" style="color:var(--green)">${k.delta}</span></div>
      <span class="k-val">${k.val}</span><span class="k-lbl" data-en="${k.lbl.en}" data-hi="${k.lbl.hi}">${k.lbl.en}</span>
    </div>`).join('');

  // pending forms mgmt
  const renderPending = () => {
    const pc = $('#pending-count'); if (pc) pc.textContent = `${PENDING_FORMS.length} pending`;
    $('#forms-admin').innerHTML = PENDING_FORMS.length ? PENDING_FORMS.map((f) => {
      const ready = f.v.fee && f.v.date && f.v.docs;
      return `
      <article class="task-card glass lift">
        <div class="t-top">
          <div><b style="font-size:15px">${esc(L(f.name))}</b>
          <p class="tiny" data-en="Auto-fetched" data-hi="ऑटो-फेच">Auto-fetched</p></div>
          <span class="badge badge-warn">pending_review</span>
        </div>
        <div class="grid" style="gap:8px">
          <label class="verify-row"><span class="tiny" style="min-width:86px" data-en="Govt fee" data-hi="सरकारी शुल्क">Govt fee</span><b class="mono">₹${f.gov}</b><button class="switch ${f.v.fee ? 'on' : ''}" data-v="fee" data-id="${f.id}" role="switch" aria-checked="${f.v.fee}"></button></label>
          <label class="verify-row"><span class="tiny" style="min-width:86px" data-en="Last date" data-hi="अंतिम तिथि">Last date</span><b class="mono">${f.date}</b><button class="switch ${f.v.date ? 'on' : ''}" data-v="date" data-id="${f.id}" role="switch" aria-checked="${f.v.date}"></button></label>
          <label class="verify-row"><span class="tiny" style="min-width:86px" data-en="Docs list" data-hi="दस्तावेज़ सूची">Docs list</span><b class="mono">${f.docs} items</b><button class="switch ${f.v.docs ? 'on' : ''}" data-v="docs" data-id="${f.id}" role="switch" aria-checked="${f.v.docs}"></button></label>
        </div>
        <div class="action-pills">
          <button class="btn ${ready ? 'btn-primary' : 'btn-glass'} btn-sm" data-pub="${f.id}" ${ready ? '' : 'disabled'}>${ICONS.zap}<span data-en="Publish to Top" data-hi="टॉप पर प्रकाशित">Publish to Top</span></button>
          <button class="btn btn-ghost btn-sm" data-arch="${f.id}">${ICONS.ban}<span data-en="Archive" data-hi="आर्काइव">Archive</span></button>
        </div>
      </article>`;
    }).join('') : `<div class="glass card center"><p class="muted" data-en="All caught up — nothing pending review" data-hi="सब पूर्ण — समीक्षा हेतु कुछ नहीं">All caught up!</p></div>`;
    applyLang($('#forms-admin'));

    $('#forms-admin').querySelectorAll('.switch').forEach((sw) => sw.addEventListener('click', () => {
      const f = PENDING_FORMS.find((x) => x.id === sw.dataset.id);
      f.v[sw.dataset.v] = !f.v[sw.dataset.v]; renderPending();
    }));
    $('#forms-admin').querySelectorAll('[data-pub]').forEach((b) => b.addEventListener('click', () => {
      const f = PENDING_FORMS.splice(PENDING_FORMS.findIndex((x) => x.id === b.dataset.pub), 1)[0];
      // TODO: Connect Firestore — updateDoc(latest_forms/{id},{status:'published', pinned:true, publishedAt:serverTimestamp()})
      PUBLISHED_FORMS.unshift({ id: f.id, en: f.name.en, hi: f.name.hi, cat: 'New', catHi: 'नया', g: 'g-indigo', ic: 'fileText', gov: f.gov, svc: f.svc, days: 14, date: f.date, docs: [] });
      renderPending(); renderPublished();
      toast({ en: 'Published to Top — live on home page!', hi: 'टॉप पर प्रकाशित — होम पर लाइव!' }, 'ok');
    }));
    $('#forms-admin').querySelectorAll('[data-arch]').forEach((b) => b.addEventListener('click', () => {
      PENDING_FORMS.splice(PENDING_FORMS.findIndex((x) => x.id === b.dataset.arch), 1);
      renderPending(); toast({ en: 'Form archived', hi: 'फॉर्म आर्काइव हुआ' });
    }));
  };
  const renderPublished = () => {
    $('#published-forms').innerHTML = PUBLISHED_FORMS.map((f) => `
      <div class="verify-row">
        <span class="badge badge-new" style="padding:3px 9px">LIVE</span>
        <b style="font-size:13.5px">${esc(L({ en: f.en, hi: f.hi }))}</b>
        <span class="tiny" style="margin-left:auto">${f.date}</span>
        <button class="btn btn-glass btn-xs" data-unpin="${f.id}" data-en="Unpin" data-hi="अनपिन">Unpin</button>
      </div>`).join('');
    applyLang($('#published-forms'));
    $$('#published-forms [data-unpin]').forEach((b) => b.addEventListener('click', () => {
      PUBLISHED_FORMS.splice(PUBLISHED_FORMS.findIndex((x) => x.id === b.dataset.unpin), 1);
      renderPublished(); toast({ en: 'Unpinned from top', hi: 'टॉप से हटाया' });
    }));
  };

  // operators
  const renderOps = () => {
    $('#ops-table tbody').innerHTML = OPERATORS.map((o) => `
      <tr>
        <td><div class="row" style="gap:10px"><span class="avatar g-indigo">${o.name.split(' ').map((w) => w[0]).join('')}</span><div><b>${o.name}</b><p class="tiny mono">${o.id}</p></div></div></td>
        <td><div class="row" style="gap:8px"><span class="load-bar"><i style="width:${o.load}%"></i></span><span class="tiny mono">${o.tasks}</span></div></td>
        <td><span class="badge badge-violet">${ICONS.star}${o.rating}</span></td>
        <td><button class="btn ${o.blocked ? 'btn-danger' : 'btn-glass'} btn-xs" data-block="${o.id}">${o.blocked ? ICONS.userX + '<span data-en="Blocked" data-hi="ब्लॉक्ड">Blocked</span>' : ICONS.userCheck + '<span data-en="Active" data-hi="सक्रिय">Active</span>'}</button></td>
      </tr>`).join('');
    applyLang($('#ops-table'));
    $$('#ops-table [data-block]').forEach((b) => b.addEventListener('click', () => {
      const o = OPERATORS.find((x) => x.id === b.dataset.block);
      o.blocked = !o.blocked;
      // TODO: Connect Firebase — updateDoc(operators/{id},{blocked}) + revoke sessions
      renderOps();
      toast(o.blocked ? { en: `${o.name} suspended & sessions force-locked`, hi: `${o.name} निलंबित, सत्र लॉक` } : { en: `${o.name} re-activated`, hi: `${o.name} पुनः सक्रिय` }, o.blocked ? 'err' : 'ok');
    }));
  };
  if (!window.SEVASETU_FIREBASE || !window.SEVASETU_FIREBASE.ENABLED) $('#add-operator')?.addEventListener('click', () => openModal(`
    <h3 style="font-size:18px;font-weight:800" data-en="Add Operator" data-hi="ऑपरेटर जोड़ें">Add Operator</h3>
    <div class="mt18"><label class="label" data-en="Full name" data-hi="पूरा नाम">Full name</label><input class="field mb18" id="op-name" placeholder="e.g. Priya Verma"></div>
    <label class="label" data-en="Mobile" data-hi="मोबाइल">Mobile</label><input class="field mono mb24" inputmode="numeric" maxlength="10" placeholder="98XXXXXX10">
    <button class="btn btn-primary btn-block" id="op-add">${ICONS.plus}<span data-en="Send Invite (OTP)" data-hi="निमंत्रण भेजें (OTP)">Send Invite (OTP)</span></button>`)
    .querySelector('#op-add').addEventListener('click', () => {
      const n = $('#op-name').value.trim(); if (!n) { toast({ en: 'Name required', hi: 'नाम आवश्यक' }, 'err'); return; }
      // TODO: Connect Firebase Auth — createUser + custom claim {role:'operator'}
      OPERATORS.push({ id: 'OP-' + (230 + OPERATORS.length), name: n, tasks: 0, load: 4, rating: 5.0, blocked: false });
      closeModal(); renderOps(); toast({ en: 'Invite sent to ' + n, hi: n + ' को निमंत्रण भेजा' }, 'ok');
    }));

  // finance bars
  $('#finance-bars').innerHTML = FINANCE.days.map((v) => `<span class="bar" style="--v:${v}" title="₹${v * 12}"></span>`).join('');
  $('#finance-labels').innerHTML = FINANCE.labels.map((l) => `<span>${l}</span>`).join('');
  $('#payouts tbody').innerHTML = FINANCE.payouts.map((p) => `
    <tr><td><b>${p.to}</b></td><td class="mono">₹${p.amt}</td><td class="tiny">${p.when}</td>
    <td><span class="badge ${p.st === 'paid' ? 'badge-ok' : 'badge-warn'}">${p.st === 'paid' ? 'PAID' : 'ON HOLD'}</span></td></tr>`).join('');

  // security log
  $('#security-log').innerHTML = SECURITY_LOG.map((s) => `
    <div class="log-item"><span class="l-ico" style="${s.lv === 'warn' ? 'color:var(--amber)' : 'color:var(--green)'}">${icon(s.ic)}</span>
      <div><p data-en="${esc(s.en)}" data-hi="${esc(s.hi)}">${esc(s.en)}</p><time>${s.t}</time></div></div>`).join('');
  $('#force-lock')?.addEventListener('click', () => {
    // TODO: Connect Firebase — Cloud Function forceLockAll() → sets users.forceLock=true, kills sessions, writes audit_logs
    toast({ en: 'FORCE LOCK: all operator sessions frozen', hi: 'फोर्स लॉक: सभी ऑपरेटर सत्र फ्रीज़' }, 'err');
  });

  // inbox
  let inboxFilter = 'all';
  const renderInbox = () => {
    const list = INBOX.filter((x) => inboxFilter === 'all' || x.from === inboxFilter);
    $('#inbox').innerHTML = list.map((x) => `
      <article class="task-card glass lift">
        <div class="t-top">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <span class="badge ${x.from === 'user' ? 'badge-info' : 'badge-violet'}">${x.from === 'user' ? ICONS.user : ICONS.headphones}${x.from}</span>
            <span class="pill pill-glass">${esc(x.type.replace('_', ' '))}</span>
          </div>
          <span class="tiny">${x.time}</span>
        </div>
        <div><b style="font-size:14.5px">${esc(L(x.title))}</b>
        <p class="muted" style="font-size:13px">${esc(L(x.msg))}</p></div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button class="btn btn-glass btn-xs" data-status="${x.id}">${ICONS.refresh}<span data-en="Status:" data-hi="स्थिति:">Status:</span>&nbsp;<b>${x.status}</b></button>
          <button class="btn btn-glass btn-xs" data-reply="${x.id}">${ICONS.send}<span data-en="Reply" data-hi="जवाब">Reply</span></button>
        </div>
      </article>`).join('');
    applyLang($('#inbox'));
    $$('#inbox [data-status]').forEach((b) => b.addEventListener('click', () => {
      const x = INBOX.find((i) => i.id === b.dataset.status);
      x.status = INBOX_STATUSES[(INBOX_STATUSES.indexOf(x.status) + 1) % INBOX_STATUSES.length];
      // TODO: Connect Firestore — updateDoc(feedback_requests/{id},{status})
      renderInbox();
    }));
    $$('#inbox [data-reply]').forEach((b) => b.addEventListener('click', () => openModal(`
      <h3 style="font-size:18px;font-weight:800" data-en="Reply" data-hi="जवाब दें">Reply</h3>
      <textarea class="field mt18 mb18" data-en-ph="Write a helpful reply…" data-hi-ph="सहायक उत्तर लिखें…" placeholder="Reply…"></textarea>
      <button class="btn btn-primary btn-block" onclick="this.closest('.modal-root').classList.remove('open')">${ICONS.send}<span data-en="Send Reply" data-hi="जवाब भेजें">Send Reply</span></button>`)));
  };
  $$('#inbox-filters .chip').forEach((c) => c.addEventListener('click', () => {
    $$('#inbox-filters .chip').forEach((x) => x.classList.remove('on')); c.classList.add('on');
    inboxFilter = c.dataset.f; renderInbox();
  }));

  if (!window.SEVASETU_FIREBASE || !window.SEVASETU_FIREBASE.ENABLED) { renderPending(); renderPublished(); renderOps(); renderInbox(); }
  document.addEventListener('langchange', () => { renderPending(); renderPublished(); renderInbox(); });
}

/* ============================ 15. STAFF LOGIN page ======================= */
function initStaffLogin() {
  const root = $('#staff-root');
  if (!root || !$('#staff-send')) return; // Real Firebase Auth handles staff-login.html
  let role = 'operator';
  $$('.role-pick button').forEach((b) => b.addEventListener('click', () => {
    role = b.dataset.role;
    $$('.role-pick button').forEach((x) => x.classList.toggle('on', x === b));
  }));
  $('#staff-send').addEventListener('click', () => {
    const id = $('#staff-id').value.trim();
    if (id.length < 4) { toast({ en: 'Enter your staff ID', hi: 'स्टाफ आईडी डालें' }, 'err'); return; }
    // TODO: Connect Firebase Auth — signInWithEmailAndPassword / custom OTP via Cloud Function
    $('#otp-block').classList.remove('hide');
    $('#staff-send').classList.add('hide');
    $$('#otp-block .pin-cell')[0].focus();
    toast({ en: 'OTP sent to registered device', hi: 'पंजीकृत डिवाइस पर OTP भेजा' }, 'ok');
  });
  const cells = $$('#otp-block .pin-cell');
  cells.forEach((c, i) => c.addEventListener('input', () => { c.value = c.value.replace(/\D/g, ''); if (c.value && cells[i + 1]) cells[i + 1].focus(); }));
  $('#staff-login').addEventListener('click', () => {
    // TODO: Connect Firebase Auth — verify OTP then route by custom claim:
    //   claims.role === 'admin'    → admin.html
    //   claims.role === 'operator' → operator.html
    toast({ en: `Welcome ${role === 'admin' ? 'Admin' : 'Operator'}! Redirecting…`, hi: 'स्वागत! रीडायरेक्ट…' }, 'ok');
    setTimeout(() => location.href = role === 'admin' ? 'admin.html' : 'operator.html', 800);
  });
}

/* ============================ 16. Boot =================================== */
document.addEventListener('DOMContentLoaded', () => {
  injectMesh();
  injectNav();
  injectQuickHelp();
  injectFooter();
  applyLang();
  const page = document.body.dataset.page;
  ({ home: initHome, request: initRequest, dashboard: initDashboard, operator: initOperator, admin: initAdmin, 'staff-login': initStaffLogin }[page] || (() => {}))();
  initReveal();
  // PWA — register service worker (not on file://)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
});
