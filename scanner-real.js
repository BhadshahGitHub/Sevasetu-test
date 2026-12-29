/* ==========================================================================
   SevaSetu — Direct Smart Document Scanner v12 (Zero 5-Step Wizard!)
   - Form select → Required docs list → tap "Scan" beside each doc
   - Opens live rear camera immediately (no scripted "Guide" step!)
   - Real-time <canvas> frame analyzer (brightness / glare / sharpness)
   - Dynamic Hindi/English voice guidance (toggleable) + auto-capture toggle
   - Auto-crop to framing box + auto-resize/compress to exact target KB JPEG
   - Double-side support: Front → Back → auto-merge onto 1 clean white page
   - Standardized filenames: {UniqueID}_{ApplicantName}_{DocName}.jpg
   - Single "Download All" & "Send All & Submit" routed to Admin Space Mgmt
   ========================================================================== */
(() => {
  'use strict';

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const slug = (s) => String(s || 'doc').trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32) || 'doc';

  function getOrCreateUserId() {
    try {
      const fbUser = JSON.parse(localStorage.getItem('csc-user') || 'null');
      if (fbUser && fbUser.uid) {
        const derived = 'SS-' + fbUser.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
        localStorage.setItem('sevasetu-unique-id', derived);
        return derived;
      }
      let existing = localStorage.getItem('sevasetu-unique-id');
      if (!existing) {
        const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
        existing = 'SS-' + rand + Date.now().toString(36).slice(-2).toUpperCase();
        localStorage.setItem('sevasetu-unique-id', existing);
      }
      return existing;
    } catch (_) {
      return 'SS-USER';
    }
  }

  function inferSpec(name) {
    const n = String(name || '').toLowerCase();
    if (n.includes('photo') && !n.includes('id')) return { targetKB: 40, minKB: 15, maxW: 600, ratio: 3.5 / 4.5, doubleSide: false, label: 'JPG · ≤40 KB' };
    if (n.includes('sign')) return { targetKB: 20, minKB: 5, maxW: 600, ratio: 3.5 / 1.5, doubleSide: false, label: 'JPG · ≤20 KB' };
    if (n.includes('aadhaar') || n.includes('aadhar') || n.includes('voter') || n.includes('license') || n.includes('driving') || n.includes('pan') || n.includes('id card') || n.includes('family id') || n.includes('ppp')) {
      return { targetKB: 80, minKB: 20, maxW: 1200, ratio: 1.586, doubleSide: true, label: 'JPG · ≤80 KB · Front+Back' };
    }
    if (n.includes('passbook') || n.includes('bank')) return { targetKB: 100, minKB: 20, maxW: 1280, ratio: 1.45, doubleSide: false, label: 'JPG · ≤100 KB' };
    return { targetKB: 100, minKB: 20, maxW: 1240, ratio: 1 / 1.32, doubleSide: false, label: 'JPG · ≤100 KB' };
  }

  function speakHi(text, enabled) {
    if (!enabled) return;
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN'; u.rate = 1.03;
      speechSynthesis.speak(u);
    } catch (_) {}
  }

  const probeCanvas = document.createElement('canvas');
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });

  function analyzeFrame(video) {
    const w = 120, h = 90;
    probeCanvas.width = w; probeCanvas.height = h;
    probeCtx.drawImage(video, 0, 0, w, h);
    const data = probeCtx.getImageData(0, 0, w, h).data;
    let sum = 0, glare = 0, edge = 0;
    const total = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += lum;
      if (lum > 246) glare++;
      if (i >= 4 && (i / 4) % w !== 0) {
        const prev = 0.299 * data[i - 4] + 0.587 * data[i - 3] + 0.114 * data[i - 2];
        edge += Math.abs(lum - prev);
      }
    }
    const avg = sum / total;
    const glarePct = (glare / total) * 100;
    const sharp = edge / total;
    let msg = 'Perfect! Steady rakhein', color = '#10b981', score = 92, voice = 'Perfect, ab photo click ho rahi hai';
    if (avg < 68) { msg = 'Roshni kam hai — bright light me layein'; color = '#f59e0b'; score = 38; voice = 'Roshni kam hai, thodi roshni me laayein'; }
    else if (glarePct > 14) { msg = 'Flash/glare aa raha hai — halka tilt karein'; color = '#f59e0b'; score = 46; voice = 'Chamak aa rahi hai, halka sa tedha karein'; }
    else if (sharp < 5.5) { msg = 'Thoda blur hai — phone halka peeche aur steady rakhein'; color = '#ef4444'; score = 42; voice = 'Phone ko halka sa seedha aur steady rakhein'; }
    else if (avg > 218) { msg = 'Over-bright hai — direct flash se door rakhein'; color = '#f59e0b'; score = 55; voice = 'Bahut tez roshni hai, thoda chhaya me laayein'; }
    return { score, msg, color, voice };
  }

  // Crops centered frame matching the visible guide rectangle
  function cropFromVideo(video, targetRatio) {
    const vw = video.videoWidth || 1280;
    const vh = video.videoHeight || 720;
    // Guide occupies ~84% width or ~74% height inside video
    let cw = vw * 0.86;
    let ch = cw / targetRatio;
    if (ch > vh * 0.8) {
      ch = vh * 0.8;
      cw = ch * targetRatio;
    }
    const sx = Math.max(0, (vw - cw) / 2);
    const sy = Math.max(0, (vh - ch) / 2);
    const c = document.createElement('canvas');
    c.width = Math.round(cw);
    c.height = Math.round(ch);
    const ctx = c.getContext('2d');
    ctx.drawImage(video, sx, sy, cw, ch, 0, 0, c.width, c.height);
    return c;
  }

  function cropFromImage(img, targetRatio) {
    const iw = img.naturalWidth || img.width || 1000;
    const ih = img.naturalHeight || img.height || 700;
    // Keep full image safely scaled on white background without cutting off document edges
    const c = document.createElement('canvas');
    c.width = iw; c.height = ih;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, iw, ih);
    ctx.drawImage(img, 0, 0);
    return c;
  }

  // Merges Front + Back canvases onto ONE clean white page (vertical card sheet)
  function mergeTwoSides(frontCanvas, backCanvas) {
    const pad = 36;
    const gap = 34;
    const maxW = Math.max(frontCanvas.width, backCanvas.width, 900);
    const fH = Math.round((frontCanvas.height / frontCanvas.width) * (maxW - pad * 2));
    const bH = Math.round((backCanvas.height / backCanvas.width) * (maxW - pad * 2));
    const out = document.createElement('canvas');
    out.width = maxW;
    out.height = pad + fH + gap + bH + pad;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.drawImage(frontCanvas, pad, pad, maxW - pad * 2, fH);
    ctx.strokeRect(pad, pad, maxW - pad * 2, fH);
    ctx.drawImage(backCanvas, pad, pad + fH + gap, maxW - pad * 2, bH);
    ctx.strokeRect(pad, pad + fH + gap, maxW - pad * 2, bH);
    return out;
  }

  async function compressCanvasToKB(srcCanvas, targetKB, maxW) {
    const ratio = srcCanvas.width > maxW ? maxW / srcCanvas.width : 1;
    const c = document.createElement('canvas');
    c.width = Math.max(300, Math.round(srcCanvas.width * ratio));
    c.height = Math.max(200, Math.round(srcCanvas.height * ratio));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(srcCanvas, 0, 0, c.width, c.height);

    const targetBytes = Math.max(12, targetKB) * 1024;
    let q = 0.88, best = null;
    for (let i = 0; i < 8; i++) {
      const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', q));
      if (!blob) break;
      best = blob;
      if (blob.size <= targetBytes) break;
      q -= 0.09;
      if (q < 0.25) break;
    }
    return best;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  function loadImgFromFile(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = (e) => { URL.revokeObjectURL(url); rej(e); };
      img.src = url;
    });
  }

  function getAdminSpace() {
    const s = window.SEVASETU_SITE || {};
    return {
      email: String(s.email || s.supportEmail || '').trim(),
      whatsapp: String(s.whatsappNumber || '').replace(/[^0-9]/g, ''),
      driveUrl: String(s.driveUrl || '').trim(),
      scriptUrl: String(s.scriptUrl || '').trim(),
      defaultChannel: String(s.defaultChannel || 'email').toLowerCase(),
    };
  }

  function shortDocSlug(docName) {
    const n = String(docName || 'doc').toLowerCase();
    if (n.includes('aadhaar') || n.includes('aadhar')) return 'aadhaar';
    if (n.includes('passport') && n.includes('photo')) return 'photo';
    if (n.includes('photo')) return 'photo';
    if (n.includes('sign')) return 'signature';
    if (n.includes('marksheet') || n.includes('10th')) return 'marksheet_10';
    if (n.includes('12th')) return 'marksheet_12';
    if (n.includes('passbook') || n.includes('bank')) return 'passbook';
    if (n.includes('income')) return 'income_cert';
    if (n.includes('caste')) return 'caste_cert';
    if (n.includes('domicile') || n.includes('residence')) return 'domicile';
    if (n.includes('pan')) return 'pan';
    if (n.includes('voter')) return 'voter_id';
    if (n.includes('driving') || n.includes('license')) return 'dl';
    if (n.includes('family') || n.includes('ppp')) return 'family_id';
    return String(docName || 'doc').split(/[·•(]/)[0].replace(/\b(jpeg|jpg|pdf|png|kb|dpi|mb|white|bg|blue|black|required|pending|done|scan|front|back)\b/gi, '').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').toLowerCase().slice(0, 18) || 'doc';
  }
  function makeFileName(uniqueId, applicantName, docName) {
    return `${uniqueId}-${shortDocSlug(docName)}.jpg`;
  }

  // Only activate on request.html with direct scan workspace
  function initDirectScanner() {
    const listEl = document.getElementById('ds-doc-list');
    if (!listEl) return;

    let uniqueId = getOrCreateUserId();
    let formTitle = 'CSC Application';
    let formId = new URLSearchParams(location.search).get('id') || 'custom';
    let docs = []; // { id, name, spec, doubleSide, blob, url, sizeKB, fileName }
    let selectedChannel = 'email';

    const uidBadge = document.getElementById('ds-uid-badge');
    const progressEl = document.getElementById('ds-progress-text');
    const destBadge = document.getElementById('ds-dest-badge');
    const dlAllBtn = document.getElementById('ds-download-all');
    const sendBtn = document.getElementById('ds-send-submit-btn');
    const statusEl = document.getElementById('ds-submit-status');
    const nameInput = document.getElementById('ds-applicant-name');
    const phoneInput = document.getElementById('ds-applicant-phone');
    const noteInput = document.getElementById('ds-applicant-note');

    // Pre-fill applicant name from signed-in Firebase user if empty
    try {
      const u = JSON.parse(localStorage.getItem('csc-user') || 'null');
      if (u && u.name && nameInput && !nameInput.value) nameInput.value = u.name;
    } catch (_) {}

    const syncHeaderMeta = () => {
      uniqueId = getOrCreateUserId();
      if (uidBadge) uidBadge.textContent = `ID: ${uniqueId}`;
      const sp = getAdminSpace();
      if (destBadge) {
        if (sp.scriptUrl) destBadge.textContent = '🔒 Auto Drive Vault (AES-256)';
        else if (selectedChannel === 'whatsapp') destBadge.textContent = sp.whatsapp ? `→ WA: +${sp.whatsapp}` : '→ Admin WhatsApp (set in Space Mgmt)';
        else destBadge.textContent = sp.email ? `→ ${sp.email}` : '→ Admin Email (set in Space Mgmt)';
      }
      const readyCount = docs.filter((d) => !!d.blob).length;
      if (progressEl) progressEl.textContent = `${readyCount} / ${docs.length} documents ready`;
      if (dlAllBtn) dlAllBtn.disabled = readyCount === 0;
    };

    const refreshAllFilenames = () => {
      const appName = nameInput?.value.trim() || 'User';
      docs.forEach((d) => {
        if (d.blob) d.fileName = makeFileName(uniqueId, appName, d.name);
      });
    };

    nameInput?.addEventListener('input', () => { refreshAllFilenames(); renderList(); });

    document.querySelectorAll('#ds-channel-pills .chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#ds-channel-pills .chip').forEach((x) => x.classList.remove('on'));
        btn.classList.add('on');
        selectedChannel = btn.dataset.ch || 'email';
        syncHeaderMeta();
      });
    });

    function openCameraForDoc(docItem) {
      let stream = null, timer = null, voiceOn = true, autoOn = false, goodTicks = 0, lastVoice = 0;
      const isDouble = !!docItem.doubleSide;
      let side = 1; // 1 = front, 2 = back
      let frontCanvas = null;

      document.getElementById('ds-cam-modal')?.remove();
      const modal = document.createElement('div');
      modal.id = 'ds-cam-modal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:1600;background:#020617;color:#fff;display:flex;flex-direction:column;';
      modal.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:rgba(15,23,42,.92);gap:8px;">
          <div>
            <div style="font-weight:800;font-size:15px;">${esc(docItem.name)}</div>
            <div id="ds-cam-side" style="font-size:12px;color:#38bdf8;font-weight:700;">${isDouble ? 'STEP 1/2: Front side frame me rakhein' : 'Document frame me rakhein'}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" id="ds-cam-voice" class="btn btn-glass btn-xs" style="color:#fff;">🔊 Hindi</button>
            <button type="button" id="ds-cam-auto" class="btn btn-glass btn-xs" style="color:#fff;">Auto: OFF</button>
            <button type="button" id="ds-cam-close" style="border:none;background:rgba(255,255,255,.14);color:#fff;border-radius:50%;width:34px;height:34px;font-size:20px;cursor:pointer;">×</button>
          </div>
        </div>
        <div style="position:relative;flex:1;overflow:hidden;background:#000;display:grid;place-items:center;">
          <video id="ds-cam-video" playsinline autoplay muted style="width:100%;height:100%;object-fit:cover;"></video>
          <div id="ds-cam-guide" style="position:absolute;width:86%;max-width:520px;aspect-ratio:${docItem.spec.ratio};max-height:78%;border:3px solid #38bdf8;border-radius:16px;box-shadow:0 0 0 9999px rgba(0,0,0,.45);pointer-events:none;transition:border-color .2s;"></div>
          <div id="ds-cam-tip" style="position:absolute;bottom:14px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,.88);padding:8px 14px;border-radius:999px;font-size:13px;font-weight:700;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis;">Camera starting…</div>
        </div>
        <div style="padding:14px;background:rgba(15,23,42,.95);display:flex;gap:10px;justify-content:center;align-items:center;">
          <button type="button" id="ds-cam-capture" class="btn btn-primary" style="flex:1;max-width:340px;padding:13px;font-size:15px;font-weight:800;">
            ${isDouble ? 'Capture Front Side' : 'Capture & Auto-Crop'}
          </button>
        </div>`;
      document.body.appendChild(modal);

      const video = modal.querySelector('#ds-cam-video');
      const tip = modal.querySelector('#ds-cam-tip');
      const guide = modal.querySelector('#ds-cam-guide');
      const sideLabel = modal.querySelector('#ds-cam-side');
      const capBtn = modal.querySelector('#ds-cam-capture');
      const voiceBtn = modal.querySelector('#ds-cam-voice');
      const autoBtn = modal.querySelector('#ds-cam-auto');

      const cleanup = () => {
        if (timer) clearInterval(timer);
        if (stream) stream.getTracks().forEach((t) => t.stop());
        try { speechSynthesis?.cancel(); } catch (_) {}
        modal.remove();
      };

      modal.querySelector('#ds-cam-close').addEventListener('click', cleanup);
      voiceBtn.addEventListener('click', () => { voiceOn = !voiceOn; voiceBtn.textContent = voiceOn ? '🔊 Hindi' : '🔇 Muted'; });
      autoBtn.addEventListener('click', () => { autoOn = !autoOn; autoBtn.textContent = autoOn ? 'Auto: ON' : 'Auto: OFF'; goodTicks = 0; });

      const finishWithCanvas = async (finalCanvas) => {
        tip.textContent = 'Auto-cropping & resizing…';
        capBtn.disabled = true;
        const blob = await compressCanvasToKB(finalCanvas, docItem.spec.targetKB, docItem.spec.maxW);
        cleanup();
        if (!blob) return;
        if (docItem.url) URL.revokeObjectURL(docItem.url);
        docItem.blob = blob;
        docItem.url = URL.createObjectURL(blob);
        docItem.sizeKB = Math.max(1, Math.round(blob.size / 1024));
        docItem.fileName = makeFileName(uniqueId, nameInput?.value.trim() || 'User', docItem.name);
        renderList();
      };

      const doCapture = async () => {
        if (!video.videoWidth) return;
        const cropped = cropFromVideo(video, docItem.spec.ratio);
        if (isDouble && side === 1) {
          frontCanvas = cropped;
          side = 2;
          goodTicks = 0;
          sideLabel.textContent = 'STEP 2/2: Ab BACK side frame me rakhein';
          capBtn.textContent = 'Capture Back & Merge 1 Page';
          tip.style.background = '#059669';
          tip.textContent = '✓ Front saved! Ab card palat kar BACK dikhayein';
          speakHi('Front save ho gaya. Ab card palat kar back side dikhayein.', voiceOn);
          return;
        }
        if (isDouble && side === 2 && frontCanvas) {
          const merged = mergeTwoSides(frontCanvas, cropped);
          await finishWithCanvas(merged);
          return;
        }
        await finishWithCanvas(cropped);
      };

      capBtn.addEventListener('click', doCapture);

      (async () => {
        try {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            tip.textContent = 'Camera supported nahi hai — Gallery button use karein.';
            return;
          }
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
          video.srcObject = stream;
          speakHi(isDouble ? `${docItem.name} ka front side frame me rakhein` : `${docItem.name} ko frame me rakhein`, voiceOn);
          timer = setInterval(() => {
            if (!video.videoWidth) return;
            const res = analyzeFrame(video);
            tip.textContent = `${res.msg} (${res.score}%)`;
            tip.style.background = res.color;
            guide.style.borderColor = res.color;
            if (Date.now() - lastVoice > 5500 && res.score < 70) { speakHi(res.voice, voiceOn); lastVoice = Date.now(); }
            if (autoOn && res.score >= 75) {
              goodTicks++;
              if (goodTicks >= 3) { goodTicks = 0; doCapture(); }
            } else { goodTicks = 0; }
          }, 420);
        } catch (err) {
          tip.textContent = 'Camera permission denied — Gallery button use karein.';
        }
      })();
    }

    async function handleGalleryUpload(docItem, fileList) {
      if (!fileList || !fileList.length) return;
      try {
        let finalCanvas;
        if (fileList.length >= 2) {
          const [i1, i2] = await Promise.all([loadImgFromFile(fileList[0]), loadImgFromFile(fileList[1])]);
          finalCanvas = mergeTwoSides(cropFromImage(i1, docItem.spec.ratio), cropFromImage(i2, docItem.spec.ratio));
        } else {
          const img = await loadImgFromFile(fileList[0]);
          finalCanvas = cropFromImage(img, docItem.spec.ratio);
        }
        const blob = await compressCanvasToKB(finalCanvas, docItem.spec.targetKB, docItem.spec.maxW);
        if (!blob) return;
        if (docItem.url) URL.revokeObjectURL(docItem.url);
        docItem.blob = blob;
        docItem.url = URL.createObjectURL(blob);
        docItem.sizeKB = Math.max(1, Math.round(blob.size / 1024));
        docItem.fileName = makeFileName(uniqueId, nameInput?.value.trim() || 'User', docItem.name);
        renderList();
      } catch (err) {
        console.warn('Upload failed:', err);
      }
    }

    function renderList() {
      syncHeaderMeta();
      if (!docs.length) {
        listEl.innerHTML = `<div class="tiny muted" style="padding:14px;text-align:center">Is form ke liye documents list load ho rahi hai…</div>`;
        return;
      }
      listEl.innerHTML = docs.map((d, i) => `
        <div class="ds-doc-row ${d.blob ? 'ready' : ''}" data-idx="${i}">
          <div style="display:flex;align-items:center;gap:12px;min-width:190px;flex:1;">
            ${d.url ? `<img src="${d.url}" alt="${esc(d.name)}" class="ds-thumb" />` : `<div class="ds-thumb" style="display:grid;place-items:center;background:rgba(99,102,241,.1);font-size:22px;">📄</div>`}
            <div>
              <div style="font-weight:800;font-size:14.5px;">${esc(d.name)} ${d.blob ? '<span class="badge badge-ok" style="margin-left:4px;">Ready</span>' : ''}</div>
              <div class="tiny muted">${d.doubleSide ? '2-Side (Front + Back → 1 Page)' : '1-Side'} · Target ≤${d.spec.targetKB} KB JPG</div>
              ${d.blob ? `<div class="tiny mono" style="color:#059669;margin-top:3px;word-break:break-all;">${esc(d.fileName)} (${d.sizeKB} KB)</div>` : ''}
            </div>
          </div>
          <div class="ds-doc-actions">
            <button type="button" class="btn btn-glass btn-xs" data-act="toggle-side" data-idx="${i}">${d.doubleSide ? '2-Side' : '1-Side'}</button>
            <button type="button" class="btn btn-primary btn-xs" data-act="scan" data-idx="${i}">${d.blob ? 'Retake' : 'Scan'}</button>
            <label class="btn btn-glass btn-xs" style="cursor:pointer;">Gallery<input type="file" accept="image/*" ${d.doubleSide ? 'multiple' : ''} data-act="file" data-idx="${i}" style="display:none;" /></label>
            ${d.blob ? `<button type="button" class="btn btn-teal btn-xs" data-act="dl" data-idx="${i}">Save</button>` : ''}
          </div>
        </div>`).join('');

      listEl.querySelectorAll('[data-act="toggle-side"]').forEach((b) => b.addEventListener('click', () => {
        const d = docs[Number(b.dataset.idx)]; if (!d) return;
        d.doubleSide = !d.doubleSide;
        renderList();
      }));
      listEl.querySelectorAll('[data-act="scan"]').forEach((b) => b.addEventListener('click', () => {
        const d = docs[Number(b.dataset.idx)]; if (d) openCameraForDoc(d);
      }));
      listEl.querySelectorAll('[data-act="file"]').forEach((inp) => inp.addEventListener('change', () => {
        const d = docs[Number(inp.dataset.idx)]; if (d) handleGalleryUpload(d, inp.files);
      }));
      listEl.querySelectorAll('[data-act="dl"]').forEach((b) => b.addEventListener('click', () => {
        const d = docs[Number(b.dataset.idx)]; if (d?.blob) downloadBlob(d.blob, d.fileName);
      }));
    }

    dlAllBtn?.addEventListener('click', () => {
      const ready = docs.filter((d) => !!d.blob);
      ready.forEach((d, idx) => setTimeout(() => downloadBlob(d.blob, d.fileName), idx * 280));
    });

    sendBtn?.addEventListener('click', async () => {
      const appName = nameInput?.value.trim() || '';
      const appPhone = phoneInput?.value.trim() || '';
      const appNote = noteInput?.value.trim() || '';
      if (!appName || appPhone.length < 10) {
        if (statusEl) { statusEl.style.color = '#dc2626'; statusEl.textContent = 'Pehle Applicant Name aur 10-digit Phone Number daalein.'; }
        return;
      }
      refreshAllFilenames();
      const ready = docs.filter((d) => !!d.blob);
      const docFiles = ready.map((d) => ({ docName: d.name, fileName: d.fileName, sizeKB: d.sizeKB, format: 'JPG', doubleSide: !!d.doubleSide }));
      sendBtn.disabled = true;
      if (statusEl) { statusEl.style.color = '#475569'; statusEl.textContent = 'Submitting request to Admin…'; }

      try {
        const sp = getAdminSpace();
        let docPassword = '';
        let driveFolderUrl = '';
        let driveFolderId = '';
        let encryptedUploaded = false;

        // 1. If Admin configured Google Apps Script URL, encrypt in browser (AES-256) & upload directly to Drive!
        if (ready.length && sp.scriptUrl && window.SevaVaultCrypto) {
          try {
            docPassword = window.SevaVaultCrypto.generatePassword();
            const encFiles = [];
            for (let i = 0; i < ready.length; i++) {
              const d = ready[i];
              if (statusEl) { statusEl.style.color = '#475569'; statusEl.textContent = `Encrypting ${i + 1}/${ready.length} (AES-256)…`; }
              const encBlob = await window.SevaVaultCrypto.encryptBlob(d.blob, docPassword);
              const b64 = await window.SevaVaultCrypto.blobToBase64(encBlob);
              const encName = d.fileName + '.enc';
              encFiles.push({ name: encName, dataBase64: b64, mimeType: 'application/octet-stream' });
              docFiles[i].encFileName = encName;
            }
            if (statusEl) { statusEl.style.color = '#475569'; statusEl.textContent = 'Uploading password-locked folder to Drive…'; }
            const folderName = `${uniqueId}_${slug(appName)}`;
            const resp = await fetch(sp.scriptUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({ folderName, driveUrl: sp.driveUrl, files: encFiles }),
            });
            const data = await resp.json();
            if (data && data.ok) {
              driveFolderUrl = data.folderUrl || '';
              driveFolderId = data.folderId || '';
              encryptedUploaded = true;
            } else {
              console.warn('[SevaSetu] Drive Vault upload returned error:', data);
            }
          } catch (upErr) {
            console.warn('[SevaSetu] Drive Vault upload failed, falling back to share:', upErr);
          }
        }

        // 2. Save request + Unique ID + Drive link + Password in Firestore (RBAC protected!)
        if (window.SevaFirebase && window.SevaFirebase.ready) {
          if (!window.SevaFirebase.auth.currentUser) await window.SevaFirebase.signInWithGoogle();
          await window.SevaFirebase.submitRequest({
            serviceId: formId,
            serviceName: formTitle,
            applicantName: appName,
            applicantPhone: appPhone,
            notes: appNote,
            userUniqueId: uniqueId,
            docFiles,
            docPassword: encryptedUploaded ? docPassword : '',
            driveFolderUrl,
            driveFolderId,
            encrypted: encryptedUploaded,
            sendChannel: encryptedUploaded ? 'drive_vault' : selectedChannel,
          });
        }

        if (encryptedUploaded) {
          if (statusEl) {
            statusEl.style.color = '#059669';
            statusEl.innerHTML = `🔒 Locked &amp; uploaded to Drive! <b>ID: ${esc(uniqueId)}</b> · Password: <b>${esc(docPassword)}</b>`;
          }
          setTimeout(() => { location.href = 'dashboard.html'; }, 2400);
          return;
        }

        // 3. Fallback when Drive script isn't set or failed: build summary text & share via WA/Email
        const summaryText = [
          `SevaSetu Application Request`,
          `Unique ID: ${uniqueId}`,
          `Form: ${formTitle}`,
          `Applicant: ${appName}`,
          `Phone: ${appPhone}`,
          appNote ? `Note: ${appNote}` : '',
          ``,
          `Documents (${docFiles.length}):`,
          ...docFiles.map((f, i) => `${i + 1}. ${f.fileName} (${f.sizeKB} KB)`),
        ].filter(Boolean).join('\n');

        // 3. Try native Web Share API with ALL scanned JPEG files attached together (works great on Android/iOS!)
        let sharedNatively = false;
        if (ready.length && navigator.canShare) {
          const files = ready.map((d) => new File([d.blob], d.fileName, { type: 'image/jpeg' }));
          if (navigator.canShare({ files })) {
            try {
              await navigator.share({ title: `${uniqueId} - ${formTitle}`, text: summaryText, files });
              sharedNatively = true;
            } catch (_) {}
          }
        }

        // 4. Desktop / Fallback: download all files + open Admin Email or WhatsApp compose pre-filled
        if (!sharedNatively) {
          ready.forEach((d, idx) => setTimeout(() => downloadBlob(d.blob, d.fileName), idx * 260));
          if (selectedChannel === 'whatsapp') {
            if (sp.whatsapp) window.open(`https://wa.me/${sp.whatsapp}?text=${encodeURIComponent(summaryText + '\n\n(Downloaded JPG files attach karein)')}`, '_blank', 'noopener');
          } else {
            const to = sp.email || '';
            window.open(`mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(`[${uniqueId}] ${formTitle} - ${appName}`)}&body=${encodeURIComponent(summaryText + '\n\n(Downloaded JPG files attach karein)')}`, '_blank');
          }
        }

        if (statusEl) {
          statusEl.style.color = '#059669';
          statusEl.innerHTML = `✓ Request submitted! <b>ID: ${esc(uniqueId)}</b> · Opening dashboard…`;
        }
        setTimeout(() => { location.href = 'dashboard.html'; }, 1400);
      } catch (err) {
        if (statusEl) { statusEl.style.color = '#dc2626'; statusEl.textContent = err?.message || 'Submit failed'; }
        sendBtn.disabled = false;
      }
    });

    function readFallbackDocsFromChecklist() {
      const items = [...document.querySelectorAll('#checklist li')];
      if (!items.length) return [];
      return items.map((li) => {
        const titleEl = li.querySelector('b, .name, strong');
        const raw = (titleEl?.textContent || li.textContent.split(/[·•\n]/)[0] || '').replace(/Required|Pending|Done|Scan|JPEG|PDF|DPI|KB/gi, '').replace(/📄/g, '').replace(/\s+/g, ' ').trim();
        return raw || 'Document';
      }).filter(Boolean);
    }

    function setDocs(docNames, meta = {}) {
      if (meta.title) formTitle = meta.title;
      if (meta.id) formId = meta.id;
      const clean = (Array.isArray(docNames) ? docNames : []).map((n) => String(n).trim()).filter(Boolean);
      const finalNames = clean.length ? clean : ['Aadhaar Card', 'Passport Photo'];
      docs = finalNames.map((name, i) => {
        const spec = inferSpec(name);
        return { id: `doc-${i}`, name, spec, doubleSide: spec.doubleSide, blob: null, url: '', sizeKB: 0, fileName: '' };
      });
      renderList();
    }

    // Public API for firebase-bridge.js
    window.SevaDirectScanner = { setDocs, syncHeaderMeta, getUniqueId: () => uniqueId };

    // Initial boot: wait briefly for app.js to populate #checklist, then sync if live form hasn't already called setDocs
    setTimeout(() => {
      if (!docs.length) {
        const h1 = document.querySelector('#req-header h1')?.textContent?.trim();
        setDocs(readFallbackDocsFromChecklist(), { title: h1 || formTitle, id: formId });
      }
    }, 350);
    setTimeout(() => syncHeaderMeta(), 900);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initDirectScanner);
  else initDirectScanner();
})();
