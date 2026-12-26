/* ==========================================================================
   SevaSetu — Real-Time AI-Assisted Camera Scanner (scanner-real.js v10)
   - Analyzes ACTUAL live video frames via <canvas> every 450ms:
     * Brightness (dark vs glare detection)
     * Sharpness / blur (neighbor pixel gradient energy)
   - Optional Auto-Capture when live frame is sharp & well-lit
   - Exact target-KB JPEG resize/compress (client-side, zero server cost)
   - Direct Send via WhatsApp / Gmail (Web Share API file attach on mobile)
   ========================================================================== */
(function () {
  if (document.body?.dataset?.page !== 'request') return;

  const PRESETS = {
    photo:     { label: 'Passport Photo (350×450 · ≤50 KB)',  w: 350,  h: 450,  maxKB: 50 },
    signature: { label: 'Signature (140×60 · ≤20 KB)',        w: 140,  h: 60,   maxKB: 20 },
    aadhaar:   { label: 'Aadhaar / ID (1200px · ≤150 KB)',    w: 1200, h: 0,    maxKB: 150 },
    marksheet: { label: 'Marksheet / Doc (1200px · ≤200 KB)', w: 1200, h: 0,    maxKB: 200 },
  };

  let lastSpeak = '';
  let lastSpeakAt = 0;
  function speakLive(text, enabled) {
    if (!enabled) return;
    const now = Date.now();
    if (text === lastSpeak && now - lastSpeakAt < 4500) return;
    lastSpeak = text; lastSpeakAt = now;
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN'; u.rate = 0.98;
      speechSynthesis.speak(u);
    } catch (_) {}
  }

  /* ---- Real Live Frame Quality Analyzer (runs on actual video pixels) --- */
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 160; probeCanvas.height = 120;
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });

  function analyzeFrame(video) {
    if (!video || video.readyState < 2 || !video.videoWidth) {
      return { score: 0, msg: 'Camera start ho raha hai…', color: '#475569', ready: false };
    }
    probeCtx.drawImage(video, 0, 0, 160, 120);
    const data = probeCtx.getImageData(0, 0, 160, 120).data;
    let sumLuma = 0, blown = 0, edges = 0;
    const total = 160 * 120;
    const luma = new Float32Array(total);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      luma[p] = y; sumLuma += y;
      if (y > 246) blown++;
    }
    const avg = sumLuma / total;
    const glarePct = (blown / total) * 100;
    for (let r = 1; r < 119; r++) {
      for (let c = 1; c < 159; c++) {
        const idx = r * 160 + c;
        const gx = Math.abs(luma[idx + 1] - luma[idx - 1]);
        const gy = Math.abs(luma[idx + 160] - luma[idx - 160]);
        edges += gx + gy;
      }
    }
    const sharpness = edges / total;

    if (avg < 55) return { score: 25, msg: 'रोशनी कम है — लाइट की तरफ ले जाएँ', color: '#d97706', ready: false };
    if (glarePct > 18) return { score: 35, msg: 'चमक (Glare) ज़्यादा है — थोड़ा एंगल बदलें', color: '#d97706', ready: false };
    if (sharpness < 14) return { score: 45, msg: 'फोटो धुंधली है — हाथ सीधा और स्थिर रखें', color: '#dc2626', ready: false };
    const score = Math.min(100, Math.round(55 + Math.min(35, sharpness * 1.1) + (avg >= 85 && avg <= 200 ? 10 : 0)));
    return { score, msg: 'बिल्कुल साफ है! फोटो कैप्चर करें ✓', color: '#059669', ready: score >= 75 };
  }

  function compressToTargetKB(imgSource, preset) {
    return new Promise((resolve) => {
      const srcW = imgSource.videoWidth || imgSource.naturalWidth || imgSource.width;
      const srcH = imgSource.videoHeight || imgSource.naturalHeight || imgSource.height;
      if (!srcW || !srcH) return resolve(null);
      const canvas = document.createElement('canvas');
      let tw = preset.w, th = preset.h;
      if (!th) {
        const scale = Math.min(1, tw / srcW);
        tw = Math.round(srcW * scale); th = Math.round(srcH * scale);
      }
      canvas.width = tw; canvas.height = th;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, tw, th);
      const srcRatio = srcW / srcH, dstRatio = tw / th;
      let sx = 0, sy = 0, sw = srcW, sh = srcH;
      if (preset.h) {
        if (srcRatio > dstRatio) { sw = Math.round(srcH * dstRatio); sx = Math.round((srcW - sw) / 2); }
        else { sh = Math.round(srcW / dstRatio); sy = Math.round((srcH - sh) / 2); }
      }
      ctx.drawImage(imgSource, sx, sy, sw, sh, 0, 0, tw, th);

      let quality = 0.92;
      const encode = () => {
        canvas.toBlob((blob) => {
          if (!blob) return resolve(null);
          if (blob.size / 1024 <= preset.maxKB || quality <= 0.25) {
            resolve({ blob, width: tw, height: th, sizeKB: (blob.size / 1024).toFixed(1) });
          } else { quality -= 0.08; encode(); }
        }, 'image/jpeg', quality);
      };
      encode();
    });
  }

  function openRealScanner() {
    document.getElementById('real-scanner-modal')?.remove();
    let stream = null, timer = null, lastOut = null, lastBlobUrl = null, stableTicks = 0;

    const modal = document.createElement('div');
    modal.id = 'real-scanner-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:1350;display:grid;place-items:center;background:rgba(15,23,42,.62);backdrop-filter:blur(10px);padding:10px;';
    modal.innerHTML = `
      <div class="glass" style="width:100%;max-width:490px;max-height:94vh;overflow-y:auto;padding:16px;border-radius:22px;background:rgba(255,255,255,.97);color:#0f172a;box-shadow:0 24px 60px rgba(15,23,42,.32);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;font-size:16px;font-weight:800;">📷 Live Smart Scanner</h3>
          <button id="rs-close" type="button" style="border:none;background:none;font-size:24px;cursor:pointer;line-height:1;">×</button>
        </div>
        <select id="rs-preset" class="field" style="width:100%;margin-bottom:8px;">
          ${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
        </select>
        <div style="position:relative;border-radius:16px;overflow:hidden;background:#0f172a;aspect-ratio:4/3;display:grid;place-items:center;margin-bottom:8px;">
          <video id="rs-video" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;display:none;"></video>
          <img id="rs-preview" alt="Resized preview" style="max-width:100%;max-height:100%;display:none;" />
          <div id="rs-frame" style="position:absolute;inset:10%;border:2px dashed rgba(255,255,255,.85);border-radius:14px;pointer-events:none;transition:border-color .2s;"></div>
          <span id="rs-empty" style="color:#cbd5e1;font-size:12.5px;padding:12px;text-align:center;">Starting camera… ya neeche Gallery / File chuno</span>
        </div>
        <div style="padding:8px 10px;border-radius:12px;background:rgba(15,23,42,.06);margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px;font-weight:700;">
            <span id="rs-live-msg">Live frame check waiting…</span>
            <span id="rs-score" class="mono">0%</span>
          </div>
          <div style="height:6px;border-radius:99px;background:rgba(15,23,42,.12);margin-top:6px;overflow:hidden;">
            <div id="rs-bar" style="height:100%;width:0%;background:#6366f1;transition:width .25s,background .25s;"></div>
          </div>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:12px;margin-bottom:8px;">
          <label style="display:flex;align-items:center;gap:5px;cursor:pointer;"><input id="rs-auto" type="checkbox" checked /> Auto-Capture</label>
          <label style="display:flex;align-items:center;gap:5px;cursor:pointer;"><input id="rs-voice" type="checkbox" checked /> Hindi Audio</label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <button id="rs-capture" type="button" class="btn btn-primary btn-sm" style="flex:1;display:none;">Capture Now</button>
          <button id="rs-retry" type="button" class="btn btn-glass btn-sm" style="flex:1;display:none;">Retake</button>
          <label class="btn btn-glass btn-sm" style="flex:1;text-align:center;cursor:pointer;display:grid;place-items:center;">
            Gallery / File <input id="rs-file" type="file" accept="image/*" capture="environment" style="display:none;" />
          </label>
        </div>
        <div id="rs-result" class="tiny" style="min-height:18px;text-align:center;"></div>
        <div id="rs-actions" style="display:none;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <a id="rs-download" class="btn btn-glass btn-sm" style="flex:1;justify-content:center;" download="sevasetu-ready.jpg">Download JPG</a>
          <button id="rs-wa" type="button" class="btn btn-teal btn-sm" style="flex:1;">Send WhatsApp</button>
          <button id="rs-mail" type="button" class="btn btn-primary btn-sm" style="flex:1;">Send Gmail</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    const stopCam = () => {
      if (timer) { clearInterval(timer); timer = null; }
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    };
    const cleanup = () => { stopCam(); if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl); modal.remove(); };

    const videoEl = modal.querySelector('#rs-video');
    const previewEl = modal.querySelector('#rs-preview');
    const frameEl = modal.querySelector('#rs-frame');
    const emptyEl = modal.querySelector('#rs-empty');
    const msgEl = modal.querySelector('#rs-live-msg');
    const scoreEl = modal.querySelector('#rs-score');
    const barEl = modal.querySelector('#rs-bar');
    const capBtn = modal.querySelector('#rs-capture');
    const retryBtn = modal.querySelector('#rs-retry');
    const resEl = modal.querySelector('#rs-result');
    const actsEl = modal.querySelector('#rs-actions');
    const dlBtn = modal.querySelector('#rs-download');
    const presetEl = modal.querySelector('#rs-preset');
    const autoEl = modal.querySelector('#rs-auto');
    const voiceEl = modal.querySelector('#rs-voice');

    const handleOutput = async (source, origKB = null) => {
      const presetKey = presetEl.value;
      const out = await compressToTargetKB(source, PRESETS[presetKey]);
      if (!out) { resEl.innerHTML = '<span style="color:#dc2626;">Image read nahi hui — dobara try karein.</span>'; return; }
      stopCam();
      lastOut = { ...out, filename: `sevasetu-${presetKey}-${Math.round(out.sizeKB)}kb.jpg`, presetKey };
      videoEl.style.display = 'none'; frameEl.style.display = 'none'; emptyEl.style.display = 'none';
      capBtn.style.display = 'none'; retryBtn.style.display = 'inline-flex';
      if (lastBlobUrl) URL.revokeObjectURL(lastBlobUrl);
      lastBlobUrl = URL.createObjectURL(out.blob);
      previewEl.src = lastBlobUrl; previewEl.style.display = 'block';
      dlBtn.href = lastBlobUrl; dlBtn.download = lastOut.filename;
      actsEl.style.display = 'flex';
      msgEl.textContent = 'Ready to send ✓'; msgEl.style.color = '#059669';
      barEl.style.width = '100%'; barEl.style.background = '#10b981'; scoreEl.textContent = '100%';
      resEl.innerHTML = `<b style="color:#059669;">✓ Resized:</b> ${origKB ? `${origKB} KB → ` : ''}<b>${out.sizeKB} KB</b> (${out.width}×${out.height}px JPG)`;
    };

    const startCamera = async () => {
      stableTicks = 0; previewEl.style.display = 'none'; actsEl.style.display = 'none';
      frameEl.style.display = 'block'; retryBtn.style.display = 'none';
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        emptyEl.style.display = 'block';
        emptyEl.textContent = 'Direct camera blocked — "Gallery / File" dabao.';
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        videoEl.srcObject = stream; await videoEl.play();
        videoEl.style.display = 'block'; emptyEl.style.display = 'none'; capBtn.style.display = 'inline-flex';
        timer = setInterval(() => {
          const r = analyzeFrame(videoEl);
          msgEl.textContent = r.msg; msgEl.style.color = r.color;
          scoreEl.textContent = r.score + '%';
          barEl.style.width = r.score + '%'; barEl.style.background = r.color;
          frameEl.style.borderColor = r.ready ? '#10b981' : 'rgba(255,255,255,.8)';
          speakLive(r.msg, voiceEl.checked);
          if (r.ready && autoEl.checked) {
            stableTicks++;
            if (stableTicks >= 3) handleOutput(videoEl);
          } else { stableTicks = 0; }
        }, 450);
      } catch (_) {
        emptyEl.style.display = 'block';
        emptyEl.textContent = 'Camera permission allow karein ya "Gallery / File" dabao.';
      }
    };

    const shareOrFallback = async (mode) => {
      if (!lastOut) return;
      const formTitle = document.querySelector('h1')?.textContent?.trim() || 'CSC Form';
      const note = `SevaSetu Document (${lastOut.presetKey.toUpperCase()} · ${lastOut.sizeKB} KB) for: ${formTitle}`;
      const file = new File([lastOut.blob], lastOut.filename, { type: 'image/jpeg' });
      // Mobile native share attaches the actual resized JPG directly!
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ title: formTitle, text: note, files: [file] }); return; }
        catch (_) {}
      }
      // Desktop fallback: trigger download + open WhatsApp or Gmail compose
      dlBtn.click();
      const site = window.SEVASETU_SITE || {};
      if (mode === 'wa') {
        const num = (site.whatsappNumber || '').replace(/\D/g, '');
        if (!num) { resEl.innerHTML = '<span style="color:#d97706;">File downloaded! Operator ka WhatsApp number <code>site-config.js</code> me daalein.</span>'; return; }
        window.open(`https://wa.me/${num}?text=${encodeURIComponent(note + ' (Image downloaded — attach karein)')}`, '_blank', 'noopener');
      } else {
        const mail = site.businessEmail || '';
        window.open(`mailto:${encodeURIComponent(mail)}?subject=${encodeURIComponent('SevaSetu Doc: ' + formTitle)}&body=${encodeURIComponent(note + '\n\n(Downloaded JPG image attach karein)')}`, '_blank');
      }
    };

    modal.querySelector('#rs-close').addEventListener('click', cleanup);
    capBtn.addEventListener('click', () => handleOutput(videoEl));
    retryBtn.addEventListener('click', startCamera);
    modal.querySelector('#rs-wa').addEventListener('click', () => shareOrFallback('wa'));
    modal.querySelector('#rs-mail').addEventListener('click', () => shareOrFallback('mail'));
    modal.querySelector('#rs-file').addEventListener('change', (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      const img = new Image(); const url = URL.createObjectURL(f);
      img.onload = async () => { await handleOutput(img, (f.size / 1024).toFixed(1)); URL.revokeObjectURL(url); };
      img.src = url;
    });

    // Open camera immediately (no scripted step wall first!)
    startCamera();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const builtinCam = document.getElementById('start-cam');
    if (builtinCam) {
      builtinCam.addEventListener('click', (e) => {
        e.preventDefault(); e.stopImmediatePropagation();
        openRealScanner();
      }, true);
    }
    let bar = document.querySelector('.fb-fab-bar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'fb-fab-bar'; document.body.appendChild(bar); }
    const fab = document.createElement('button');
    fab.type = 'button'; fab.textContent = '📷 Live Scanner';
    fab.style.cssText = 'background:linear-gradient(135deg,#0d9488,#10b981);color:#fff;';
    fab.addEventListener('click', openRealScanner);
    bar.prepend(fab);
  });
})();
