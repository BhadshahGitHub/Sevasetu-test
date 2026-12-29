/* ==========================================================================
   SevaSetu — Online CSC Portal · firebase-bridge.js (v10 — Pre-Checked)
   Single Source of Truth for ALL live Firestore flows:
   - Exact latest_forms/{id} loading on request.html (ZERO PM-KISAN fallback!)
   - Live services price sync on BOTH admin.html and index.html
   - Real Email-based operators CRUD + dropdown assign (NO mobile OTP!)
   - Real logged-in names on dashboard.html & operator.html (NO fake Aarav/Rohit!)
   - Live KPIs + live audit_logs security feed on admin.html
   - Strict client + server RBAC with 3.5s fail-safe guard
   ========================================================================== */

const cfgWrap = window.SEVASETU_FIREBASE;
const isHttp = location.protocol.startsWith('http');

const escHtml = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const formatInr = (n) => Number(n) === 0 ? 'FREE' : '₹' + Number(n || 0);

function daysLeftFrom(ts) {
  if (!ts) return 30;
  const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  return isNaN(d.getTime()) ? 30 : Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86400000));
}
function dateLabelFrom(ts) {
  if (!ts) return 'TBD';
  const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  return isNaN(d.getTime()) ? 'TBD' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}
function getFabBar() {
  let bar = document.querySelector('.fb-fab-bar');
  if (!bar) { bar = document.createElement('div'); bar.className = 'fb-fab-bar'; document.body.appendChild(bar); }
  return bar;
}
function makeModal(id, title, bodyHtml) {
  document.getElementById(id)?.remove();
  const modal = document.createElement('div');
  modal.id = id;
  modal.style.cssText = 'position:fixed;inset:0;z-index:1300;display:grid;place-items:center;background:rgba(15,23,42,.5);backdrop-filter:blur(10px);padding:12px;';
  modal.innerHTML = `
    <div class="glass" style="width:100%;max-width:470px;max-height:90vh;overflow-y:auto;padding:20px;border-radius:22px;background:rgba(255,255,255,.97);color:#0f172a;box-shadow:0 24px 60px rgba(15,23,42,.28);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <h3 style="font-size:17px;font-weight:800;margin:0;">${title}</h3>
        <button data-close type="button" style="border:none;background:none;font-size:24px;cursor:pointer;line-height:1;">×</button>
      </div>${bodyHtml}
    </div>`;
  modal.querySelector('[data-close]').addEventListener('click', () => modal.remove());
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
  document.body.appendChild(modal);
  return modal;
}

async function bootFirebase() {
  if (!cfgWrap || !cfgWrap.isConfigured() || !isHttp) {
    window.SevaFirebase = { ready: false, reason: !isHttp ? 'file-protocol' : 'unconfigured' };
    return;
  }

  const VER = '10.14.1';
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${VER}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${VER}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${VER}/firebase-firestore.js`),
  ]);

  const app = appMod.initializeApp(cfgWrap.config);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);
  const C = cfgWrap.collections;

  function showToast(msg, kind = 'ok') {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`; el.textContent = msg; wrap.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3600);
  }

  async function ensureUserDoc(user, fallbackName = '') {
    const ref = fsMod.doc(db, C.users, user.uid);
    const snap = await fsMod.getDoc(ref);
    if (!snap.exists()) {
      await fsMod.setDoc(ref, {
        uid: user.uid, name: user.displayName || fallbackName || 'Citizen User',
        email: user.email || '', phone: user.phoneNumber || '',
        role: 'user', blocked: false, createdAt: fsMod.serverTimestamp(),
      });
      return 'user';
    }
    return snap.data().role || 'user';
  }
  const getUserRole = async (uid) => {
    const s = await fsMod.getDoc(fsMod.doc(db, C.users, uid));
    return s.exists() ? (s.data().role || 'user') : 'user';
  };

  const signInWithGoogle = async () => { const r = await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider()); return { user: r.user, role: await ensureUserDoc(r.user) }; };
  const signInWithEmail = async (e, p) => { const r = await authMod.signInWithEmailAndPassword(auth, e, p); return { user: r.user, role: await ensureUserDoc(r.user) }; };
  const signUpWithEmail = async (e, p, n = '') => { const r = await authMod.createUserWithEmailAndPassword(auth, e, p); if (n) await authMod.updateProfile(r.user, { displayName: n }); return { user: r.user, role: await ensureUserDoc(r.user, n) }; };
  const signOutUser = () => authMod.signOut(auth);

  const fetchPublishedForms = async () => (await fsMod.getDocs(fsMod.query(fsMod.collection(db, C.latestForms), fsMod.where('status', '==', 'published')))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchPendingForms = async () => (await fsMod.getDocs(fsMod.query(fsMod.collection(db, C.latestForms), fsMod.where('status', '==', 'pending_review')))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchFormById = async (id) => { const s = await fsMod.getDoc(fsMod.doc(db, C.latestForms, id)); return s.exists() ? { id: s.id, ...s.data() } : null; };
  const fetchServices = async () => (await fsMod.getDocs(fsMod.collection(db, C.services))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const saveService = (id, data) => fsMod.setDoc(fsMod.doc(db, C.services, id), { ...data, updatedAt: fsMod.serverTimestamp() }, { merge: true });
  const deleteService = (id) => fsMod.deleteDoc(fsMod.doc(db, C.services, id));
  const SPACE_DOC_ID = '_space_management';
  const fetchSpaceConfig = async () => {
    try {
      const s = await fsMod.getDoc(fsMod.doc(db, C.services, SPACE_DOC_ID));
      return s.exists() ? s.data() : null;
    } catch (_) { return null; }
  };
  const saveSpaceConfig = (data) => fsMod.setDoc(fsMod.doc(db, C.services, SPACE_DOC_ID), { ...data, isConfig: true, updatedAt: fsMod.serverTimestamp() }, { merge: true });
  const applySpaceToSite = (sp) => {
    if (!sp) return;
    window.SEVASETU_SITE = window.SEVASETU_SITE || {};
    if (sp.email) window.SEVASETU_SITE.email = sp.email;
    if (sp.whatsapp) window.SEVASETU_SITE.whatsappNumber = String(sp.whatsapp).replace(/[^0-9]/g, '');
    if (sp.callNumber) window.SEVASETU_SITE.callNumber = sp.callNumber;
    if (sp.driveUrl) window.SEVASETU_SITE.driveUrl = sp.driveUrl;
    if (sp.paymentNote) window.SEVASETU_SITE.paymentNote = sp.paymentNote;
    if (sp.scriptUrl) window.SEVASETU_SITE.scriptUrl = sp.scriptUrl;
    if (sp.upiId) window.SEVASETU_SITE.upiId = sp.upiId;
    if (sp.payeeName) window.SEVASETU_SITE.payeeName = sp.payeeName;
    window.SevaDirectScanner?.syncHeaderMeta?.();
  };
  // Load live Admin Space Management settings immediately on every page
  fetchSpaceConfig().then(applySpaceToSite);
  const fetchOperators = async () => (await fsMod.getDocs(fsMod.collection(db, C.operators))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchOperatorUsers = async () => (await fsMod.getDocs(fsMod.query(fsMod.collection(db, C.users), fsMod.where('role', '==', 'operator')))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchAllUsers = async () => (await fsMod.getDocs(fsMod.collection(db, C.users))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const promoteUserRole = (uid, role) => fsMod.updateDoc(fsMod.doc(db, C.users, uid), { role, updatedAt: fsMod.serverTimestamp() });
  const saveOperator = (id, data) => fsMod.setDoc(fsMod.doc(db, C.operators, id), { ...data, updatedAt: fsMod.serverTimestamp() }, { merge: true });
  const deleteOperator = (id) => fsMod.deleteDoc(fsMod.doc(db, C.operators, id));
  const fetchMyRequests = async (uid) => (await fsMod.getDocs(fsMod.query(fsMod.collection(db, C.requests), fsMod.where('userId', '==', uid)))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchAssignedRequests = async (uid) => (await fsMod.getDocs(fsMod.query(fsMod.collection(db, C.requests), fsMod.where('assignedOperatorId', '==', uid)))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchAllRequests = async () => (await fsMod.getDocs(fsMod.collection(db, C.requests))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchAllFeedback = async () => (await fsMod.getDocs(fsMod.collection(db, C.feedbackRequests))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const fetchAuditLogs = async () => (await fsMod.getDocs(fsMod.collection(db, C.auditLogs))).docs.map((d) => ({ id: d.id, ...d.data() }));

  async function createLatestForm(data) {
    const slug = (data.form_name || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '-' + Date.now().toString(36).slice(-4);
    await fsMod.setDoc(fsMod.doc(db, C.latestForms, slug), {
      form_id: slug, form_name: String(data.form_name || '').trim(), category: String(data.category || 'General'),
      govt_fee: Number(data.govt_fee || 0), service_charge: Number(data.service_charge || 0),
      last_date: data.last_date ? new Date(data.last_date) : new Date(Date.now() + 15 * 86400000),
      required_docs: Array.isArray(data.required_docs) ? data.required_docs : [],
      source_url: String(data.source_url || '').trim(),
      is_new: data.status === 'published', status: data.status || 'pending_review',
      createdAt: fsMod.serverTimestamp(), ...(data.status === 'published' ? { publishedAt: fsMod.serverTimestamp() } : {}),
    });
    return slug;
  }
  const publishForm = (id) => fsMod.updateDoc(fsMod.doc(db, C.latestForms, id), { status: 'published', is_new: true, publishedAt: fsMod.serverTimestamp() });
  const archiveForm = (id) => fsMod.updateDoc(fsMod.doc(db, C.latestForms, id), { status: 'expired', is_new: false, archivedAt: fsMod.serverTimestamp() });
  const updateLatestForm = (id, patch) => {
    const clean = { ...patch, updatedAt: fsMod.serverTimestamp() };
    if (typeof clean.last_date === 'string' && clean.last_date) clean.last_date = new Date(clean.last_date);
    if (clean.govt_fee !== undefined) clean.govt_fee = Number(clean.govt_fee || 0);
    if (clean.service_charge !== undefined) clean.service_charge = Number(clean.service_charge || 0);
    if (clean.status === 'published') clean.is_new = true;
    return fsMod.updateDoc(fsMod.doc(db, C.latestForms, id), clean);
  };
  const deleteLatestForm = (id) => fsMod.deleteDoc(fsMod.doc(db, C.latestForms, id));

  async function submitRequest(payload) {
    const user = auth.currentUser;
    if (!user) throw new Error('Please sign in first.');
    const ref = await fsMod.addDoc(fsMod.collection(db, C.requests), {
      ...payload, userId: user.uid, userEmail: user.email || '', assignedOperatorId: '',
      status: 'submitted', draftApproved: false, sessionActive: false, revokedByUser: false, receiptNo: '',
      createdAt: fsMod.serverTimestamp(), updatedAt: fsMod.serverTimestamp(),
    });
    await writeAuditLog({ userId: user.uid, action: 'request_created', targetId: ref.id, note: payload.serviceName || '' });
    return ref.id;
  }
  const updateRequest = (id, patch) => fsMod.updateDoc(fsMod.doc(db, C.requests, id), { ...patch, updatedAt: fsMod.serverTimestamp() });
  const deleteRequest = (id) => fsMod.deleteDoc(fsMod.doc(db, C.requests, id));
  async function submitFeedback({ senderRole = 'user', type = 'suggestion', title, message, link = '' }) {
    const user = auth.currentUser;
    if (!user) throw new Error('Please sign in first.');
    return (await fsMod.addDoc(fsMod.collection(db, C.feedbackRequests), {
      senderId: user.uid, senderRole, senderEmail: user.email || '', type,
      title: String(title || '').trim(), message: String(message || '').trim(),
      attachment_url: String(link || '').trim(), status: 'open', admin_reply: '', created_at: fsMod.serverTimestamp(),
    })).id;
  }
  const updateFeedback = (id, patch) => fsMod.updateDoc(fsMod.doc(db, C.feedbackRequests, id), { ...patch, updated_at: fsMod.serverTimestamp() });
  const deleteFeedback = (id) => fsMod.deleteDoc(fsMod.doc(db, C.feedbackRequests, id));
  async function writeAuditLog({ userId, action, targetId = '', note = '' }) {
    const actor = auth.currentUser; if (!actor) return;
    await fsMod.addDoc(fsMod.collection(db, C.auditLogs), {
      actorId: actor.uid, actorEmail: actor.email || '', userId: userId || actor.uid,
      action, targetId, note, timestamp: fsMod.serverTimestamp(),
    });
  }
  async function seedDemoLatestForms() {
    const samples = [
      { form_id: 'ssc-cgl-2026', form_name: 'SSC CGL 2026 Online Form', category: 'Job', govt_fee: 100, service_charge: 50, is_new: true, status: 'published', last_date: new Date(Date.now() + 12 * 86400000), required_docs: ['Aadhaar Card (PDF)', '10th Marksheet (PDF)', 'Passport Photo (20-50KB)', 'Signature (10-20KB)'], source_url: 'https://ssc.gov.in' },
      { form_id: 'nsp-scholarship-2026', form_name: 'NSP Scholarship Renewal / Fresh 2026', category: 'Scholarship', govt_fee: 0, service_charge: 60, is_new: true, status: 'published', last_date: new Date(Date.now() + 9 * 86400000), required_docs: ['Aadhaar Card', 'Income Certificate', 'Bank Passbook', 'Fee Receipt'], source_url: 'https://scholarships.gov.in' },
      { form_id: 'income-cert-hr', form_name: 'Haryana Income Certificate (Saral)', category: 'Certificate', govt_fee: 30, service_charge: 50, is_new: false, status: 'pending_review', last_date: new Date(Date.now() + 30 * 86400000), required_docs: ['PPP / Family ID', 'Aadhaar Card', 'Salary Slip / Self Declaration'], source_url: 'https://saralharyana.gov.in' },
    ];
    for (const s of samples) await fsMod.setDoc(fsMod.doc(db, C.latestForms, s.form_id), { ...s, createdAt: fsMod.serverTimestamp() }, { merge: true });
    return samples.length;
  }

  window.SevaFirebase = {
    ready: true, projectId: cfgWrap.config.projectId, auth, db,
    signInWithGoogle, signInWithEmail, signUpWithEmail, signOutUser, getUserRole, ensureUserDoc,
    fetchPublishedForms, fetchPendingForms, fetchFormById, createLatestForm, updateLatestForm, deleteLatestForm, publishForm, archiveForm,
    fetchServices, saveService, deleteService, fetchOperators, saveOperator, deleteOperator,
    submitRequest, updateRequest, deleteRequest, fetchMyRequests, fetchAssignedRequests, fetchAllRequests,
    submitFeedback, fetchAllFeedback, updateFeedback, deleteFeedback, writeAuditLog, seedDemoLatestForms,
    onAuthStateChanged: (cb) => authMod.onAuthStateChanged(auth, cb),
  };

  function openFeedbackModal(senderRole) {
    const m = makeModal('fb-feedback-modal', '💡 Request / Suggestion', `
      <select id="fbr-type" class="field" style="width:100%;margin-bottom:8px;">
        <option value="new_form">New Form / Service Request</option>
        <option value="suggestion">Improvement / Suggestion</option>
        <option value="bug">Bug / Error Report</option>
        <option value="other">Other</option>
      </select>
      <input id="fbr-title" class="field" style="width:100%;margin-bottom:8px;" placeholder="Short title" />
      <textarea id="fbr-msg" class="field" rows="3" style="width:100%;margin-bottom:8px;" placeholder="Poori detail likho..."></textarea>
      <input id="fbr-link" class="field" style="width:100%;margin-bottom:12px;" placeholder="Optional link" />
      <button id="fbr-send" type="button" class="btn btn-primary btn-block">Send to Admin</button>`);
    m.querySelector('#fbr-send').addEventListener('click', async () => {
      const title = m.querySelector('#fbr-title').value.trim(), message = m.querySelector('#fbr-msg').value.trim();
      if (!title || !message) return showToast('Title aur message zaroori hai', 'err');
      try {
        if (!auth.currentUser) await signInWithGoogle();
        await submitFeedback({ senderRole, type: m.querySelector('#fbr-type').value, title, message, link: m.querySelector('#fbr-link').value });
        m.remove(); showToast('✓ Admin Inbox me bhej diya!', 'ok');
      } catch (err) { showToast(err.message || 'Could not send', 'err'); }
    });
  }

  const page = document.body.dataset.page;
  const badge = document.createElement('div');
  badge.className = 'fb-status-pill';
  badge.textContent = '● Firebase Connected';
  document.body.appendChild(badge);

  /* ===================== 1. HOME PAGE (LIVE FORMS + PRICES) ============== */
  if (page === 'home') {
    // Merge live Firestore latest_forms on top of valid built-in forms
    const latestWrap = document.getElementById('latest-forms');
    if (latestWrap) {
      try {
        const liveForms = await fetchPublishedForms();
        if (liveForms.length > 0) {
          liveForms.sort((a, b) => daysLeftFrom(a.last_date) - daysLeftFrom(b.last_date));
          const grads = ['g-indigo', 'g-teal', 'g-warm', 'g-violet'];
          latestWrap.insertAdjacentHTML('afterbegin', liveForms.map((f, i) => {
            const days = daysLeftFrom(f.last_date), dateStr = dateLabelFrom(f.last_date);
            const gov = Number(f.govt_fee || 0), svc = Number(f.service_charge || 0);
            const docsText = Array.isArray(f.required_docs) && f.required_docs.length ? `${f.required_docs.length} docs required` : 'Live verified form';
            return `
              <article class="form-card glass lift reveal in" style="--d:${i * 70}ms">
                <div class="top">
                  <span class="badge badge-new"><span class="dot"></span>LIVE · NEW</span>
                  <span class="badge ${days <= 5 ? 'badge-urgent' : 'badge-warn'}"><span class="mono">${days}d</span> · ${escHtml(dateStr)}</span>
                </div>
                <div class="row" style="align-items:flex-start;gap:12px">
                  <span class="svc-icon ${grads[i % grads.length]}" style="width:46px;height:46px;border-radius:16px;font-weight:800;font-size:18px;color:#fff;display:grid;place-items:center;">📄</span>
                  <div><h3>${escHtml(f.form_name || f.id)}</h3><p class="tiny">${escHtml(f.category || 'General')} · ${escHtml(docsText)}</p></div>
                </div>
                <div class="fee-split">
                  <div class="r"><span>Govt Fee</span><b style="${gov === 0 ? 'color:var(--green)' : ''}">${formatInr(gov)}</b></div>
                  <div class="r"><span>Service Charge</span><b>${formatInr(svc)}</b></div>
                  <div class="r total"><span>You pay</span><b>${formatInr(gov + svc)}</b></div>
                </div>
                <div class="row between">
                  <span class="tiny" style="color:#059669;font-weight:700;">✓ Verified Live</span>
                  <a class="btn btn-primary btn-sm" href="request.html?type=form&id=${encodeURIComponent(f.id)}">Select · Form Bharwayein →</a>
                </div>
              </article>`;
          }).join(''));
          badge.textContent = `● Live: ${liveForms.length} Firestore Forms`;
        }
      } catch (err) { console.warn('[SevaSetu] latest_forms load skipped:', err); }
    }

    // Sync live service prices from Firestore onto Home page service cards
    try {
      const liveSvcs = await fetchServices();
      if (liveSvcs.length) {
        const svcMap = Object.fromEntries(liveSvcs.map((s) => [s.id, s]));
        document.querySelectorAll('#service-grid .svc-card').forEach((card) => {
          const a = card.querySelector('a[href*="request.html?type=svc&id="]');
          if (!a) return;
          const sid = new URLSearchParams(a.get('href').split('?')[1]).get('id');
          const ov = svcMap[sid];
          if (!ov) return;
          if (ov.active === false) { card.style.display = 'none'; return; }
          const gov = Number(ov.govt_fee || 0), svc = Number(ov.service_charge || 0);
          const priceEl = card.querySelector('.price');
          if (priceEl) priceEl.innerHTML = `${formatInr(gov + svc)}<span>${gov ? `₹${gov} govt + ₹${svc} svc` : 'service only'}</span>`;
        });
      }
    } catch (_) {}
  }

  /* ============ 2. REQUEST PAGE (EXACT FIRESTORE FORM — NO PM FALLBACK) == */
  if (page === 'request') {
    const params = new URLSearchParams(location.search);
    const reqType = params.get('type') || 'svc';
    const reqId = params.get('id') || '';
    let activeTitle = '';

    if (reqId && reqType === 'form') {
      try {
        const liveForm = await fetchFormById(reqId);
        if (liveForm) {
          activeTitle = liveForm.form_name || reqId;
          const gov = Number(liveForm.govt_fee || 0), svc = Number(liveForm.service_charge || 0);
          const hdr = document.getElementById('req-header');
          if (hdr) {
            hdr.innerHTML = `
              <div class="row between" style="flex-wrap:wrap;gap:12px;">
                <div>
                  <span class="badge badge-new" style="margin-bottom:6px;">LIVE · ${escHtml(liveForm.category || 'Form')}</span>
                  <h1 style="font-size:clamp(1.2rem,3vw,1.6rem);font-weight:800;margin:0;">${escHtml(activeTitle)}</h1>
                  <p class="tiny muted mt6">Last Date: <b>${escHtml(dateLabelFrom(liveForm.last_date))}</b> (${daysLeftFrom(liveForm.last_date)} days left)</p>
                </div>
                <div class="fee-split" style="min-width:190px;">
                  <div class="r"><span>Govt Fee</span><b>${formatInr(gov)}</b></div>
                  <div class="r"><span>Service Charge</span><b>${formatInr(svc)}</b></div>
                  <div class="r total"><span>Total</span><b>${formatInr(gov + svc)}</b></div>
                </div>
              </div>`;
          }
          const chk = document.getElementById('checklist');
          if (chk && Array.isArray(liveForm.required_docs) && liveForm.required_docs.length) {
            chk.innerHTML = liveForm.required_docs.map((d) => `
              <li class="glass" style="padding:10px 12px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span style="font-size:13px;font-weight:600;">📄 ${escHtml(d)}</span>
                <span class="badge badge-info">Required</span>
              </li>`).join('');
            const pushDirect = () => window.SevaDirectScanner?.setDocs?.(liveForm.required_docs, { title: activeTitle, id: reqId });
            pushDirect();
            setTimeout(pushDirect, 450);
          }
          const rf = document.getElementById('req-fees');
          if (rf) rf.innerHTML = `<div class="fee-split"><div class="r"><span>Govt Fee</span><b>${formatInr(gov)}</b></div><div class="r"><span>Service Charge</span><b>${formatInr(svc)}</b></div><div class="r total"><span>Total</span><b>${formatInr(gov + svc)}</b></div></div>`;
        }
      } catch (err) { console.warn('[SevaSetu] Could not load live form doc:', err); }
    }

    const bar = getFabBar();
    const btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = '🚀 Submit Request';
    btn.style.cssText = 'background:linear-gradient(135deg,#6366f1,#0ea5e9);color:#fff;';
    btn.addEventListener('click', () => {
      const titleText = activeTitle || document.querySelector('h1')?.textContent?.trim() || reqId || 'Custom Form';
      const m = makeModal('fb-req-modal', '🚀 Submit Live Form Request', `
        <p class="tiny muted" style="margin:0 0 10px;">Selected: <b>${escHtml(titleText)}</b></p>
        <input id="rq-name" class="field" style="width:100%;margin-bottom:8px;" placeholder="Applicant Full Name" />
        <input id="rq-phone" class="field" style="width:100%;margin-bottom:8px;" placeholder="WhatsApp / Call Number" />
        <textarea id="rq-note" class="field" rows="3" style="width:100%;margin-bottom:10px;" placeholder="Any note or callback time (optional)"></textarea>
        <p class="tiny muted" style="margin:0 0 10px;">💳 ${escHtml((window.SEVASETU_SITE && window.SEVASETU_SITE.paymentNote) || 'Pay via UPI after draft approval.')}</p>
        <button id="rq-submit" type="button" class="btn btn-primary btn-block">Sign In & Submit Request</button>`);
      m.querySelector('#rq-submit').addEventListener('click', async () => {
        const name = m.querySelector('#rq-name').value.trim(), phone = m.querySelector('#rq-phone').value.trim();
        if (!name || phone.length < 10) return showToast('Naam aur 10-digit phone number daalo', 'err');
        try {
          if (!auth.currentUser) await signInWithGoogle();
          const rid = await submitRequest({ serviceId: reqId || 'custom', serviceName: titleText, applicantName: name, applicantPhone: phone, notes: m.querySelector('#rq-note').value.trim() });
          m.remove(); showToast(`✓ Request submitted! ID: ${rid.slice(0, 6).toUpperCase()}`, 'ok');
          setTimeout(() => { location.href = 'dashboard.html'; }, 900);
        } catch (err) { showToast(err.message || 'Submit failed', 'err'); }
      });
    });
    bar.appendChild(btn);
  }

  /* ===================== 3. STAFF LOGIN PAGE ============================= */
  if (page === 'staff-login') {
    const emailBtn = document.getElementById('fb-email-btn');
    const googleBtn = document.getElementById('fb-google-btn');
    const statusEl = document.getElementById('fb-auth-status');
    const explainAuthErr = (err) => {
      const code = err?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Wrong email ya password. Pehle Firebase Auth me account bana hona chahiye.';
      if (code === 'auth/unauthorized-domain') return `Domain unauthorized (${location.hostname}). Firebase Console → Authentication → Settings → Authorized domains me ye domain add karein.`;
      if (code === 'auth/operation-not-allowed') return 'Firebase Console → Authentication → Sign-in method me Email/Password aur Google enable karein.';
      if (code === 'auth/popup-blocked') return 'Browser ne Google popup block kar diya. Popups allow karein ya Email/Password se login karein.';
      if (code === 'auth/popup-closed-by-user') return 'Google login popup band kar diya gaya.';
      if (code === 'permission-denied' || String(err?.message || '').includes('permission')) return 'Firestore Rules permission denied! Firebase Console me firestore.rules publish karein.';
      return `${code ? '[' + code + '] ' : ''}${err?.message || 'Login failed'}`;
    };
    const showErr = (err) => {
      const msg = explainAuthErr(err);
      showToast(msg, 'err');
      if (statusEl) statusEl.innerHTML = `<div style="padding:10px 12px;border-radius:12px;background:rgba(220,38,38,.1);border:1px solid rgba(220,38,38,.3);color:#991b1b;">${escHtml(msg)}</div>`;
    };
    if (statusEl) statusEl.innerHTML = `<span style="color:#059669;">✓ Firebase connected (${escHtml(cfgWrap.config.projectId)})</span>`;
    const handleResult = ({ user, role }) => {
      if (role === 'admin' || role === 'operator') {
        showToast(`Welcome ${role.toUpperCase()}!`, 'ok');
        if (statusEl) statusEl.innerHTML = `<span style="color:#059669;font-weight:700;">✓ Verified as ${role.toUpperCase()}. Opening dashboard…</span>`;
        setTimeout(() => { location.href = cfgWrap.roleRoutes[role]; }, 600);
      } else {
        if (statusEl) statusEl.innerHTML = `<div style="padding:10px 12px;border-radius:14px;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.35);color:#92400e;"><b>Role abhi <code>user</code> hai.</b> Firestore → <code>users/${user.uid}</code> me <code>role</code> ko <b><code>admin</code></b> ya <b><code>operator</code></b> set karein.</div><button id="fb-copy-uid" type="button" class="btn btn-glass btn-sm mt8" style="width:100%;">Copy UID: ${user.uid.slice(0, 12)}…</button>`;
        document.getElementById('fb-copy-uid')?.addEventListener('click', () => { navigator.clipboard?.writeText(user.uid); showToast('UID copied!', 'ok'); });
      }
    };
    emailBtn?.addEventListener('click', async () => {
      const email = document.getElementById('fb-email')?.value.trim(), pass = document.getElementById('fb-pass')?.value || '';
      if (!email || !pass) return showToast('Email aur password daalo', 'err');
      emailBtn.disabled = true;
      if (statusEl) statusEl.innerHTML = `<span style="color:#475569;">Signing in with Email…</span>`;
      try { handleResult(await signInWithEmail(email, pass)); }
      catch (err) { showErr(err); }
      finally { emailBtn.disabled = false; }
    });
    googleBtn?.addEventListener('click', async () => {
      googleBtn.disabled = true;
      if (statusEl) statusEl.innerHTML = `<span style="color:#475569;">Opening Google Sign-In…</span>`;
      try { handleResult(await signInWithGoogle()); }
      catch (err) { showErr(err); }
      finally { googleBtn.disabled = false; }
    });
  }


  /* ============== SHARED CHAT + DRAFT/RECEIPT HELPERS ================== */
  const compressChatImage = (file, maxW = 720, quality = 0.62) => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = img.width > maxW ? maxW / img.width : 1;
      const c = document.createElement('canvas');
      c.width = Math.max(120, Math.round(img.width * scale));
      c.height = Math.max(120, Math.round(img.height * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });

  const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result || '');
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });

  const linkify = (text) => escHtml(text || '').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:#38bdf8;text-decoration:underline;">$1</a>');

  async function openRequestChat(reqId, initialReq, myRole) {
    const snap = await fsMod.getDoc(fsMod.doc(db, C.requests, reqId));
    let req = snap.exists() ? { id: snap.id, ...snap.data() } : initialReq;
    const msgs = Array.isArray(req.chatMessages) ? req.chatMessages : [];

    // Clear my unread flag
    const clearPatch = myRole === 'user' ? { unreadForUser: false } : (myRole === 'operator' ? { unreadForOp: false } : { unreadForAdmin: false });
    try { await updateRequest(reqId, clearPatch); } catch (_) {}

    const m = makeModal('fb-chat-modal', `💬 Chat · ${escHtml(req.userUniqueId || req.serviceName || 'Request')}`, `
      <div class="tiny muted" style="margin:-6px 0 8px;">${escHtml(req.serviceName || '')} · ${escHtml(req.applicantName || '')}</div>
      <div id="ch-body" style="max-height:50vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:14px;background:rgba(15,23,42,.06);margin-bottom:10px;"></div>
      <div id="ch-img-prev" class="tiny" style="margin-bottom:6px;color:#059669;"></div>
      <div style="display:flex;gap:6px;align-items:center;">
        <label class="btn btn-glass btn-xs" style="cursor:pointer;padding:10px 11px;" title="Send image">📷<input id="ch-file" type="file" accept="image/*" style="display:none;" /></label>
        <input id="ch-input" class="field" style="flex:1;min-width:0;" placeholder="Message ya link likho…" />
        <button id="ch-send" type="button" class="btn btn-primary btn-xs" style="padding:10px 14px;">Send</button>
      </div>`);

    const bodyEl = m.querySelector('#ch-body');
    const inp = m.querySelector('#ch-input');
    const fileInp = m.querySelector('#ch-file');
    const prevEl = m.querySelector('#ch-img-prev');
    const sendBtn = m.querySelector('#ch-send');
    let pendingImg = '';

    const draw = (arr) => {
      bodyEl.innerHTML = arr.length ? arr.map((x) => {
        const mine = x.role === myRole;
        const align = mine ? 'flex-end' : 'flex-start';
        const bg = mine ? 'linear-gradient(135deg,#6366f1,#0ea5e9)' : '#fff';
        const fg = mine ? '#fff' : '#0f172a';
        const t = x.ts ? new Date(x.ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
        return `<div style="align-self:${align};max-width:82%;padding:8px 11px;border-radius:14px;background:${bg};color:${fg};box-shadow:0 2px 8px rgba(15,23,42,.08);">
          <div style="font-size:10px;opacity:.75;font-weight:700;margin-bottom:2px;text-transform:uppercase;">${escHtml(x.role || 'user')} · ${escHtml(t)}</div>
          ${x.image ? `<img src="${x.image}" alt="chat-img" style="max-width:210px;max-height:220px;border-radius:10px;display:block;margin-bottom:${x.text ? '5px' : '0'};cursor:pointer;" onclick="window.open('${x.image}','_blank')" />` : ''}
          ${x.text ? `<div style="font-size:13px;line-height:1.4;word-break:break-word;">${linkify(x.text)}</div>` : ''}
        </div>`;
      }).join('') : `<div class="tiny muted center" style="padding:18px;">Abhi koi message nahi — neeche likh kar start karein!</div>`;
      bodyEl.scrollTop = bodyEl.scrollHeight;
    };

    draw(msgs);

    fileInp.addEventListener('change', async () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      prevEl.textContent = 'Compressing image…';
      try {
        pendingImg = await compressChatImage(f);
        prevEl.textContent = `✓ Image ready (${Math.round(pendingImg.length * 0.75 / 1024)} KB) — Send dabao`;
      } catch (_) {
        pendingImg = '';
        prevEl.textContent = 'Image load nahi hui.';
      }
    });

    const doSend = async () => {
      const text = inp.value.trim();
      if (!text && !pendingImg) return;
      sendBtn.disabled = true;
      const newMsg = { role: myRole, text, image: pendingImg || '', ts: Date.now() };
      const freshSnap = await fsMod.getDoc(fsMod.doc(db, C.requests, reqId));
      const curList = (freshSnap.exists() && Array.isArray(freshSnap.data().chatMessages)) ? freshSnap.data().chatMessages : [];
      const updated = [...curList.slice(-39), newMsg];
      await updateRequest(reqId, {
        chatMessages: updated,
        lastMessage: text || '📷 Image sent',
        lastSenderRole: myRole,
        lastMessageAt: Date.now(),
        unreadForUser: myRole !== 'user',
        unreadForOp: myRole !== 'operator',
        unreadForAdmin: myRole !== 'admin',
      });
      inp.value = ''; pendingImg = ''; fileInp.value = ''; prevEl.textContent = '';
      sendBtn.disabled = false;
      draw(updated);
    };
    sendBtn.addEventListener('click', doSend);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });
  }

  /* ===================== 4. DASHBOARD / OPERATOR / ADMIN ================= */
  if (page === 'dashboard' || page === 'operator' || page === 'admin') {
    const bar = getFabBar();
    if (page === 'dashboard' || page === 'operator') {
      const fbBtn = document.createElement('button');
      fbBtn.type = 'button'; fbBtn.textContent = '💡 Suggest';
      fbBtn.style.cssText = 'background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;';
      fbBtn.addEventListener('click', () => openFeedbackModal(page === 'operator' ? 'operator' : 'user'));
      bar.appendChild(fbBtn);
    }

    const guardOverlay = document.createElement('div');
    guardOverlay.id = 'fb-role-guard';
    guardOverlay.style.cssText = 'position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:20px;text-align:center;background:rgba(241,245,249,.92);backdrop-filter:blur(16px);font-weight:700;color:#1e293b;';
    guardOverlay.innerHTML = '<div>Checking secure access…</div>';
    document.body.appendChild(guardOverlay);
    const guardTimer = setTimeout(() => {
      if (document.body.contains(guardOverlay)) guardOverlay.innerHTML = `<div><p style="margin:0 0 12px;">Access check timed out.</p><a class="btn btn-primary btn-sm" href="staff-login.html">Go to Login</a></div>`;
    }, 3500);

    authMod.onAuthStateChanged(auth, async (user) => {
      clearTimeout(guardTimer);
      if (!user) { location.href = (page === 'dashboard') ? 'index.html' : 'staff-login.html'; return; }
      try {
        const role = await getUserRole(user.uid);
        if (page === 'admin' && role !== 'admin') {
          guardOverlay.innerHTML = `<div><p style="color:#dc2626;">Admin access required (role: <code>${escHtml(role)}</code>).</p><a class="btn btn-primary btn-sm mt8" href="staff-login.html">Switch Account</a></div>`;
          return;
        }
        if (page === 'operator' && role !== 'operator' && role !== 'admin') {
          guardOverlay.innerHTML = `<div><p style="color:#dc2626;">Operator access required.</p><a class="btn btn-primary btn-sm mt8" href="staff-login.html">Switch Account</a></div>`;
          return;
        }
        guardOverlay.remove();
        document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));

        // Set real logged-in names (ZERO fake Aarav / Rohit!)
        const realName = user.displayName || user.email || 'User';
        const dashNameEl = document.getElementById('dash-user-name');
        if (dashNameEl) dashNameEl.textContent = `Namaste, ${realName}`;
        const opNameEl = document.getElementById('op-user-name');
        if (opNameEl) opNameEl.textContent = realName;
        const opIdEl = document.getElementById('op-user-id');
        if (opIdEl) opIdEl.textContent = user.uid.slice(0, 8).toUpperCase();

        if (!document.getElementById('fb-logout-btn')) {
          const out = document.createElement('button');
          out.id = 'fb-logout-btn'; out.type = 'button'; out.textContent = 'Logout';
          out.style.cssText = 'background:rgba(255,255,255,.92);color:#0f172a;border:1px solid rgba(15,23,42,.15);';
          out.addEventListener('click', async () => { await signOutUser(); location.href = 'staff-login.html'; });
          bar.appendChild(out);
        }

        if (page === 'dashboard') {
          const host = document.querySelector('main') || document.body;
          const sec = document.createElement('section');
          sec.className = 'glass card'; sec.style.cssText = 'max-width:1100px;margin:20px auto;';
          const list = await fetchMyRequests(user.uid);
          const site = window.SEVASETU_SITE || {};
          const renderDash = () => {
            sec.innerHTML = `<h3 style="font-size:16px;font-weight:800;margin:0 0 10px;">📋 My Live Requests (${list.length})</h3>` + (
              list.length ? list.map((r) => {
                const draft = r.draft || null;
                const rec = r.finalReceipt || null;
                const totalFee = Number(r.totalFee || (Number(r.govtFee || 0) + Number(r.serviceFee || 0)) || 50);
                const upiId = site.upiId || '';
                const payee = site.payeeName || 'SevaSetu CSC';
                const upiUri = upiId ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payee)}&am=${totalFee}&cu=INR&tn=${encodeURIComponent(r.userUniqueId || r.id)}` : '';
                return `
                <div style="padding:14px 0;border-top:1px solid rgba(15,23,42,.1);">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div>
                      <b>${escHtml(r.serviceName || r.serviceId)}</b>
                      <span class="badge badge-info" style="margin-left:4px;">${escHtml(r.status)}</span>
                      ${r.userUniqueId ? `<span class="badge badge-violet mono" style="margin-left:4px;">${escHtml(r.userUniqueId)}</span>` : ''}
                      <div class="tiny mt4">Applicant: ${escHtml(r.applicantName)} · ${escHtml(dateLabelFrom(r.createdAt))}${r.receiptNo ? ` · Receipt: <b>${escHtml(r.receiptNo)}</b>` : ''}</div>
                      ${r.lastMessage ? `<div class="tiny mt6" data-chat-id="${escHtml(r.id)}" style="cursor:pointer;padding:6px 10px;border-radius:10px;background:${r.unreadForUser ? 'rgba(239,68,68,.12)' : 'rgba(99,102,241,.08)'};border:1px solid ${r.unreadForUser ? 'rgba(239,68,68,.35)' : 'rgba(99,102,241,.18)'};">💬 <b>${escHtml(r.lastSenderRole || 'msg')}:</b> ${escHtml(r.lastMessage)}${r.unreadForUser ? ' <span style="color:#dc2626;font-weight:800;">(NEW)</span>' : ''}</div>` : ''}
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-glass btn-xs" data-chat-id="${escHtml(r.id)}">💬 Chat${r.unreadForUser ? ' <span class="badge badge-warn" style="margin-left:4px;padding:1px 6px;font-size:10px;">NEW</span>' : ''}</button>
                      <button type="button" class="btn btn-danger btn-xs" data-revoke="${escHtml(r.id)}">${r.revokedByUser ? 'Locked ✓' : 'Revoke'}</button>
                    </div>
                  </div>
                  ${r.status === 'draft_review' && draft ? `
                    <div class="glass mt8" style="padding:12px;border-radius:14px;border:1px solid rgba(245,158,11,.45);">
                      <div style="font-weight:800;font-size:13px;margin-bottom:4px;">📄 Draft Ready for Check</div>
                      ${draft.text ? `<div class="tiny mb6">${linkify(draft.text)}</div>` : ''}
                      ${draft.link ? `<div class="tiny mb6"><a href="${escHtml(draft.link)}" target="_blank" rel="noopener" style="color:#0284c7;text-decoration:underline;">Open Draft Link ↗</a></div>` : ''}
                      ${draft.fileUrl ? `<div class="tiny mb8"><a class="btn btn-glass btn-xs" href="${escHtml(draft.fileUrl)}" target="_blank" rel="noopener">View Attached Draft ↗</a></div>` : ''}
                      <div style="display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-xs" data-approve-draft="${escHtml(r.id)}">✓ Approve Draft &amp; Pay</button>
                        <button type="button" class="btn btn-glass btn-xs" data-chat-id="${escHtml(r.id)}">✏️ Something Wrong? Chat Operator</button>
                      </div>
                    </div>` : ''}
                  ${r.status === 'payment_pending' ? `
                    <div class="glass mt8" style="padding:12px;border-radius:14px;border:1px solid rgba(16,185,129,.45);">
                      <div style="font-weight:800;font-size:13px;margin-bottom:6px;">💳 Pay Fee to Complete (Total: ₹${totalFee})</div>
                      ${upiUri ? `
                        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:8px;">
                          <img src="https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(upiUri)}" alt="UPI QR" style="width:104px;height:104px;border-radius:10px;background:#fff;padding:4px;" />
                          <div>
                            <div class="tiny mono"><b>UPI:</b> ${escHtml(upiId)}</div>
                            <a class="btn btn-teal btn-xs mt6" href="${upiUri}">Pay ₹${totalFee} via UPI App</a>
                          </div>
                        </div>` : `<div class="tiny muted mb6">Admin UPI ID abhi Space Management me set nahi hai.</div>`}
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        <input class="field" style="flex:1;min-width:160px;padding:7px 10px;font-size:12px;" id="utr-${escHtml(r.id)}" placeholder="Enter UTR / Transaction ID" />
                        <button type="button" class="btn btn-primary btn-xs" data-paid="${escHtml(r.id)}">I Have Paid</button>
                      </div>
                    </div>` : ''}
                  ${r.status === 'payment_submitted' ? `<div class="tiny mt6" style="color:#059669;">✓ Payment submitted (UTR: <b>${escHtml(r.utrNumber || '—')}</b>) — verification pending.</div>` : ''}
                  ${r.status === 'completed' && rec ? `
                    <div class="glass mt8" style="padding:12px;border-radius:14px;border:1px solid rgba(14,165,233,.4);">
                      <div style="font-weight:800;font-size:13px;margin-bottom:4px;">✅ Final Receipt / Certificate Ready</div>
                      ${rec.text ? `<div class="tiny mb6">${linkify(rec.text)}</div>` : ''}
                      <div style="display:flex;gap:6px;flex-wrap:wrap;">
                        ${rec.downloadUrl || rec.fileUrl ? `<a class="btn btn-primary btn-xs" href="${escHtml(rec.downloadUrl || rec.fileUrl)}" target="_blank" rel="noopener">⬇ Download Receipt / Cert</a>` : ''}
                        ${rec.link ? `<a class="btn btn-glass btn-xs" href="${escHtml(rec.link)}" target="_blank" rel="noopener">Open Official Link ↗</a>` : ''}
                      </div>
                      <div class="tiny muted mt6">Note: 18 din tak download ke liye safe rahega, phir auto-delete hoga.</div>
                    </div>` : ''}
                </div>`;
              }).join('')
                : `<p class="tiny muted">Abhi koi live request nahi hai — Home page se koi form select karein.</p>`
            );
            sec.querySelectorAll('[data-chat-id]').forEach((b) => b.addEventListener('click', () => {
              const r = list.find((x) => x.id === b.dataset.chatId);
              if (r) openRequestChat(r.id, r, 'user');
            }));
            sec.querySelectorAll('[data-approve-draft]').forEach((b) => b.addEventListener('click', async () => {
              const r = list.find((x) => x.id === b.dataset.approveDraft);
              if (!r) return;
              b.disabled = true; b.textContent = 'Approving…';
              // Delete draft file immediately from Drive (privacy!)
              const sp = window.SEVASETU_SITE || {};
              if (sp.scriptUrl && r.draft?.fileId) {
                try {
                  await fetch(sp.scriptUrl, {
                    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({ action: 'deleteDraft', fileId: r.draft.fileId }),
                  });
                } catch (_) {}
              }
              await updateRequest(r.id, { status: 'payment_pending', draftApproved: true, draftDeleted: true });
              r.status = 'payment_pending'; r.draftApproved = true;
              showToast('Draft approved & deleted from Drive! Ab payment karein.', 'ok');
              renderDash();
            }));
            sec.querySelectorAll('[data-paid]').forEach((b) => b.addEventListener('click', async () => {
              const rid = b.dataset.paid;
              const utr = sec.querySelector(`#utr-${rid}`)?.value.trim() || '';
              if (utr.length < 6) return showToast('Valid UTR / Transaction ID daalo', 'err');
              await updateRequest(rid, { status: 'payment_submitted', utrNumber: utr, paidAt: Date.now(), paymentStatus: 'submitted' });
              const r = list.find((x) => x.id === rid);
              if (r) { r.status = 'payment_submitted'; r.utrNumber = utr; }
              showToast('Payment submitted! Verification ke baad final receipt milegi.', 'ok');
              renderDash();
            }));
            sec.querySelectorAll('[data-revoke]').forEach((b) => b.addEventListener('click', async () => {
              await updateRequest(b.dataset.revoke, { revokedByUser: true, sessionActive: false });
              await writeAuditLog({ userId: user.uid, action: 'user_revoked_access', targetId: b.dataset.revoke });
              b.textContent = 'Locked ✓'; showToast('Operator access locked!', 'ok');
            }));
          };
          renderDash();
          host.prepend(sec);
        }

        if (page === 'operator') {
          const host = document.querySelector('main') || document.body;
          const sec = document.createElement('section');
          sec.className = 'glass card'; sec.style.cssText = 'max-width:1100px;margin:20px auto;';
          const list = await fetchAssignedRequests(user.uid);
          sec.innerHTML = `<h3 style="font-size:16px;font-weight:800;margin:0 0 10px;">🛠 My Assigned Live Tasks (${list.length})</h3>` + (
            list.length ? list.map((r) => `
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;padding:12px 0;border-top:1px solid rgba(15,23,42,.08);">
                <div style="flex:1;min-width:220px;">
                  <b>${escHtml(r.serviceName)}</b> <span class="badge badge-warn">${escHtml(r.status)}</span>
                  ${r.userUniqueId ? `<span class="badge badge-violet mono" style="margin-left:4px;">ID: ${escHtml(r.userUniqueId)}</span>` : ''}
                  <div class="tiny">${escHtml(r.applicantName)} · ${escHtml(r.applicantPhone)}</div>
                  ${r.lastMessage ? `<div class="tiny mt6" data-op-chat="${escHtml(r.id)}" style="cursor:pointer;padding:6px 10px;border-radius:10px;background:${r.unreadForOp ? 'rgba(239,68,68,.12)' : 'rgba(99,102,241,.08)'};border:1px solid ${r.unreadForOp ? 'rgba(239,68,68,.35)' : 'rgba(99,102,241,.18)'};">💬 <b>${escHtml(r.lastSenderRole || 'msg')}:</b> ${escHtml(r.lastMessage)}${r.unreadForOp ? ' <span style="color:#dc2626;font-weight:800;">(NEW)</span>' : ''}</div>` : ''}
                  ${Array.isArray(r.docFiles) && r.docFiles.length ? `<div class="tiny mono" style="margin-top:6px;color:#0f766e;">${r.docFiles.map((df) => {
                    const uid = r.userUniqueId || 'SS';
                    const raw = String(df.docName || df.fileName || 'doc').toLowerCase();
                    let short = 'doc';
                    if (raw.includes('aadhaar') || raw.includes('aadhar')) short = 'aadhaar';
                    else if (raw.includes('photo')) short = 'photo';
                    else if (raw.includes('sign')) short = 'signature';
                    else if (raw.includes('marksheet')) short = 'marksheet';
                    else if (raw.includes('passbook') || raw.includes('bank')) short = 'passbook';
                    else if (raw.includes('income')) short = 'income';
                    else if (raw.includes('caste')) short = 'caste';
                    else if (raw.includes('domicile')) short = 'domicile';
                    else if (raw.includes('pan')) short = 'pan';
                    else if (raw.includes('voter')) short = 'voter';
                    else if (raw.includes('family') || raw.includes('ppp')) short = 'family_id';
                    else short = raw.replace(/\.enc$/i, '').replace(/\.(jpe?g|png|pdf)$/i, '').replace(/^ss-[a-z0-9]+[-_]/i, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 14) || 'doc';
                    return `📎 ${escHtml(uid)}-${short}.jpg (${df.sizeKB || '?'} KB)`;
                  }).join('<br/>')}</div>` : ''}
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
                    ${r.encrypted && r.docPassword ? `<button type="button" class="btn btn-teal btn-xs" data-unlock-pw="${escHtml(r.docPassword)}" data-unlock-uid="${escHtml(r.userUniqueId || r.id)}" data-unlock-fid="${escHtml(r.driveFolderId || '')}" data-unlock-furl="${escHtml(r.driveFolderUrl || '')}">🔓 View &amp; Save Docs</button>` : ''}
                  </div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-start;">
                  <button type="button" class="btn btn-glass btn-xs" data-op-chat="${escHtml(r.id)}">💬 Chat${r.unreadForOp ? ' <span class="badge badge-warn" style="margin-left:4px;padding:1px 6px;font-size:10px;">NEW</span>' : ''}</button>
                  ${r.status !== 'completed' ? `<button type="button" class="btn btn-glass btn-xs" data-op-draft="${escHtml(r.id)}">📄 Send Draft</button>` : ''}
                  ${r.status === 'payment_submitted' ? `<button type="button" class="btn btn-teal btn-xs" data-op-vpay="${escHtml(r.id)}">✓ Verify Pay (${escHtml(r.utrNumber || '')})</button>` : ''}
                  ${r.status !== 'completed' ? `<button type="button" class="btn btn-primary btn-xs" data-op-done="${escHtml(r.id)}">🏁 Final Receipt</button>` : ''}
                </div>
              </div>`).join('')
              : `<p class="tiny muted">Abhi koi assigned live task nahi hai.</p>`
          );
          host.prepend(sec);
          sec.querySelectorAll('[data-copy-pw]').forEach((b) => b.addEventListener('click', () => {
            navigator.clipboard?.writeText(b.dataset.copyPw);
            showToast('Password copied!', 'ok');
          }));
          sec.querySelectorAll('[data-unlock-pw]').forEach((b) => b.addEventListener('click', async () => {
            const pwDefault = b.dataset.unlockPw || '';
            const uidLabel = b.dataset.unlockUid || '';
            const folderId = b.dataset.unlockFid || '';
            const folderUrl = b.dataset.unlockFurl || '';
            const scriptUrl = (window.SEVASETU_SITE && window.SEVASETU_SITE.scriptUrl) || '';

            const m = makeModal('fb-unlock-modal', `🔓 Documents (${escHtml(uidLabel)})`, `
              <div id="ul-status" class="tiny muted" style="margin-bottom:10px;">Loading &amp; decrypting directly from Drive…</div>
              <div id="ul-out" class="grid" style="gap:10px;"></div>
              <details style="margin-top:12px;border-top:1px solid rgba(15,23,42,.1);padding-top:10px;">
                <summary class="tiny" style="cursor:pointer;font-weight:700;">Manual fallback (.enc file select karein)</summary>
                <div style="margin-top:8px;">
                  <input id="ul-pw" class="field mono" style="width:100%;margin-bottom:8px;" value="${escHtml(pwDefault)}" placeholder="Vault Password" />
                  <input id="ul-files" type="file" multiple accept=".enc,application/octet-stream" class="field" style="width:100%;margin-bottom:8px;" />
                  <button id="ul-go" type="button" class="btn btn-glass btn-xs btn-block">Decrypt Selected Files</button>
                </div>
              </details>`);

            const stEl = m.querySelector('#ul-status');
            const out = m.querySelector('#ul-out');

            const triggerDownload = (blob, name) => {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = name;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 5000);
            };

            const renderDecryptedItem = (decBlob, cleanName) => {
              const imgUrl = URL.createObjectURL(decBlob);
              const card = document.createElement('div');
              card.className = 'glass';
              card.style.cssText = 'padding:10px;border-radius:14px;';
              const sizeKB = Math.max(1, Math.round(decBlob.size / 1024));
              card.innerHTML = `
                <img src="${imgUrl}" alt="${escHtml(cleanName)}" style="width:100%;max-height:320px;object-fit:contain;border-radius:10px;background:#fff;" />
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap;">
                  <span class="tiny mono" style="word-break:break-all;">${escHtml(cleanName)} · <b>${sizeKB} KB</b></span>
                  <button type="button" class="btn btn-teal btn-xs dl-jpg-btn">⬇ Save JPG</button>
                </div>`;
              card.querySelector('.dl-jpg-btn').addEventListener('click', () => triggerDownload(decBlob, cleanName));
              out.appendChild(card);
            };

            const b64ToArrayBuffer = (b64) => {
              const bin = atob(b64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              return bytes.buffer;
            };

            const cleanJpgName = (rawName) => {
              const s = String(rawName || 'doc').replace(/\.enc$/i, '').replace(/\.(jpe?g|png|pdf)$/i, '');
              const low = s.toLowerCase();
              let short = 'doc';
              if (low.includes('aadhaar') || low.includes('aadhar')) short = 'aadhaar';
              else if (low.includes('photo')) short = 'photo';
              else if (low.includes('sign')) short = 'signature';
              else if (low.includes('marksheet')) short = 'marksheet';
              else if (low.includes('passbook') || low.includes('bank')) short = 'passbook';
              else if (low.includes('income')) short = 'income';
              else if (low.includes('caste')) short = 'caste';
              else if (low.includes('domicile')) short = 'domicile';
              else if (low.includes('pan')) short = 'pan';
              else if (low.includes('voter')) short = 'voter';
              else if (low.includes('family') || low.includes('ppp')) short = 'family_id';
              else short = s.replace(/^ss-[a-z0-9]+[-_]/i, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase().slice(0, 14) || 'doc';
              const prefix = uidLabel || 'SS';
              return `${prefix}-${short}.jpg`;
            };

            // 1-TAP AUTO FETCH & DECRYPT FROM GOOGLE APPS SCRIPT
            if (scriptUrl && (folderId || folderUrl) && window.SevaVaultCrypto) {
              try {
                const resp = await fetch(scriptUrl, {
                  method: 'POST',
                  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  body: JSON.stringify({ action: 'fetchFolder', folderId, folderUrl }),
                });
                const data = await resp.json();
                if (!data || !data.ok || !Array.isArray(data.files) || !data.files.length) {
                  throw new Error(data?.error || 'Folder me koi file nahi mili.');
                }
                let okCount = 0;
                for (const f of data.files) {
                  try {
                    const buf = b64ToArrayBuffer(f.dataBase64);
                    const decBlob = await window.SevaVaultCrypto.decryptArrayBuffer(buf, pwDefault, 'image/jpeg');
                    renderDecryptedItem(decBlob, cleanJpgName(f.name));
                    okCount++;
                  } catch (dErr) {
                    const errDiv = document.createElement('div');
                    errDiv.className = 'tiny'; errDiv.style.color = '#dc2626';
                    errDiv.textContent = `❌ ${f.name}: ${dErr.message}`;
                    out.appendChild(errDiv);
                  }
                }
                stEl.style.color = '#059669';
                stEl.textContent = `✓ ${okCount} document(s) unlocked! Neeche "Save JPG" se seedha normal JPG download karein.`;
              } catch (err) {
                stEl.style.color = '#d97706';
                stEl.textContent = `Auto-fetch note: ${err.message} (Apps Script update karke New Version deploy karein ya neeche Manual fallback use karein).`;
              }
            } else {
              stEl.style.color = '#d97706';
              stEl.textContent = 'Apps Script URL ya Folder ID missing hai — neeche Manual fallback use karein.';
            }

            // Manual fallback handler
            m.querySelector('#ul-go').addEventListener('click', async () => {
              const files = [...(m.querySelector('#ul-files').files || [])];
              const pw = m.querySelector('#ul-pw').value.trim();
              if (!files.length || !pw) return showToast('File aur password dono chahiye', 'err');
              out.innerHTML = '';
              for (const f of files) {
                try {
                  const buf = await f.arrayBuffer();
                  const decBlob = await window.SevaVaultCrypto.decryptArrayBuffer(buf, pw, 'image/jpeg');
                  renderDecryptedItem(decBlob, cleanJpgName(f.name));
                } catch (err) {
                  const errDiv = document.createElement('div');
                  errDiv.className = 'tiny'; errDiv.style.color = '#dc2626';
                  errDiv.textContent = `❌ ${f.name}: ${err.message}`;
                  out.appendChild(errDiv);
                }
              }
            });
          }));
          sec.querySelectorAll('[data-op-chat]').forEach((b) => b.addEventListener('click', () => {
            const r = list.find((x) => x.id === b.dataset.opChat);
            if (r) openRequestChat(r.id, r, 'operator');
          }));
          sec.querySelectorAll('[data-op-vpay]').forEach((b) => b.addEventListener('click', async () => {
            await updateRequest(b.dataset.opVpay, { paymentVerified: true, paymentStatus: 'verified' });
            showToast('Payment verified!', 'ok'); location.reload();
          }));
          sec.querySelectorAll('[data-op-draft]').forEach((b) => b.addEventListener('click', () => {
            const r = list.find((x) => x.id === b.dataset.opDraft);
            if (!r) return;
            const m = makeModal('fb-draft-modal', `📄 Send Draft for Check (${escHtml(r.userUniqueId || '')})`, `
              <label class="tiny">Message for User (optional)</label>
              <textarea id="dr-text" class="field" rows="2" style="width:100%;margin-bottom:8px;" placeholder="Please check name, DOB & photo carefully"></textarea>
              <label class="tiny">Link (optional)</label>
              <input id="dr-link" class="field" style="width:100%;margin-bottom:8px;" placeholder="https://..." />
              <label class="tiny">Attach Draft File (Image / PDF — auto-deletes after User Approves!)</label>
              <input id="dr-file" type="file" accept="image/*,application/pdf" class="field" style="width:100%;margin-bottom:10px;" />
              <div class="tiny" id="dr-st" style="margin-bottom:8px;"></div>
              <button id="dr-send" type="button" class="btn btn-primary btn-block">Send Draft to User</button>`);
            m.querySelector('#dr-send').addEventListener('click', async () => {
              const text = m.querySelector('#dr-text').value.trim();
              const link = m.querySelector('#dr-link').value.trim();
              const file = m.querySelector('#dr-file').files?.[0] || null;
              const st = m.querySelector('#dr-st');
              if (!text && !link && !file) return showToast('Text, link, ya file me se kam se kam 1 cheez do', 'err');
              const btn = m.querySelector('#dr-send'); btn.disabled = true;
              let fileUrl = '', fileId = '', fileName = '';
              if (file) {
                const sp = window.SEVASETU_SITE || {};
                if (!sp.scriptUrl) { st.style.color = '#dc2626'; st.textContent = 'Admin Space Management me Apps Script URL set nahi hai.'; btn.disabled = false; return; }
                st.textContent = 'Uploading draft to Drive…';
                try {
                  const b64 = await fileToBase64(file);
                  const resp = await fetch(sp.scriptUrl, {
                    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({ action: 'uploadDraft', name: `${r.userUniqueId || 'SS'}-draft-${file.name}`, mimeType: file.type || 'image/jpeg', dataBase64: b64 }),
                  });
                  const d = await resp.json();
                  if (!d || !d.ok) throw new Error(d?.error || 'Draft upload failed');
                  fileUrl = d.fileUrl || ''; fileId = d.fileId || ''; fileName = d.name || file.name;
                } catch (err) {
                  st.style.color = '#dc2626'; st.textContent = err.message; btn.disabled = false; return;
                }
              }
              await updateRequest(r.id, {
                status: 'draft_review',
                draft: { text, link, fileUrl, fileId, fileName, sentAt: Date.now() },
                lastMessage: '📄 Draft ready for check', lastSenderRole: 'operator', lastMessageAt: Date.now(), unreadForUser: true,
              });
              m.remove(); showToast('Draft sent to User!', 'ok'); location.reload();
            });
          }));
          sec.querySelectorAll('[data-op-done]').forEach((b) => b.addEventListener('click', () => {
            const r = list.find((x) => x.id === b.dataset.opDone);
            if (!r) return;
            const m = makeModal('fb-rec-modal', `🏁 Final Receipt / Certificate (${escHtml(r.userUniqueId || '')})`, `
              <label class="tiny">Official Application / Receipt No</label>
              <input id="rc-no" class="field" style="width:100%;margin-bottom:8px;" placeholder="e.g. APP-2026-1234" />
              <label class="tiny">Message (optional)</label>
              <textarea id="rc-text" class="field" rows="2" style="width:100%;margin-bottom:8px;" placeholder="Form submitted successfully!"></textarea>
              <label class="tiny">Link (optional)</label>
              <input id="rc-link" class="field" style="width:100%;margin-bottom:8px;" placeholder="https://..." />
              <label class="tiny">Attach Receipt / Certificate (PDF / Image — saved 18 days)</label>
              <input id="rc-file" type="file" accept="image/*,application/pdf" class="field" style="width:100%;margin-bottom:10px;" />
              <div class="tiny" id="rc-st" style="margin-bottom:8px;"></div>
              <button id="rc-send" type="button" class="btn btn-primary btn-block">Upload Final Receipt &amp; Complete</button>`);
            m.querySelector('#rc-send').addEventListener('click', async () => {
              const no = m.querySelector('#rc-no').value.trim();
              const text = m.querySelector('#rc-text').value.trim();
              const link = m.querySelector('#rc-link').value.trim();
              const file = m.querySelector('#rc-file').files?.[0] || null;
              const st = m.querySelector('#rc-st');
              if (!no && !file && !link) return showToast('Receipt number, link ya file do', 'err');
              const btn = m.querySelector('#rc-send'); btn.disabled = true;
              let fileUrl = '', downloadUrl = '', fileId = '', fileName = '';
              if (file) {
                const sp = window.SEVASETU_SITE || {};
                if (!sp.scriptUrl) { st.style.color = '#dc2626'; st.textContent = 'Apps Script URL set nahi hai.'; btn.disabled = false; return; }
                st.textContent = 'Uploading final receipt to Drive…';
                try {
                  const b64 = await fileToBase64(file);
                  const resp = await fetch(sp.scriptUrl, {
                    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({ action: 'uploadReceipt', name: `${r.userUniqueId || 'SS'}-receipt-${file.name}`, mimeType: file.type || 'application/pdf', dataBase64: b64 }),
                  });
                  const d = await resp.json();
                  if (!d || !d.ok) throw new Error(d?.error || 'Receipt upload failed');
                  fileUrl = d.fileUrl || ''; downloadUrl = d.downloadUrl || fileUrl; fileId = d.fileId || ''; fileName = d.name || file.name;
                } catch (err) {
                  st.style.color = '#dc2626'; st.textContent = err.message; btn.disabled = false; return;
                }
              }
              await updateRequest(r.id, {
                status: 'completed',
                receiptNo: no,
                finalReceipt: { text, link, fileUrl, downloadUrl, fileId, fileName, sentAt: Date.now() },
                lastMessage: '✅ Final receipt ready!', lastSenderRole: 'operator', lastMessageAt: Date.now(), unreadForUser: true,
              });
              m.remove(); showToast('Completed & Receipt sent!', 'ok'); location.reload();
            });
          }));
        }

        if (page === 'admin') {
          let cachedOps = [];
          let cachedForms = {};
          let cachedReqs = {};
          let cachedFb = {};

          const toInputDate = (val) => {
            try {
              const d = val?.toDate ? val.toDate() : (val ? new Date(val) : null);
              if (!d || isNaN(d.getTime())) return '';
              return d.toISOString().slice(0, 10);
            } catch (_) { return ''; }
          };

          const refreshAudit = async () => {
            const logWrap = document.getElementById('security-log');
            if (!logWrap) return;
            const logs = await fetchAuditLogs();
            logs.sort((a, b) => ((b.timestamp?.toMillis?.() || 0) - (a.timestamp?.toMillis?.() || 0)));
            logWrap.innerHTML = logs.length ? logs.slice(0, 12).map((l) => `
              <div class="log-item"><span class="l-ico" style="color:var(--green)">🔒</span>
              <div><p><b>${escHtml(l.action)}</b> ${escHtml(l.note || '')}</p><time>${escHtml(l.actorEmail || '')} · ${escHtml(dateLabelFrom(l.timestamp))}</time></div></div>`).join('')
              : `<p class="tiny muted" style="padding:8px;">Abhi koi audit event record nahi hua hai.</p>`;
          };

          const refreshKpis = (formStats, reqCount) => {
            const kpiWrap = document.getElementById('kpis');
            if (!kpiWrap) return;
            const vals = kpiWrap.querySelectorAll('.k-val');
            if (vals[0] && formStats) vals[0].textContent = formStats.pub;
            if (vals[1] && formStats) vals[1].textContent = formStats.pend;
            if (vals[2] && reqCount !== undefined) vals[2].textContent = `${reqCount} reqs`;
            if (vals[3]) vals[3].textContent = cachedOps.filter((o) => o.active !== false).length;
          };

          const mergeOperators = async () => {
            const [opsDocs, userOps] = await Promise.all([
              fetchOperators().catch(() => []),
              fetchOperatorUsers().catch(() => []),
            ]);
            const byEmail = new Map();
            const byUid = new Map();
            for (const o of opsDocs) {
              const em = String(o.email || '').trim().toLowerCase();
              const item = { ...o, id: o.id, uid: o.uid || '', email: em, name: o.name || em || o.id, active: o.active !== false, fromUsers: false, hasRealUid: Boolean(o.uid) };
              if (item.uid) byUid.set(item.uid, item);
              if (em) byEmail.set(em, item);
            }
            for (const u of userOps) {
              const em = String(u.email || '').trim().toLowerCase();
              const existing = byUid.get(u.id) || (em ? byEmail.get(em) : null);
              if (existing) {
                existing.uid = u.id;
                existing.hasRealUid = true;
                existing.fromUsers = true;
                if (!existing.name) existing.name = u.name || em || u.id;
                if (u.blocked === true) existing.active = false;
                byUid.set(u.id, existing);
              } else {
                const item = {
                  id: u.id, uid: u.id, email: em,
                  name: u.name || em || 'Operator',
                  active: u.blocked !== true,
                  fromUsers: true, hasRealUid: true,
                };
                byUid.set(u.id, item);
                if (em) byEmail.set(em, item);
              }
            }
            const out = [];
            const seen = new Set();
            for (const item of [...byUid.values(), ...byEmail.values(), ...opsDocs]) {
              const key = item.uid || String(item.email || '').toLowerCase() || item.id;
              if (seen.has(key)) continue;
              seen.add(key);
              out.push(item);
            }
            return out;
          };

          const openOperatorModal = (existing = null) => {
            const isEdit = !!existing;
            const m = makeModal('fb-op-modal', isEdit ? '✏️ Edit Operator' : '+ Add Operator (Email)', `
              <label class="tiny">Full Name</label>
              <input id="op-em-name" class="field" style="width:100%;margin-bottom:8px;" placeholder="Operator Full Name" value="${escHtml(existing?.name || '')}" />
              <label class="tiny">Login Email (must match user's Google/Email login)</label>
              <input id="op-em-email" type="email" class="field" style="width:100%;margin-bottom:8px;" placeholder="Operator Login Email" value="${escHtml(existing?.email || '')}" />
              <label class="tiny">Firebase UID (auto-detected if user has already signed in!)</label>
              <input id="op-em-uid" class="field" style="width:100%;margin-bottom:8px;" placeholder="Auto-filled from users collection" value="${escHtml(existing?.uid || '')}" />
              <label class="tiny" style="display:flex;align-items:center;gap:6px;margin-bottom:10px;cursor:pointer;">
                <input id="op-em-act" type="checkbox" ${existing?.active === false ? '' : 'checked'} /> Active Operator
              </label>
              <p class="tiny muted" style="margin:0 0 10px;">Agar user pehle se login kar chuka hai, to email dalte hi <b>UID + role = "operator"</b> automatically link ho jayega.</p>
              <button id="op-em-save" type="button" class="btn btn-primary btn-block">${isEdit ? 'Update Operator' : 'Save & Link Operator'}</button>`);
            m.querySelector('#op-em-save').addEventListener('click', async () => {
              const name = m.querySelector('#op-em-name').value.trim();
              const email = m.querySelector('#op-em-email').value.trim().toLowerCase();
              if (!name || !email.includes('@')) return showToast('Valid naam aur email daalo', 'err');
              let uid = m.querySelector('#op-em-uid').value.trim();
              const active = m.querySelector('#op-em-act').checked;
              // Auto-lookup real Firebase UID from users collection by email
              if (!uid) {
                try {
                  const allUsers = await fetchAllUsers();
                  const match = allUsers.find((u) => String(u.email || '').trim().toLowerCase() === email);
                  if (match) uid = match.id;
                } catch (_) {}
              }
              const docId = uid || (isEdit ? existing.id : email.replace(/[^a-z0-9]/g, '_'));
              await saveOperator(docId, { id: docId, name, email, uid, active });
              if (uid) {
                try { await promoteUserRole(uid, 'operator'); } catch (_) {}
              }
              await writeAuditLog({ userId: user.uid, action: isEdit ? 'admin_updated_operator' : 'admin_added_operator', targetId: docId, note: `${name} (${uid ? 'UID linked' : 'UID pending'})` });
              m.remove();
              showToast(uid ? 'Operator saved & UID linked ✓' : 'Operator saved (user ke login karne par UID link hoga)', 'ok');
              await renderOps(); await renderMasterQueue(); refreshKpis(); refreshAudit();
            });
          };

          const renderOps = async () => {
            const tbody = document.querySelector('#ops-table tbody'); if (!tbody) return;
            cachedOps = await mergeOperators();
            tbody.innerHTML = cachedOps.length ? cachedOps.map((o) => `
              <tr>
                <td><b>${escHtml(o.name)}</b><div class="tiny mono">${escHtml(o.email || '—')}</div></td>
                <td>${o.uid ? `<span class="badge badge-ok mono" title="${escHtml(o.uid)}">✓ ${escHtml(o.uid.slice(0, 8))}</span>` : `<span class="badge badge-warn">UID Pending</span>`}</td>
                <td><span class="badge ${o.active !== false ? 'badge-ok' : 'badge-warn'}">${o.active !== false ? 'Active' : 'Blocked'}</span></td>
                <td style="white-space:nowrap;">
                  <button type="button" class="btn btn-glass btn-xs" data-op-edit="${escHtml(o.id)}">Edit</button>
                  <button type="button" class="btn btn-glass btn-xs" data-op-tog="${escHtml(o.uid || o.id)}" data-cur="${o.active !== false ? '1' : '0'}">${o.active !== false ? 'Block' : 'Unblock'}</button>
                  <button type="button" class="btn btn-danger btn-xs" data-op-del="${escHtml(o.id)}">Del</button>
                </td>
              </tr>`).join('')
              : `<tr><td colspan="4" class="tiny muted center" style="padding:12px;">Koi operator nahi mila — Firebase Console me <code>role="operator"</code> set karein ya upar <b>+ Add</b> dabao.</td></tr>`;
            tbody.querySelectorAll('[data-op-edit]').forEach((b) => b.addEventListener('click', () => {
              const found = cachedOps.find((x) => x.id === b.dataset.opEdit);
              if (found) openOperatorModal(found);
            }));
            tbody.querySelectorAll('[data-op-tog]').forEach((b) => b.addEventListener('click', async () => {
              const target = cachedOps.find((x) => (x.uid || x.id) === b.dataset.opTog);
              const nextActive = b.dataset.cur !== '1';
              await saveOperator(target?.id || b.dataset.opTog, { id: target?.id || b.dataset.opTog, name: target?.name || 'Operator', email: target?.email || '', uid: target?.uid || '', active: nextActive });
              await writeAuditLog({ userId: user.uid, action: 'admin_toggled_operator', targetId: b.dataset.opTog });
              showToast('Operator status updated!', 'ok'); await renderOps(); await renderMasterQueue(); refreshKpis(); refreshAudit();
            }));
            tbody.querySelectorAll('[data-op-del]').forEach((b) => b.addEventListener('click', async () => {
              if (!confirm('Is operator ko list se delete karna hai?')) return;
              await deleteOperator(b.dataset.opDel);
              await writeAuditLog({ userId: user.uid, action: 'admin_deleted_operator', targetId: b.dataset.opDel });
              showToast('Operator deleted!', 'ok'); await renderOps(); await renderMasterQueue(); refreshKpis(); refreshAudit();
            }));
          };

          document.getElementById('add-operator')?.addEventListener('click', () => openOperatorModal(null));

          const renderSvcPrices = async () => {
            const wrap = document.getElementById('svc-price-list'); if (!wrap) return;
            let liveSvcs = []; try { liveSvcs = await fetchServices(); } catch (_) {}
            const liveMap = Object.fromEntries(liveSvcs.map((s) => [s.id, s]));
            const defaults = (typeof SERVICES !== 'undefined' && Array.isArray(SERVICES)) ? SERVICES : [];
            const merged = [], seen = new Set();
            for (const d of defaults) { seen.add(d.id); const ov = liveMap[d.id]; merged.push({ id: d.id, name: ov?.name || d.en, gov: ov?.govt_fee ?? d.gov, svc: ov?.service_charge ?? d.svc, active: ov?.active ?? true, custom: false }); }
            for (const s of liveSvcs) if (!seen.has(s.id) && s.id !== SPACE_DOC_ID && !s.isConfig) merged.push({ id: s.id, name: s.name || s.id, gov: s.govt_fee ?? 0, svc: s.service_charge ?? 0, active: s.active ?? true, custom: true });
            wrap.innerHTML = merged.map((s) => `
              <div class="svc-price-row" data-sid="${escHtml(s.id)}">
                <div class="svc-meta">
                  <input type="text" class="field sp-name" style="width:100%;font-size:13px;font-weight:700;padding:6px 8px;" value="${escHtml(s.name)}" />
                  <div class="tiny mono">${escHtml(s.id)}</div>
                </div>
                <div><label class="tiny">Govt ₹</label><input type="number" min="0" class="field sp-gov" value="${Number(s.gov)}" /></div>
                <div><label class="tiny">Svc ₹</label><input type="number" min="0" class="field sp-svc" value="${Number(s.svc)}" /></div>
                <label class="tiny" style="display:flex;align-items:center;gap:4px;cursor:pointer;"><input type="checkbox" class="sp-act" ${s.active ? 'checked' : ''} /> On</label>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="btn btn-primary btn-xs sp-save">Save</button>
                  <button type="button" class="btn btn-danger btn-xs sp-del" title="Delete / Reset">Del</button>
                </div>
              </div>`).join('');
            wrap.querySelectorAll('.sp-save').forEach((b) => b.addEventListener('click', async () => {
              const row = b.closest('.svc-price-row');
              const name = row.querySelector('.sp-name').value.trim();
              if (!name) return showToast('Service naam blank nahi reh sakta', 'err');
              await saveService(row.dataset.sid, {
                id: row.dataset.sid, name,
                govt_fee: Number(row.querySelector('.sp-gov').value || 0),
                service_charge: Number(row.querySelector('.sp-svc').value || 0),
                active: row.querySelector('.sp-act').checked,
              });
              await writeAuditLog({ userId: user.uid, action: 'admin_updated_service', targetId: row.dataset.sid, note: name });
              showToast('Service live saved!', 'ok'); refreshAudit();
            }));
            wrap.querySelectorAll('.sp-del').forEach((b) => b.addEventListener('click', async () => {
              const row = b.closest('.svc-price-row');
              if (!confirm('Is service override / custom service ko delete karna hai?')) return;
              await deleteService(row.dataset.sid);
              await writeAuditLog({ userId: user.uid, action: 'admin_deleted_service', targetId: row.dataset.sid });
              showToast('Service deleted!', 'ok'); renderSvcPrices(); refreshAudit();
            }));
          };

          document.getElementById('fb-add-service')?.addEventListener('click', () => {
            const m = makeModal('fb-svc-modal', '+ Add New Service', `
              <input id="ns-name" class="field" style="width:100%;margin-bottom:8px;" placeholder="Service Name" />
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
                <input id="ns-gov" type="number" min="0" class="field" value="0" placeholder="Govt ₹" />
                <input id="ns-svc" type="number" min="0" class="field" value="50" placeholder="Svc ₹" />
              </div>
              <button id="ns-save" type="button" class="btn btn-primary btn-block">Save Service Live</button>`);
            m.querySelector('#ns-save').addEventListener('click', async () => {
              const name = m.querySelector('#ns-name').value.trim(); if (!name) return showToast('Naam likho', 'err');
              const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);
              await saveService(id, { id, name, govt_fee: Number(m.querySelector('#ns-gov').value || 0), service_charge: Number(m.querySelector('#ns-svc').value || 0), active: true });
              await writeAuditLog({ userId: user.uid, action: 'admin_added_service', targetId: id, note: name });
              m.remove(); showToast('Service added!', 'ok'); renderSvcPrices(); refreshAudit();
            });
          });

          const openFormModal = (existing = null) => {
            const isEdit = !!existing;
            const docsStr = Array.isArray(existing?.required_docs) ? existing.required_docs.join(', ') : '';
            const curCat = existing?.category || 'Job';
            const curStatus = existing?.status || 'published';
            const m = makeModal('fb-form-modal', isEdit ? '✏️ Edit Live Form' : '+ Add Live Form', `
              <label class="tiny">Form Name</label>
              <input id="fm-name" class="field" style="width:100%;margin-bottom:8px;" placeholder="Form Name" value="${escHtml(existing?.form_name || '')}" />
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div><label class="tiny">Category</label>
                <select id="fm-cat" class="field" style="width:100%;">
                  ${['Job','Scholarship','Certificate','Exam','Scheme','Other'].map((c) => `<option ${curCat === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select></div>
                <div><label class="tiny">Last Date</label><input id="fm-date" type="date" class="field" style="width:100%;" value="${toInputDate(existing?.last_date)}" /></div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div><label class="tiny">Govt Fee ₹</label><input id="fm-gov" type="number" min="0" class="field" style="width:100%;" value="${Number(existing?.govt_fee ?? 0)}" /></div>
                <div><label class="tiny">Service Charge ₹</label><input id="fm-svc" type="number" min="0" class="field" style="width:100%;" value="${Number(existing?.service_charge ?? 50)}" /></div>
              </div>
              <label class="tiny">Required Docs (comma-separated)</label>
              <input id="fm-docs" class="field" style="width:100%;margin-bottom:8px;" placeholder="Aadhaar, Photo, Marksheet" value="${escHtml(docsStr)}" />
              <label class="tiny">Official Source URL (optional)</label>
              <input id="fm-url" class="field" style="width:100%;margin-bottom:8px;" placeholder="https://..." value="${escHtml(existing?.source_url || '')}" />
              <label class="tiny">Status</label>
              <select id="fm-status" class="field" style="width:100%;margin-bottom:12px;">
                <option value="published" ${curStatus === 'published' ? 'selected' : ''}>Published (LIVE)</option>
                <option value="pending_review" ${curStatus === 'pending_review' ? 'selected' : ''}>Pending Review</option>
                <option value="expired" ${curStatus === 'expired' ? 'selected' : ''}>Expired / Archived</option>
              </select>
              <button id="fm-save" type="button" class="btn btn-primary btn-block">${isEdit ? 'Update Form' : 'Save Form'}</button>`);
            m.querySelector('#fm-save').addEventListener('click', async () => {
              const name = m.querySelector('#fm-name').value.trim(); if (!name) return showToast('Naam likho', 'err');
              const payload = {
                form_name: name, category: m.querySelector('#fm-cat').value, last_date: m.querySelector('#fm-date').value,
                govt_fee: m.querySelector('#fm-gov').value, service_charge: m.querySelector('#fm-svc').value,
                required_docs: m.querySelector('#fm-docs').value.split(',').map((s) => s.trim()).filter(Boolean),
                source_url: m.querySelector('#fm-url').value.trim(),
                status: m.querySelector('#fm-status').value,
              };
              if (isEdit) {
                await updateLatestForm(existing.id, payload);
                await writeAuditLog({ userId: user.uid, action: 'admin_updated_form', targetId: existing.id, note: name });
              } else {
                const newId = await createLatestForm(payload);
                await writeAuditLog({ userId: user.uid, action: 'admin_created_form', targetId: newId, note: name });
              }
              m.remove(); showToast(isEdit ? 'Form updated!' : 'Form saved!', 'ok');
              const st = await renderAdminForms(); refreshKpis(st); refreshAudit();
            });
          };

          const renderAdminForms = async () => {
            const formsAdmin = document.getElementById('forms-admin'), pubAdmin = document.getElementById('published-forms'), pendingBadge = document.getElementById('pending-count');
            if (!formsAdmin || !pubAdmin) return { pub: 0, pend: 0 };
            const [pending, published] = await Promise.all([fetchPendingForms(), fetchPublishedForms()]);
            cachedForms = {};
            [...pending, ...published].forEach((f) => { cachedForms[f.id] = f; });
            if (pendingBadge) pendingBadge.textContent = `${pending.length} pending`;
            formsAdmin.innerHTML = pending.length ? pending.map((f) => `
              <article class="glass" style="padding:12px;border-radius:16px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div><div style="font-weight:800;font-size:14px;">${escHtml(f.form_name || f.id)}</div>
                <div class="tiny">${escHtml(f.category || 'General')} · Govt ${formatInr(f.govt_fee)} + Svc ${formatInr(f.service_charge)} · Last: ${escHtml(dateLabelFrom(f.last_date))}</div></div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-glass btn-xs" data-fb-edit="${escHtml(f.id)}">Edit</button>
                  <button type="button" class="btn btn-primary btn-xs" data-fb-pub="${escHtml(f.id)}">Publish</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-fb-arch="${escHtml(f.id)}">Archive</button>
                  <button type="button" class="btn btn-danger btn-xs" data-fb-del="${escHtml(f.id)}">Del</button>
                </div>
              </article>`).join('') : `<div class="tiny muted" style="padding:8px;">Koi pending form nahi hai.</div>`;
            pubAdmin.innerHTML = published.length ? published.map((f) => `
              <div class="glass" style="padding:10px 12px;border-radius:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div><span class="badge badge-ok" style="margin-right:6px;">LIVE</span><b style="font-size:13px;">${escHtml(f.form_name || f.id)}</b>
                <div class="tiny">${escHtml(f.category || 'General')} · Govt ${formatInr(f.govt_fee)} + Svc ${formatInr(f.service_charge)} · Last: ${escHtml(dateLabelFrom(f.last_date))}</div></div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-glass btn-xs" data-fb-edit="${escHtml(f.id)}">Edit</button>
                  <button type="button" class="btn btn-ghost btn-xs" data-fb-arch="${escHtml(f.id)}">Unpin</button>
                  <button type="button" class="btn btn-danger btn-xs" data-fb-del="${escHtml(f.id)}">Del</button>
                </div>
              </div>`).join('') : `<div class="tiny muted" style="padding:8px;">Abhi koi live form published nahi hai.</div>`;
            document.querySelectorAll('[data-fb-edit]').forEach((b) => b.addEventListener('click', () => {
              const found = cachedForms[b.dataset.fbEdit];
              if (found) openFormModal(found);
            }));
            formsAdmin.querySelectorAll('[data-fb-pub]').forEach((b) => b.addEventListener('click', async () => {
              await publishForm(b.dataset.fbPub);
              await writeAuditLog({ userId: user.uid, action: 'admin_published_form', targetId: b.dataset.fbPub });
              showToast('Published!', 'ok'); const st = await renderAdminForms(); refreshKpis(st); refreshAudit();
            }));
            document.querySelectorAll('[data-fb-arch]').forEach((b) => b.addEventListener('click', async () => {
              await archiveForm(b.dataset.fbArch);
              await writeAuditLog({ userId: user.uid, action: 'admin_archived_form', targetId: b.dataset.fbArch });
              showToast('Archived!', 'ok'); const st = await renderAdminForms(); refreshKpis(st); refreshAudit();
            }));
            document.querySelectorAll('[data-fb-del]').forEach((b) => b.addEventListener('click', async () => {
              if (!confirm('Is form ko permanently delete karna hai?')) return;
              await deleteLatestForm(b.dataset.fbDel);
              await writeAuditLog({ userId: user.uid, action: 'admin_deleted_form', targetId: b.dataset.fbDel });
              showToast('Form deleted!', 'ok'); const st = await renderAdminForms(); refreshKpis(st); refreshAudit();
            }));
            return { pub: published.length, pend: pending.length };
          };

          const openRequestModal = (r) => {
            const statuses = ['submitted', 'processing', 'awaiting_payment', 'completed', 'rejected', 'cancelled'];
            const m = makeModal('fb-req-edit-modal', '✏️ Edit Request', `
              <label class="tiny">Service / Form Name</label>
              <input id="re-svc" class="field" style="width:100%;margin-bottom:8px;" value="${escHtml(r.serviceName || r.serviceId || '')}" />
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div><label class="tiny">Applicant Name</label><input id="re-name" class="field" style="width:100%;" value="${escHtml(r.applicantName || '')}" /></div>
                <div><label class="tiny">Phone</label><input id="re-phone" class="field" style="width:100%;" value="${escHtml(r.applicantPhone || '')}" /></div>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
                <div><label class="tiny">Status</label>
                <select id="re-status" class="field" style="width:100%;">
                  ${statuses.map((s) => `<option value="${s}" ${(r.status || 'submitted') === s ? 'selected' : ''}>${s}</option>`).join('')}
                </select></div>
                <div><label class="tiny">Receipt No</label><input id="re-receipt" class="field" style="width:100%;" value="${escHtml(r.receiptNo || '')}" placeholder="e.g. APP-1234" /></div>
              </div>
              <label class="tiny">Assigned Operator</label>
              <select id="re-op" class="field" style="width:100%;margin-bottom:8px;">
                <option value="">-- Unassigned --</option>
                ${cachedOps.filter((o) => o.active !== false).map((o) => `<option value="${escHtml(o.uid || o.id)}" ${r.assignedOperatorId === (o.uid || o.id) ? 'selected' : ''} ${o.uid ? '' : 'disabled'}>${escHtml(o.name)}${o.email ? ` (${escHtml(o.email)})` : ''}${o.uid ? '' : ' [UID missing]'}</option>`).join('')}
              </select>
              <label class="tiny">Notes</label>
              <textarea id="re-notes" class="field" rows="2" style="width:100%;margin-bottom:12px;">${escHtml(r.notes || '')}</textarea>
              <button id="re-save" type="button" class="btn btn-primary btn-block">Update Request</button>`);
            m.querySelector('#re-save').addEventListener('click', async () => {
              await updateRequest(r.id, {
                serviceName: m.querySelector('#re-svc').value.trim(),
                applicantName: m.querySelector('#re-name').value.trim(),
                applicantPhone: m.querySelector('#re-phone').value.trim(),
                status: m.querySelector('#re-status').value,
                receiptNo: m.querySelector('#re-receipt').value.trim(),
                assignedOperatorId: m.querySelector('#re-op').value,
                notes: m.querySelector('#re-notes').value.trim(),
              });
              await writeAuditLog({ userId: user.uid, action: 'admin_updated_request', targetId: r.id });
              m.remove(); showToast('Request updated!', 'ok'); const cnt = await renderMasterQueue(); refreshKpis(null, cnt); refreshAudit();
            });
          };

          const renderMasterQueue = async () => {
            const mqBody = document.getElementById('master-queue-body'); if (!mqBody) return 0;
            const allReqs = await fetchAllRequests();
            cachedReqs = {};
            allReqs.forEach((r) => { cachedReqs[r.id] = r; });
            const statuses = ['submitted', 'processing', 'awaiting_payment', 'completed', 'rejected', 'cancelled'];
            mqBody.innerHTML = allReqs.length ? allReqs.map((r) => `
              <tr>
                <td><b>${escHtml(r.serviceName || r.serviceId)}</b>${r.userUniqueId ? ` <span class="badge badge-violet mono" style="font-size:10px;">${escHtml(r.userUniqueId)}</span>` : ''}<div class="tiny">${escHtml(r.applicantName)} · ${escHtml(r.applicantPhone)}${Array.isArray(r.docFiles) && r.docFiles.length ? ` · 📎 ${r.docFiles.length} docs` : ''}${r.receiptNo ? ` · #${escHtml(r.receiptNo)}` : ''}</div>${r.lastMessage ? `<div class="tiny mt4" style="color:${r.unreadForAdmin ? '#dc2626' : '#0f766e'};font-weight:${r.unreadForAdmin ? '700' : '500'};">💬 <b>${escHtml(r.lastSenderRole || 'msg')}:</b> ${escHtml(r.lastMessage)}</div>` : ''}${r.encrypted ? `<div class="tiny mt4" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">${r.driveFolderUrl ? `<a class="badge badge-info" href="${escHtml(r.driveFolderUrl)}" target="_blank" rel="noopener">Drive Folder ↗</a>` : ''}<span class="badge badge-ok mono">🔑 ${escHtml(r.docPassword || '')}</span></div>` : ''}</td>
                <td>
                  <select class="field" style="padding:5px 7px;font-size:12px;" data-req-st="${escHtml(r.id)}">
                    ${statuses.map((s) => `<option value="${s}" ${(r.status || 'submitted') === s ? 'selected' : ''}>${s}</option>`).join('')}
                  </select>
                </td>
                <td style="white-space:nowrap;">
                  <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap;">
                    <select class="field" style="padding:5px 7px;font-size:12px;max-width:170px;" data-assign-sel="${escHtml(r.id)}">
                      <option value="">-- Assign Operator --</option>
                      ${cachedOps.filter((o) => o.active !== false).map((o) => `<option value="${escHtml(o.uid || o.id)}" ${r.assignedOperatorId === (o.uid || o.id) ? 'selected' : ''} ${o.uid ? '' : 'disabled'}>${escHtml(o.name)}${o.email ? ` (${escHtml(o.email)})` : ''}${o.uid ? '' : ' [UID missing]'}</option>`).join('')}
                    </select>
                    <button type="button" class="btn btn-glass btn-xs" data-req-chat="${escHtml(r.id)}">💬${r.unreadForAdmin ? ' NEW' : ''}</button>
                    <button type="button" class="btn btn-glass btn-xs" data-req-edit="${escHtml(r.id)}">Edit</button>
                    <button type="button" class="btn btn-danger btn-xs" data-req-del="${escHtml(r.id)}">Del</button>
                  </div>
                </td>
              </tr>`).join('')
              : `<tr><td colspan="3" class="tiny muted center" style="padding:12px;">Abhi koi live request nahi hai.</td></tr>`;
            mqBody.querySelectorAll('[data-req-st]').forEach((sel) => sel.addEventListener('change', async () => {
              await updateRequest(sel.dataset.reqSt, { status: sel.value });
              await writeAuditLog({ userId: user.uid, action: 'admin_changed_req_status', targetId: sel.dataset.reqSt, note: sel.value });
              showToast('Status updated!', 'ok'); refreshAudit();
            }));
            mqBody.querySelectorAll('[data-assign-sel]').forEach((sel) => sel.addEventListener('change', async () => {
              if (!sel.value) return;
              await updateRequest(sel.dataset.assignSel, { assignedOperatorId: sel.value, status: 'processing' });
              await writeAuditLog({ userId: user.uid, action: 'admin_assigned_operator', targetId: sel.dataset.assignSel, note: sel.value });
              showToast('Operator assigned!', 'ok'); renderMasterQueue(); refreshAudit();
            }));
            mqBody.querySelectorAll('[data-req-chat]').forEach((b) => b.addEventListener('click', () => {
              const found = cachedReqs[b.dataset.reqChat];
              if (found) openRequestChat(found.id, found, 'admin');
            }));
            mqBody.querySelectorAll('[data-req-edit]').forEach((b) => b.addEventListener('click', () => {
              const found = cachedReqs[b.dataset.reqEdit];
              if (found) openRequestModal(found);
            }));
            mqBody.querySelectorAll('[data-req-del]').forEach((b) => b.addEventListener('click', async () => {
              if (!confirm('Is request ko delete karna hai?')) return;
              await deleteRequest(b.dataset.reqDel);
              await writeAuditLog({ userId: user.uid, action: 'admin_deleted_request', targetId: b.dataset.reqDel });
              showToast('Request deleted!', 'ok'); const cnt = await renderMasterQueue(); refreshKpis(null, cnt); refreshAudit();
            }));
            return allReqs.length;
          };

          const openFeedbackModal = (x) => {
            const statuses = ['open', 'reviewed', 'planned', 'resolved'];
            const m = makeModal('fb-fbr-modal', '✏️ Edit Feedback / Reply', `
              <label class="tiny">Title</label>
              <input id="fbr-title" class="field" style="width:100%;margin-bottom:8px;" value="${escHtml(x.title || '')}" />
              <label class="tiny">Message</label>
              <textarea id="fbr-msg" class="field" rows="2" style="width:100%;margin-bottom:8px;">${escHtml(x.message || '')}</textarea>
              <label class="tiny">Status</label>
              <select id="fbr-status" class="field" style="width:100%;margin-bottom:8px;">
                ${statuses.map((s) => `<option value="${s}" ${(x.status || 'open') === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
              <label class="tiny">Admin Reply</label>
              <textarea id="fbr-reply" class="field" rows="2" style="width:100%;margin-bottom:12px;" placeholder="Enter reply...">${escHtml(x.admin_reply || '')}</textarea>
              <button id="fbr-save" type="button" class="btn btn-primary btn-block">Save Changes</button>`);
            m.querySelector('#fbr-save').addEventListener('click', async () => {
              await updateFeedback(x.id, {
                title: m.querySelector('#fbr-title').value.trim(),
                message: m.querySelector('#fbr-msg').value.trim(),
                status: m.querySelector('#fbr-status').value,
                admin_reply: m.querySelector('#fbr-reply').value.trim(),
              });
              await writeAuditLog({ userId: user.uid, action: 'admin_updated_feedback', targetId: x.id });
              m.remove(); showToast('Feedback updated!', 'ok'); renderInbox(); refreshAudit();
            });
          };

          const renderInbox = async () => {
            const wrap = document.getElementById('inbox'); if (!wrap) return;
            const list = await fetchAllFeedback();
            cachedFb = {};
            list.forEach((x) => { cachedFb[x.id] = x; });
            if (!list.length) { wrap.innerHTML = `<div class="glass card center"><p class="tiny muted">Abhi koi request/suggestion nahi aayi hai.</p></div>`; return; }
            const cycle = ['open', 'reviewed', 'planned', 'resolved'];
            wrap.innerHTML = list.map((x) => `
              <article class="glass" style="padding:14px;border-radius:18px;">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:6px;">
                  <span class="badge badge-violet">${escHtml(x.senderRole || 'user')} · ${escHtml(x.type || 'other')}</span>
                  <button type="button" class="badge badge-info" style="cursor:pointer;border:none;" data-fbr-st="${escHtml(x.id)}" data-cur="${escHtml(x.status || 'open')}">${escHtml(x.status || 'open')} ↻</button>
                </div>
                <div style="font-weight:800;font-size:14px;">${escHtml(x.title)}</div>
                <p class="tiny mt6">${escHtml(x.message)}</p>
                ${x.admin_reply ? `<div class="tiny mt6" style="color:#059669;"><b>Reply:</b> ${escHtml(x.admin_reply)}</div>` : ''}
                <div style="display:flex;gap:6px;margin-top:8px;">
                  <button type="button" class="btn btn-glass btn-xs" data-fbr-edit="${escHtml(x.id)}">Edit / Reply</button>
                  <button type="button" class="btn btn-danger btn-xs" data-fbr-del="${escHtml(x.id)}">Delete</button>
                </div>
              </article>`).join('');
            wrap.querySelectorAll('[data-fbr-st]').forEach((b) => b.addEventListener('click', async () => {
              await updateFeedback(b.dataset.fbrSt, { status: cycle[(cycle.indexOf(b.dataset.cur) + 1) % cycle.length] }); renderInbox();
            }));
            wrap.querySelectorAll('[data-fbr-edit]').forEach((b) => b.addEventListener('click', () => {
              const found = cachedFb[b.dataset.fbrEdit];
              if (found) openFeedbackModal(found);
            }));
            wrap.querySelectorAll('[data-fbr-del]').forEach((b) => b.addEventListener('click', async () => {
              if (!confirm('Is feedback entry ko delete karna hai?')) return;
              await deleteFeedback(b.dataset.fbrDel);
              await writeAuditLog({ userId: user.uid, action: 'admin_deleted_feedback', targetId: b.dataset.fbrDel });
              showToast('Feedback deleted!', 'ok'); renderInbox(); refreshAudit();
            }));
          };

          await renderOps();
          const [formStats, reqCount] = await Promise.all([renderAdminForms(), renderMasterQueue()]);
          const initSpaceMgmt = async () => {
            const em = document.getElementById('sm-email');
            if (!em) return;
            const wa = document.getElementById('sm-wa');
            const call = document.getElementById('sm-call');
            const drive = document.getElementById('sm-drive');
            const scriptUrl = document.getElementById('sm-script-url');
            const upiIdEl = document.getElementById('sm-upi-id');
            const payeeEl = document.getElementById('sm-payee');
            const upi = document.getElementById('sm-upi');
            const st = document.getElementById('sm-status');
            const btn = document.getElementById('sm-save-btn');
            const cur = (await fetchSpaceConfig()) || {};
            const fallback = window.SEVASETU_SITE || {};
            em.value = cur.email || fallback.email || '';
            wa.value = cur.whatsapp || fallback.whatsappNumber || '';
            call.value = cur.callNumber || fallback.callNumber || '';
            drive.value = cur.driveUrl || fallback.driveUrl || '';
            if (scriptUrl) scriptUrl.value = cur.scriptUrl || fallback.scriptUrl || '';
            if (upiIdEl) upiIdEl.value = cur.upiId || fallback.upiId || '';
            if (payeeEl) payeeEl.value = cur.payeeName || fallback.payeeName || 'SevaSetu CSC';
            upi.value = cur.paymentNote || fallback.paymentNote || '';
            btn?.addEventListener('click', async () => {
              const payload = {
                email: em.value.trim(),
                whatsapp: wa.value.replace(/[^0-9]/g, ''),
                callNumber: call.value.trim(),
                driveUrl: drive.value.trim(),
                scriptUrl: scriptUrl ? scriptUrl.value.trim() : '',
                upiId: upiIdEl ? upiIdEl.value.trim() : '',
                payeeName: payeeEl ? payeeEl.value.trim() : 'SevaSetu CSC',
                paymentNote: upi.value.trim(),
              };
              await saveSpaceConfig(payload);
              applySpaceToSite(payload);
              await writeAuditLog({ userId: user.uid, action: 'admin_updated_space_mgmt', targetId: SPACE_DOC_ID, note: payload.email });
              if (st) { st.style.color = '#059669'; st.textContent = '✓ Space settings live saved!'; }
              showToast('Space Management updated!', 'ok');
              refreshAudit();
            });
          };
          initSpaceMgmt();
          renderSvcPrices();
          const renderAdminChats = () => {
            const box = document.getElementById('admin-chat-inbox');
            const cnt = document.getElementById('admin-chat-count');
            if (!box) return;
            const threads = Object.values(cachedReqs)
              .filter((r) => (Array.isArray(r.chatMessages) && r.chatMessages.length) || r.lastMessage)
              .sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
            if (cnt) cnt.textContent = `${threads.length} active`;
            box.innerHTML = threads.length ? threads.map((r) => {
              const op = cachedOps.find((o) => (o.uid || o.id) === r.assignedOperatorId);
              const t = r.lastMessageAt ? new Date(r.lastMessageAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
              return `<button type="button" class="glass" data-adm-chat="${escHtml(r.id)}" style="text-align:left;padding:11px 13px;border-radius:14px;border:1px solid ${r.unreadForAdmin ? 'rgba(239,68,68,.5)' : 'rgba(148,163,184,.25)'};cursor:pointer;display:flex;justify-content:space-between;gap:10px;align-items:center;width:100%;">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:800;font-size:13.5px;">${escHtml(r.userUniqueId || 'SS')} · ${escHtml(r.applicantName || '')} ${r.unreadForAdmin ? '<span style="color:#ef4444;">●</span>' : ''}</div>
                  <div class="tiny" style="margin-top:2px;color:${r.unreadForAdmin ? '#dc2626' : 'inherit'};font-weight:${r.unreadForAdmin ? '700' : '500'};word-break:break-word;"><b>${escHtml(r.lastSenderRole || '')}:</b> ${escHtml(r.lastMessage || '')}${r.unreadForAdmin ? ' <span class="badge badge-warn" style="margin-left:4px;padding:1px 6px;font-size:9px;">NEW</span>' : ''}</div>
                  <div class="tiny" style="opacity:.75;">Operator: ${escHtml(op ? op.name : 'Unassigned')}</div>
                </div>
                <span class="tiny mono">${escHtml(t)}</span>
              </button>`;
            }).join('') : `<div class="tiny muted" style="padding:8px;">Abhi koi live chat message nahi hai.</div>`;
            box.querySelectorAll('[data-adm-chat]').forEach((b) => b.addEventListener('click', () => {
              const r = cachedReqs[b.dataset.admChat];
              if (r) openRequestChat(r.id, r, 'admin');
            }));
          };
          renderAdminChats();

          /* === ADMIN DASHBOARD CUSTOMIZER (Reorder + Resize + Save) === */
          const initAdminCustomizer = () => {
            const main = document.getElementById('admin-root');
            if (!main || document.getElementById('adm-layout-bar')) return;
            const STORE_KEY = 'sevasetu-admin-layout-v1';

            // Collect all customizable dashboard cards inside admin-root
            const rawCards = [...main.querySelectorAll('section.glass.card')];
            if (!rawCards.length) return;

            // Create clean unified CSS grid container holding customizable cards
            const board = document.createElement('div');
            board.id = 'adm-custom-board';
            board.style.cssText = 'display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px;align-items:start;margin-top:14px;';

            // Keep first header hero card at top (never hidden/squished), move the rest into board
            const hero = rawCards[0];
            const panels = rawCards.slice(1);
            if (!panels.length) return;

            // Inject toolbar right below hero
            const toolbar = document.createElement('div');
            toolbar.id = 'adm-layout-bar';
            toolbar.className = 'glass';
            toolbar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:10px 14px;border-radius:16px;margin-bottom:10px;';
            toolbar.innerHTML = `
              <span class="tiny" style="font-weight:700;">🧩 Dashboard Layout</span>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-glass btn-xs" id="adm-edit-layout-btn">⚙ Customize Order &amp; Size</button>
                <button type="button" class="btn btn-ghost btn-xs" id="adm-reset-layout-btn" style="display:none;">↺ Reset</button>
              </div>`;
            hero.insertAdjacentElement('afterend', toolbar);
            toolbar.insertAdjacentElement('afterend', board);

            // Assign stable IDs to every panel
            const panelMap = new Map();
            panels.forEach((el, idx) => {
              const pid = el.id || ('adm-panel-' + idx);
              el.dataset.admPid = pid;
              panelMap.set(pid, el);
              board.appendChild(el);
            });

            // Hide empty legacy columns wrapper left behind
            main.querySelectorAll('.grid.cols-2').forEach((g) => { if (!g.querySelector('section')) g.style.display = 'none'; });

            const loadLayout = () => {
              try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (_) { return {}; }
            };
            const saveLayout = (cfg) => {
              try { localStorage.setItem(STORE_KEY, JSON.stringify(cfg)); } catch (_) {}
            };

            let editMode = false;
            const defaultSpan = (pid) => (pid === 'kpis' || pid === 'service-price-panel' || pid === 'admin-chat-panel' || pid === 'space-mgmt-panel') ? 12 : 6;

            const applyLayout = () => {
              const cfg = loadLayout();
              const order = Array.isArray(cfg.order) ? cfg.order : [];
              const spans = cfg.spans || {};
              const hidden = cfg.hidden || {};

              const orderedIds = [...order.filter((id) => panelMap.has(id)), ...[...panelMap.keys()].filter((id) => !order.includes(id))];
              orderedIds.forEach((pid) => {
                const el = panelMap.get(pid);
                if (!el) return;
                board.appendChild(el);
                const sp = Number(spans[pid] || defaultSpan(pid));
                el.style.gridColumn = window.innerWidth <= 760 ? 'span 12' : `span ${sp}`;
                el.style.display = (!editMode && hidden[pid]) ? 'none' : '';
                el.style.opacity = hidden[pid] ? '0.45' : '1';
                el.style.outline = editMode ? '2px dashed rgba(99,102,241,.55)' : '';
                el.style.outlineOffset = editMode ? '2px' : '';

                // Inject / toggle compact edit controls bar inside panel
                let ctl = el.querySelector('.adm-card-ctl');
                if (!ctl) {
                  ctl = document.createElement('div');
                  ctl.className = 'adm-card-ctl';
                  ctl.style.cssText = 'display:none;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:10px;padding:6px 8px;border-radius:10px;background:rgba(99,102,241,.14);font-size:11px;';
                  ctl.innerHTML = `
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="btn btn-glass btn-xs" data-mv="-1" title="Move up">↑</button>
                      <button type="button" class="btn btn-glass btn-xs" data-mv="1" title="Move down">↓</button>
                    </div>
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="btn btn-glass btn-xs" data-sp="4">Small</button>
                      <button type="button" class="btn btn-glass btn-xs" data-sp="6">Half</button>
                      <button type="button" class="btn btn-glass btn-xs" data-sp="12">Full</button>
                      <button type="button" class="btn btn-glass btn-xs" data-hg="1">Hide/Show</button>
                    </div>`;
                  el.prepend(ctl);
                  ctl.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', () => {
                    const cur = loadLayout();
                    const list = [...orderedIds];
                    const idx = list.indexOf(pid);
                    const next = idx + Number(b.dataset.mv);
                    if (next < 0 || next >= list.length) return;
                    [list[idx], list[next]] = [list[next], list[idx]];
                    cur.order = list;
                    saveLayout(cur); applyLayout();
                  }));
                  ctl.querySelectorAll('[data-sp]').forEach((b) => b.addEventListener('click', () => {
                    const cur = loadLayout();
                    cur.spans = cur.spans || {};
                    cur.spans[pid] = Number(b.dataset.sp);
                    saveLayout(cur); applyLayout();
                  }));
                  ctl.querySelector('[data-hg]').addEventListener('click', () => {
                    const cur = loadLayout();
                    cur.hidden = cur.hidden || {};
                    cur.hidden[pid] = !cur.hidden[pid];
                    saveLayout(cur); applyLayout();
                  });
                }
                ctl.style.display = editMode ? 'flex' : 'none';
              });
            };

            const editBtn = document.getElementById('adm-edit-layout-btn');
            const resetBtn = document.getElementById('adm-reset-layout-btn');
            editBtn.addEventListener('click', () => {
              editMode = !editMode;
              editBtn.textContent = editMode ? '✓ Done Customizing' : '⚙ Customize Order & Size';
              resetBtn.style.display = editMode ? '' : 'none';
              applyLayout();
            });
            resetBtn.addEventListener('click', () => {
              localStorage.removeItem(STORE_KEY);
              applyLayout();
              showToast('Layout reset to default!', 'ok');
            });
            window.addEventListener('resize', applyLayout);
            applyLayout();
          };
          initAdminCustomizer();

          renderInbox();
          refreshKpis(formStats, reqCount);
          refreshAudit();

          if (!document.getElementById('fb-add-form-btn')) {
            const addF = document.createElement('button');
            addF.id = 'fb-add-form-btn'; addF.type = 'button'; addF.textContent = '+ Add Form';
            addF.style.cssText = 'background:linear-gradient(135deg,#10b981,#0d9488);color:#fff;';
            bar.prepend(addF);
            const seedB = document.createElement('button');
            seedB.id = 'fb-seed-btn'; seedB.type = 'button'; seedB.textContent = '🌱 Seed Forms';
            seedB.style.cssText = 'background:linear-gradient(135deg,#6366f1,#0ea5e9);color:#fff;';
            bar.prepend(seedB);
            seedB.addEventListener('click', async () => {
              seedB.disabled = true; seedB.textContent = 'Seeding…';
              try { const n = await seedDemoLatestForms(); showToast(`${n} forms added!`, 'ok'); seedB.textContent = '✓ Seeded'; const st = await renderAdminForms(); refreshKpis(st); }
              catch (err) { showToast(err.message || 'Seed failed', 'err'); seedB.disabled = false; seedB.textContent = '🌱 Seed'; }
            });
            addF.addEventListener('click', () => openFormModal(null));
          }
        }
      } catch (err) {
        console.warn('[SevaSetu] Guard error:', err);
        guardOverlay.innerHTML = `<div><p style="color:#dc2626;">Error: ${escHtml(err.message || 'Check console')}</p><a class="btn btn-primary btn-sm mt8" href="staff-login.html">Back to Login</a></div>`;
      }
    });
  }

  authMod.onAuthStateChanged(auth, async (u) => {
    const navBtn = document.getElementById('nav-login');
    if (!u) {
      try { const s = JSON.parse(localStorage.getItem('csc-user') || 'null'); if (s && !s.uid) localStorage.removeItem('csc-user'); } catch (_) { localStorage.removeItem('csc-user'); }
      if (typeof state !== 'undefined') state.user = null;
      if (navBtn) navBtn.innerHTML = 'Login';
      return;
    }
    const role = await getUserRole(u.uid).catch(() => 'user');
    localStorage.setItem('csc-user', JSON.stringify({ uid: u.uid, name: u.displayName || u.email, email: u.email, role }));
    if (typeof state !== 'undefined') state.user = { uid: u.uid, name: u.displayName || u.email, email: u.email, role };
    if (navBtn) navBtn.innerHTML = 'My Dashboard';
  });

  document.dispatchEvent(new CustomEvent('sevafirebase:ready', { detail: window.SevaFirebase }));
}

bootFirebase().catch((err) => {
  console.warn('[SevaSetu] Firebase init skipped:', err);
  window.SevaFirebase = { ready: false, error: err };
  document.getElementById('fb-role-guard')?.remove();
});
