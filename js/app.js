(() => {
  const list = window.DOJUTSU_LIST || [];
  const canvas = document.getElementById('eyeCanvas');
  const ctx = canvas.getContext('2d');

  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  const ui = {
    topIndex: document.getElementById('topIndex'),
    metaText: document.getElementById('metaText'),
    title: document.getElementById('eyeTitle'),
    subtitle: document.getElementById('eyeSubtitle'),
    tag: document.getElementById('eyeTag'),
    progress: document.getElementById('progressFill'),
    prev: document.getElementById('prevBtn'),
    play: document.getElementById('playBtn'),
    next: document.getElementById('nextBtn'),
    audio: document.getElementById('audioBtn')
  };

  const ENGLISH_TAGS = {
    '1tomoe': 'SHARINGAN',
    '2tomoe': 'SHARINGAN',
    '3tomoe': 'SHARINGAN',
    itachi: 'MANGEKYO',
    obito: 'KAMUI',
    sasuke: 'ETERNAL',
    madara: 'ETERNAL',
    byakugan: 'BYAKUGAN',
    tenseigan: 'TENSEIGAN',
    toad: 'SAGE MODE',
    kurama: 'BIJUU MODE',
    sixpaths: 'SIX PATHS',
    rinnegan: 'RINNEGAN',
    rinnesh: 'RINNE-SHARI'
  };

  const HAPTICS = {
    tap: 8,
    auto: [6, 14, 10],
    switchManual: [10, 16, 22, 12, 18],
    awakening: [14, 20, 14, 28, 16]
  };

  let idx = 0;
  let playing = true;
  let audioOn = false;
  let elapsed = 0;
  const DURATION = 3800;

  let blink = 0.04;
  let closing = false;
  let nextIdx = null;
  let rot = 0;
  let spinBoost = 0;
  let fxEnergy = 0;
  let wipeProgress = 0;
  let lastTime = performance.now();
  let W = 0, H = 0, dpr = 1;

  // Live eye-movement state
  let gazeX = 0, gazeY = 0;
  let targetGazeX = 0, targetGazeY = 0;
  let pointerX = 0, pointerY = 0;
  let pointerActive = 0;
  let nextSaccade = 0;

  function vibrate(pattern) {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch {}
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    off.width = Math.max(360, Math.floor(W));
    off.height = Math.max(360, Math.floor(H));
  }
  window.addEventListener('resize', resize);
  resize();

  function applyMeta(d) {
    document.documentElement.style.setProperty('--accent', d.accent);
    ui.topIndex.textContent = `${d.num} / ${list.length}`;
    ui.metaText.textContent = `${d.num} / ${list.length} · ${d.clan}`;
    ui.title.textContent = d.title;
    ui.subtitle.textContent = d.subtitle;
    if (ui.tag) {
      const hasJapanese = /[\u3040-\u30ff\u4e00-\u9faf]/.test(d.tag || '');
      ui.tag.textContent = (!d.tag || hasJapanese)
        ? (ENGLISH_TAGS[d.id] || ENGLISH_TAGS[d.type] || 'DOJUTSU')
        : d.tag;
    }
  }

  function playAudio(d) {
  if (!window.AudioEngine) return;
  try {
    if (typeof window.AudioEngine.playActivate === 'function') {
      window.AudioEngine.playActivate(d);
    } else if (audioOn) {
      new window.AudioEngine().playActivate?.(d);
    }
  } catch {}
}


  function switchEye(target, isAuto = false) {
    nextIdx = (target + list.length) % list.length;
    closing = true;
    fxEnergy = Math.max(fxEnergy, isAuto ? 0.55 : 0.85);
    vibrate(isAuto ? HAPTICS.auto : HAPTICS.switchManual);
  }

  ui.prev.onclick = () => { vibrate(HAPTICS.tap); switchEye(idx - 1, false); };
  ui.next.onclick = () => { vibrate(HAPTICS.tap); switchEye(idx + 1, false); };
  ui.play.onclick = () => {
    playing = !playing;
    ui.play.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
    vibrate(HAPTICS.tap);
  };
  function syncAudioButton() {
  if (!ui.audio) return;
  const enabled = Boolean(window.AudioEngine && window.AudioEngine.isEnabled?.());
  ui.audio.innerHTML = enabled ? '&#128266;' : '&#128263;';
  ui.audio.classList.toggle('is-live', enabled);
  ui.audio.classList.toggle('is-muted', !enabled);
  ui.audio.setAttribute('aria-label', enabled ? 'Mute Audio' : 'Unmute Audio');
}

ui.audio.onclick = async () => {
  vibrate(HAPTICS.tap);
  if (window.AudioEngine?.toggleMute) {
    await window.AudioEngine.toggleMute();
  } else {
    audioOn = !audioOn;
  }
  syncAudioButton();
  if (window.AudioEngine?.isEnabled?.()) {
    playAudio(list[idx]);
  }
};

syncAudioButton();


  let touchX = 0;
  canvas.addEventListener('touchstart', e => {
    touchX = e.touches[0].clientX;
    pointerX = ((e.touches[0].clientX / W) - 0.5) * 2;
    pointerY = ((e.touches[0].clientY / H) - 0.5) * 2;
    pointerActive = 1;
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    pointerX = ((e.touches[0].clientX / W) - 0.5) * 2;
    pointerY = ((e.touches[0].clientY / H) - 0.5) * 2;
    pointerActive = 1;
  }, { passive: true });
  canvas.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) switchEye(idx + (dx < 0 ? 1 : -1), false);
  });
  canvas.addEventListener('mousemove', e => {
    pointerX = ((e.clientX / W) - 0.5) * 2;
    pointerY = ((e.clientY / H) - 0.5) * 2;
    pointerActive = 1;
  });

  function drawTomoe(g, r, size, angle) {
    g.save();
    g.rotate(angle);
    g.translate(r, 0);
    g.fillStyle = '#050505';
    g.beginPath();
    g.arc(0, 0, size, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(0, -size * 0.9);
    g.quadraticCurveTo(size * 1.4, -size * 0.8, size * 0.9, size * 1.5);
    g.quadraticCurveTo(size * 0.2, size * 0.25, -size * 0.1, 0);
    g.fill();
    g.restore();
  }

  function traceAlmond(g, cx, cy, ew, eh) {
    g.beginPath();
    g.moveTo(cx - ew / 2, cy);
    g.quadraticCurveTo(cx, cy - eh * 1.18, cx + ew / 2, cy);
    g.quadraticCurveTo(cx, cy + eh * 1.18, cx - ew / 2, cy);
    g.closePath();
  }

  function drawSource(d, t) {
    const cx = off.width / 2;
    const cy = off.height * 0.48;
    const ew = Math.min(off.width * 0.92, 660);
    const eh = ew * 0.41 * Math.max(0.02, blink);

    octx.clearRect(0, 0, off.width, off.height);
    if (eh < 3) return;

    if (d.veins) {
      octx.save();
      octx.strokeStyle = 'rgba(215, 225, 245, 0.85)';
      octx.lineWidth = 3.2;
      const branches = [
        [-0.48, -0.25, -0.78, -0.68], [-0.32, -0.55, -0.58, -1.15],
        [-0.12, -0.72, -0.22, -1.35], [0.18, -0.72, 0.34, -1.25],
        [0.42, -0.45, 0.76, -0.88], [0.52, -0.05, 0.88, -0.18],
        [-0.46, 0.35, -0.75, 0.92], [-0.24, 0.65, -0.42, 1.38],
        [0.05, 0.75, 0.14, 1.48], [0.36, 0.55, 0.68, 1.18]
      ];
      for (let i = 0; i < branches.length; i++) {
        const [x0, y0, x1, y1] = branches[i];
        const sx = cx + x0 * ew, sy = cy + y0 * eh;
        const ex = cx + x1 * ew, ey = cy + y1 * eh;
        const mx = (sx + ex) * 0.5 + Math.sin(t * 2.2 + i) * 14;
        const my = (sy + ey) * 0.5 + Math.cos(t * 1.9 + i) * 14;
        octx.beginPath();
        octx.moveTo(sx, sy);
        octx.quadraticCurveTo(mx, my, ex, ey);
        octx.stroke();
      }
      octx.restore();
    }

    octx.save();
    traceAlmond(octx, cx, cy, ew, eh);
    octx.clip();

    // Sclera
    const sg = octx.createRadialGradient(cx, cy, ew * 0.05, cx, cy, ew * 0.52);
    if (d.type === 'byakugan') {
      sg.addColorStop(0, '#eef2fa');
      sg.addColorStop(0.65, '#c6cedd');
      sg.addColorStop(1, '#586070');
    } else if (d.type === 'tenseigan') {
      sg.addColorStop(0, '#e8f7ff');
      sg.addColorStop(0.65, '#9ecdf0');
      sg.addColorStop(1, '#26496b');
    } else if (d.type === 'rinnesh') {
      sg.addColorStop(0, '#d9262e');
      sg.addColorStop(0.6, '#7d1319');
      sg.addColorStop(1, '#260609');
    } else if (d.type === 'rinnegan') {
      sg.addColorStop(0, '#c8b6f2');
      sg.addColorStop(0.65, '#866bc4');
      sg.addColorStop(1, '#312252');
    } else if (d.type === 'toad') {
      sg.addColorStop(0, '#f4f1ea');
      sg.addColorStop(0.72, '#d8c5a8');
      sg.addColorStop(1, '#8c5327');
    } else {
      sg.addColorStop(0, '#f3f4f6');
      sg.addColorStop(0.7, '#c7cbd4');
      sg.addColorStop(1, '#4b4f58');
    }
    octx.fillStyle = sg;
    octx.fillRect(cx - ew / 2, cy - eh * 1.3, ew, eh * 2.6);

    if (d.type === 'toad') {
      const lidShade = octx.createLinearGradient(0, cy - eh * 1.15, 0, cy + eh * 1.15);
      lidShade.addColorStop(0, 'rgba(217, 91, 30, 0.55)');
      lidShade.addColorStop(0.28, 'rgba(217, 91, 30, 0)');
      lidShade.addColorStop(0.72, 'rgba(217, 91, 30, 0)');
      lidShade.addColorStop(1, 'rgba(217, 91, 30, 0.45)');
      octx.fillStyle = lidShade;
      octx.fillRect(cx - ew / 2, cy - eh * 1.2, ew, eh * 2.4);
    }

    // Dynamic eye movement offset (clamped inside sclera)
    const ix = cx + ((d.gaze || 0) * 0.4 + gazeX) * ew * 0.14;
    const iy = cy + gazeY * eh * 0.14;
    const ir = ew * 0.21;

    if (d.type === 'rinnegan') {
      octx.save();
      octx.translate(ix, iy);
      const rg = octx.createRadialGradient(0, 0, ir * 0.05, 0, 0, ir * 1.55);
      rg.addColorStop(0, '#9b82d6');
      rg.addColorStop(0.65, '#7c61bd');
      rg.addColorStop(1, '#49357a');
      octx.fillStyle = rg;
      octx.beginPath();
      octx.arc(0, 0, ir * 1.55, 0, Math.PI * 2);
      octx.fill();

      octx.strokeStyle = '#07060b';
      octx.lineWidth = 4.2;
      for (const frac of [0.35, 0.68, 1.02, 1.35]) {
        octx.beginPath();
        octx.arc(0, 0, ir * frac, 0, Math.PI * 2);
        octx.stroke();
      }
      octx.fillStyle = '#07060b';
      octx.beginPath();
      octx.arc(0, 0, ir * 0.16, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    } else if (d.type === 'rinnesh') {
      octx.save();
      octx.translate(ix, iy);
      for (let r = 0.22; r <= 1.35; r += 0.24) {
        octx.strokeStyle = '#050505';
        octx.lineWidth = 4.5;
        octx.beginPath();
        octx.arc(0, 0, ir * r * 1.35, 0, Math.PI * 2);
        octx.stroke();
      }
      for (const ring of [0.46, 0.94]) {
        for (let i = 0; i < 3; i++) {
          drawTomoe(octx, ir * ring * 1.35, ir * 0.095, rot * 0.4 + (i * Math.PI * 2) / 3);
        }
      }
      octx.fillStyle = '#050505';
      octx.beginPath();
      octx.arc(0, 0, ir * 0.14, 0, Math.PI * 2);
      octx.fill();
      octx.restore();
    } else if (d.type === 'byakugan') {
      const ig = octx.createRadialGradient(ix, iy, ir * 0.08, ix, iy, ir);
      ig.addColorStop(0, '#f8faff');
      ig.addColorStop(0.7, '#b5bfd2');
      ig.addColorStop(1, '#454d5c');
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, iy, ir, 0, Math.PI * 2);
      octx.fill();
    } else if (d.type === 'tenseigan') {
      const ig = octx.createRadialGradient(ix, iy, ir * 0.08, ix, iy, ir);
      ig.addColorStop(0, '#eefaff');
      ig.addColorStop(0.5, '#3aa8ff');
      ig.addColorStop(1, '#0e4c8a');
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, iy, ir, 0, Math.PI * 2);
      octx.fill();
      octx.save();
      octx.translate(ix, iy);
      octx.strokeStyle = '#ffffff';
      octx.lineWidth = 3.2;
      for (let i = 0; i < 6; i++) {
        octx.save();
        octx.rotate(rot * 0.4 + (i * Math.PI) / 3);
        octx.beginPath();
        octx.ellipse(0, -ir * 0.42, ir * 0.24, ir * 0.42, 0, 0, Math.PI * 2);
        octx.stroke();
        octx.restore();
      }
      octx.restore();
    } else if (d.type === 'toad') {
      const ig = octx.createRadialGradient(ix, iy, ir * 0.1, ix, iy, ir);
      ig.addColorStop(0, '#f5c438');
      ig.addColorStop(0.75, '#d69918');
      ig.addColorStop(1, '#6e4706');
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, iy, ir, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#050505';
      octx.fillRect(ix - ir * 0.56, iy - ir * 0.14, ir * 1.12, ir * 0.28);
    } else if (d.type === 'kurama') {
      const ig = octx.createRadialGradient(ix, iy, ir * 0.1, ix, iy, ir);
      ig.addColorStop(0, '#ffbe55');
      ig.addColorStop(0.7, '#e85d0c');
      ig.addColorStop(1, '#6e1c04');
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, iy, ir, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#050505';
      octx.beginPath();
      octx.ellipse(ix, iy, ir * 0.16, ir * 0.88, 0, 0, Math.PI * 2);
      octx.fill();
    } else if (d.type === 'sixpaths') {
      const ig = octx.createRadialGradient(ix, iy, ir * 0.1, ix, iy, ir);
      ig.addColorStop(0, '#ffe885');
      ig.addColorStop(0.7, '#f5c231');
      ig.addColorStop(1, '#854208');
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, iy, ir, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#050505';
      octx.fillRect(ix - ir * 0.6, iy - ir * 0.15, ir * 1.2, ir * 0.3);
      octx.fillRect(ix - ir * 0.15, iy - ir * 0.72, ir * 0.3, ir * 1.44);
    } else {
      const ig = octx.createRadialGradient(ix, iy, ir * 0.08, ix, iy, ir);
      ig.addColorStop(0, '#ff353c');
      ig.addColorStop(0.68, '#c8161d');
      ig.addColorStop(1, '#58070b');
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, iy, ir, 0, Math.PI * 2);
      octx.fill();

      octx.strokeStyle = '#060606';
      octx.lineWidth = 4.5;
      octx.stroke();

      octx.save();
      octx.translate(ix, iy);

      if (d.type === 'tomoe') {
        octx.fillStyle = '#050505';
        octx.beginPath();
        octx.arc(0, 0, ir * 0.18, 0, Math.PI * 2);
        octx.fill();
        octx.strokeStyle = 'rgba(0,0,0,0.65)';
        octx.lineWidth = 2.5;
        octx.beginPath();
        octx.arc(0, 0, ir * 0.56, 0, Math.PI * 2);
        octx.stroke();
        for (let i = 0; i < d.count; i++) {
          drawTomoe(octx, ir * 0.56, ir * 0.13, rot + (i * Math.PI * 2) / d.count);
        }
      } else if (d.type === 'itachi') {
        octx.rotate(rot * 0.9);
        octx.fillStyle = '#050505';
        for (let i = 0; i < 3; i++) {
          octx.save();
          octx.rotate((i * Math.PI * 2) / 3);
          octx.beginPath();
          octx.moveTo(0, 0);
          octx.quadraticCurveTo(ir * 0.65, -ir * 0.15, ir * 0.9, -ir * 0.55);
          octx.quadraticCurveTo(ir * 0.35, -ir * 0.9, -ir * 0.12, -ir * 0.18);
          octx.closePath();
          octx.fill();
          octx.restore();
        }
        octx.fillStyle = '#ff353c';
        octx.beginPath();
        octx.arc(0, 0, ir * 0.13, 0, Math.PI * 2);
        octx.fill();
      } else if (d.type === 'obito') {
        octx.rotate(-rot * 0.9);
        octx.fillStyle = '#050505';
        for (let i = 0; i < 3; i++) {
          octx.save();
          octx.rotate((i * Math.PI * 2) / 3);
          octx.beginPath();
          octx.moveTo(0, 0);
          octx.quadraticCurveTo(ir * 0.45, -ir * 0.7, ir * 0.95, -ir * 0.4);
          octx.quadraticCurveTo(ir * 0.35, -ir * 0.25, ir * 0.1, 0);
          octx.fill();
          octx.restore();
        }
        octx.beginPath();
        octx.arc(0, 0, ir * 0.28, 0, Math.PI * 2);
        octx.fill();
      } else if (d.type === 'sasuke') {
        octx.rotate(rot * 0.6);
        octx.fillStyle = '#050505';
        octx.beginPath();
        octx.arc(0, 0, ir * 0.9, 0, Math.PI * 2);
        octx.fill();
        octx.fillStyle = '#e1262c';
        for (let i = 0; i < 3; i++) {
          octx.save();
          octx.rotate((i * Math.PI * 2) / 3);
          octx.beginPath();
          octx.ellipse(0, 0, ir * 0.25, ir * 0.84, 0, 0, Math.PI * 2);
          octx.fill();
          octx.restore();
        }
        octx.fillStyle = '#050505';
        for (let i = 0; i < 3; i++) {
          octx.save();
          octx.rotate((i * Math.PI * 2) / 3);
          octx.beginPath();
          octx.ellipse(0, 0, ir * 0.15, ir * 0.62, 0, 0, Math.PI * 2);
          octx.fill();
          octx.restore();
        }
      } else if (d.type === 'madara') {
        octx.rotate(rot * 0.75);
        octx.strokeStyle = '#050505';
        octx.lineWidth = ir * 0.18;
        octx.beginPath();
        octx.arc(0, 0, ir * 0.52, 0, Math.PI * 2);
        octx.stroke();
        for (let i = 0; i < 3; i++) {
          octx.save();
          octx.rotate((i * Math.PI * 2) / 3);
          octx.fillStyle = '#050505';
          octx.fillRect(-ir * 0.08, -ir * 0.92, ir * 0.16, ir * 0.9);
          octx.restore();
        }
      }
      octx.restore();
    }

    octx.strokeStyle = '#050505';
    octx.lineWidth = 9;
    traceAlmond(octx, cx, cy, ew, eh);
    octx.stroke();

    octx.restore();
  }

  function renderDotMatrix(d, t) {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, W, H);

    const stepX = Math.max(4, Math.floor(W / 116));
    const stepY = Math.max(5, Math.floor(stepX * 1.25));
    const img = octx.getImageData(0, 0, off.width, off.height).data;
    const ow = off.width;
    const split = fxEnergy * 6;

    for (let y = 0; y < off.height; y += stepY) {
      const tear =
        fxEnergy > 0.08 && Math.abs(Math.sin(y * 0.11 + t * 28)) > 0.82
          ? Math.sin(y * 0.45 + t * 52) * fxEnergy * 22
          : 0;

      for (let x = 0; x < off.width; x += stepX) {
        const i = (y * ow + x) * 4;
        const a = img[i + 3];
        if (a < 20) continue;
        const r = img[i], g = img[i + 1], b = img[i + 2];
        const lum = ((r * 0.299 + g * 0.587 + b * 0.114) / 255) * (a / 255);
        if (lum < 0.05) continue;

        const px = x + tear;
        const bw = stepX * (0.55 + lum * 0.35);
        const bh = Math.max(2, stepY * 0.52);

        if (fxEnergy > 0.16 && lum > 0.35) {
          ctx.fillStyle = `rgba(255, 45, 55, ${0.32 * fxEnergy})`;
          ctx.fillRect(px - split, y, bw, bh);
          ctx.fillStyle = `rgba(60, 200, 255, ${0.26 * fxEnergy})`;
          ctx.fillRect(px + split, y, bw, bh);
        }

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px, y, bw, bh);
      }
    }

    if (wipeProgress > 0 && wipeProgress < 1) {
      const sweepY = H * wipeProgress;
      ctx.fillStyle = `${d.accent}38`;
      ctx.fillRect(0, sweepY - 3, W, 6);
    }
  }

  function loop(now) {
    const dt = Math.min(64, now - lastTime);
    lastTime = now;
    const t = now * 0.001;

    rot += dt * (0.00075 + spinBoost);
    spinBoost *= Math.pow(0.88, dt / 16.6);
    fxEnergy *= Math.pow(0.87, dt / 16.6);
    pointerActive *= Math.pow(0.96, dt / 16.6);

    // Autonomous saccade eye movement + micro-drift
    if (now > nextSaccade) {
      targetGazeX = (Math.random() - 0.5) * 1.1;
      targetGazeY = (Math.random() - 0.5) * 0.55;
      nextSaccade = now + 900 + Math.random() * 1400;
    }
    const desiredX = targetGazeX * (1 - pointerActive * 0.7) + pointerX * pointerActive * 0.7;
    const desiredY = targetGazeY * (1 - pointerActive * 0.7) + pointerY * pointerActive * 0.5;
    gazeX += (desiredX - gazeX) * Math.min(1, dt * 0.008);
    gazeY += (desiredY - gazeY) * Math.min(1, dt * 0.008);

    if (closing && nextIdx !== null) {
      blink += (0.02 - blink) * 0.45;
      if (blink <= 0.06) {
        idx = nextIdx;
        nextIdx = null;
        closing = false;
        elapsed = 0;
        wipeProgress = 0.02;
        spinBoost = 0.018;
        fxEnergy = 1;
        applyMeta(list[idx]);
        playAudio(list[idx]);
        if (['itachi', 'obito', 'sasuke', 'madara', 'rinnegan', 'rinnesh', 'toad'].includes(list[idx].type)) {
          vibrate(HAPTICS.awakening);
        }
      }
    } else {
      blink += (1 - blink) * 0.16;
      if (wipeProgress > 0 && wipeProgress < 1) {
        wipeProgress = Math.min(1, wipeProgress + dt * 0.0032);
      }
      if (playing) {
        elapsed += dt;
        if (elapsed >= DURATION) switchEye(idx + 1, true);
      }
    }

    ui.progress.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;

    const d = list[idx] || list[0];
    drawSource(d, t);
    renderDotMatrix(d, t);

    requestAnimationFrame(loop);
  }

  if (list.length) {
    applyMeta(list[0]);
    wipeProgress = 0.02;
    fxEnergy = 0.7;
  }
  requestAnimationFrame(loop);
})();
