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

  // Dense ASCII/glyph ramp inspired by the reference frames
  const GLYPHS = " .`'-:/\\|=+*oxXO#%@";
  const VEIN_GLYPHS = " .:/\\|+*xX0";

  let idx = 0;
  let playing = true;
  let audioOn = false;
  let hapticsOn = true;
  let elapsed = 0;
  const DURATION = 3900;

  let blink = 0.05;
  let closingForSwitch = false;
  let pendingIdx = null;
  let rot = 0;
  let transitionFx = 0; // 1.0 -> 0.0 on eye change
  let lastTime = performance.now();
  let W = 0, H = 0, dpr = 1;

  function vibrate(pattern) {
    if (!hapticsOn || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch {}
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    off.width = Math.max(320, Math.floor(W));
    off.height = Math.max(320, Math.floor(H));
  }
  window.addEventListener('resize', resize);
  resize();

  function applyMetadata(d) {
    document.documentElement.style.setProperty('--accent', d.accent);
    ui.topIndex.textContent = `${d.num} / ${list.length}`;
    ui.metaText.textContent = `${d.num} / ${list.length} · ${d.clan}`;
    ui.title.textContent = d.title;
    ui.subtitle.textContent = d.subtitle;
    if (ui.tag) ui.tag.textContent = d.tag || 'DOJUTSU';
  }

  function triggerAudio(d) {
    if (!audioOn || !window.AudioEngine) return;
    try {
      if (typeof window.AudioEngine.playActivate === 'function') {
        window.AudioEngine.playActivate(d);
      } else {
        const eng = new window.AudioEngine();
        eng.playActivate?.(d);
      }
    } catch {}
  }

  function requestEye(newIdx, immediate = false) {
    const target = (newIdx + list.length) % list.length;
    if (immediate) {
      idx = target;
      elapsed = 0;
      blink = 0.08;
      transitionFx = 1;
      applyMetadata(list[idx]);
      return;
    }
    pendingIdx = target;
    closingForSwitch = true;
    transitionFx = Math.max(transitionFx, 0.75);
    vibrate([14, 22, 20]);
  }

  ui.prev.onclick = () => { vibrate(10); requestEye(idx - 1); };
  ui.next.onclick = () => { vibrate(10); requestEye(idx + 1); };
  ui.play.onclick = () => {
    playing = !playing;
    ui.play.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
    vibrate(12);
  };
  ui.audio.onclick = () => {
    audioOn = !audioOn;
    ui.audio.innerHTML = audioOn ? '&#128266;' : '&#128264;';
    vibrate(audioOn ? [12, 20, 12] : 10);
    if (audioOn) triggerAudio(list[idx]);
  };

  let touchX = 0;
  canvas.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  canvas.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) {
      requestEye(idx + (dx < 0 ? 1 : -1));
    }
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
    g.moveTo(0, -size * 0.95);
    g.quadraticCurveTo(size * 1.45, -size * 0.8, size * 0.95, size * 1.55);
    g.quadraticCurveTo(size * 0.25, size * 0.25, -size * 0.1, 0);
    g.fill();
    g.restore();
  }

  function drawEyeSource(d, t) {
    const cx = off.width / 2;
    const cy = off.height * 0.47;
    const ew = Math.min(off.width * 0.9, 600);
    const eh = ew * 0.42 * Math.max(0.02, blink);

    octx.clearRect(0, 0, off.width, off.height);
    if (eh < 3) return;

    // Sage / aura shadow
    if (d.shadow) {
      const sh = octx.createRadialGradient(cx, cy, eh * 0.3, cx, cy, ew * 0.65);
      sh.addColorStop(0, d.shadow);
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = sh;
      octx.beginPath();
      octx.ellipse(cx, cy, ew * 0.65, eh * 1.55, 0, 0, Math.PI * 2);
      octx.fill();
    }

    // Byakugan crackling veins
    if (d.veins) {
      octx.save();
      octx.strokeStyle = 'rgba(220, 232, 255, 0.92)';
      octx.lineWidth = 4;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        if (Math.abs(Math.sin(ang)) < 0.16) continue;
        const sx = cx + Math.cos(ang) * (ew * 0.44);
        const sy = cy + Math.sin(ang) * (eh * 0.72);
        const mx = sx + Math.cos(ang + 0.24 * Math.sin(t * 2.8 + i)) * (ew * 0.18);
        const my = sy + Math.sin(ang) * (ew * 0.18);
        const ex = sx + Math.cos(ang - 0.12 * Math.cos(t * 2.1 + i)) * (ew * 0.34);
        const ey = sy + Math.sin(ang) * (ew * 0.34);
        octx.beginPath();
        octx.moveTo(sx, sy);
        octx.quadraticCurveTo(mx, my, ex, ey);
        octx.stroke();
      }
      octx.restore();
    }

    // Itachi blood tear trail
    if (d.bleed) {
      const drip = (Math.sin(t * 0.85) * 0.5 + 0.5) * ew * 0.34 + ew * 0.14;
      const bg = octx.createLinearGradient(0, cy + eh * 0.65, 0, cy + eh * 0.65 + drip);
      bg.addColorStop(0, '#e01b24');
      bg.addColorStop(0.75, '#9e0d14');
      bg.addColorStop(1, 'rgba(140, 10, 15, 0)');
      octx.fillStyle = bg;
      octx.fillRect(cx - ew * 0.03, cy + eh * 0.62, 8, drip);
      octx.beginPath();
      octx.arc(cx + 1, cy + eh * 0.62 + drip, 7, 0, Math.PI * 2);
      octx.fill();
    }

    // Almond eye clip
    octx.save();
    octx.beginPath();
    octx.moveTo(cx - ew / 2, cy);
    octx.quadraticCurveTo(cx, cy - eh * 1.15, cx + ew / 2, cy);
    octx.quadraticCurveTo(cx, cy + eh * 1.15, cx - ew / 2, cy);
    octx.closePath();
    octx.clip();

    const sg = octx.createRadialGradient(cx, cy, ew * 0.04, cx, cy, ew * 0.55);
    if (d.type === 'rinnesh' || d.type === 'rinnegan') {
      sg.addColorStop(0, d.accent);
      sg.addColorStop(0.55, d.type === 'rinnegan' ? '#6a52a8' : '#7c1419');
      sg.addColorStop(1, '#12070d');
    } else if (d.type === 'byakugan') {
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.7, '#d8e0f0');
      sg.addColorStop(1, '#68728c');
    } else if (d.type === 'tenseigan') {
      sg.addColorStop(0, '#eefaff');
      sg.addColorStop(0.6, '#58b0f6');
      sg.addColorStop(1, '#14324e');
    } else {
      sg.addColorStop(0, '#f8f8fa');
      sg.addColorStop(0.68, '#d4d6dc');
      sg.addColorStop(1, '#585c66');
    }
    octx.fillStyle = sg;
    octx.fillRect(cx - ew / 2, cy - eh * 1.2, ew, eh * 2.4);

    const ix = cx + (d.gaze || 0) * ew * 0.25;
    const ir = ew * 0.22;

    if (d.type !== 'byakugan' && d.type !== 'rinnegan' && d.type !== 'rinnesh') {
      const ig = octx.createRadialGradient(ix, cy, ir * 0.08, ix, cy, ir);
      if (d.type === 'tenseigan') {
        ig.addColorStop(0, '#eefaff');
        ig.addColorStop(0.45, '#3aa8ff');
        ig.addColorStop(1, '#0b3d70');
      } else if (d.type === 'toad' || d.type === 'sixpaths') {
        ig.addColorStop(0, '#ffe885');
        ig.addColorStop(0.65, '#f29f18');
        ig.addColorStop(1, '#783805');
      } else if (d.type === 'kurama') {
        ig.addColorStop(0, '#ffbe55');
        ig.addColorStop(0.65, '#e85d0c');
        ig.addColorStop(1, '#631702');
      } else {
        ig.addColorStop(0, '#ff3a40');
        ig.addColorStop(0.65, '#c6161d');
        ig.addColorStop(1, '#4f0609');
      }
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, cy, ir, 0, Math.PI * 2);
      octx.fill();

      // Iris fibers
      octx.save();
      octx.translate(ix, cy);
      octx.strokeStyle = 'rgba(0,0,0,0.28)';
      octx.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        octx.beginPath();
        octx.moveTo(Math.cos(a) * ir * 0.24, Math.sin(a) * ir * 0.24);
        octx.lineTo(Math.cos(a) * ir * 0.98, Math.sin(a) * ir * 0.98);
        octx.stroke();
      }
      octx.restore();

      octx.strokeStyle = '#060606';
      octx.lineWidth = 4.5;
      octx.stroke();
    }

    octx.save();
    octx.translate(ix, cy);
    if (d.type === 'tomoe') {
      octx.fillStyle = '#050505';
      octx.beginPath();
      octx.arc(0, 0, ir * 0.19, 0, Math.PI * 2);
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
      octx.rotate(rot * 1.15);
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
      octx.fillStyle = '#ff3a40';
      octx.beginPath();
      octx.arc(0, 0, ir * 0.14, 0, Math.PI * 2);
      octx.fill();
    } else if (d.type === 'obito') {
      octx.rotate(-rot * 1.2);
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
      octx.rotate(rot * 0.7);
      octx.fillStyle = '#050505';
      octx.beginPath();
      octx.arc(0, 0, ir * 0.9, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#e1262c';
      for (let i = 0; i < 3; i++) {
        octx.save();
        octx.rotate((i * Math.PI * 2) / 3);
        octx.beginPath();
        octx.ellipse(0, 0, ir * 0.26, ir * 0.84, 0, 0, Math.PI * 2);
        octx.fill();
        octx.restore();
      }
      octx.fillStyle = '#050505';
      for (let i = 0; i < 3; i++) {
        octx.save();
        octx.rotate((i * Math.PI * 2) / 3);
        octx.beginPath();
        octx.ellipse(0, 0, ir * 0.16, ir * 0.62, 0, 0, Math.PI * 2);
        octx.fill();
        octx.restore();
      }
    } else if (d.type === 'madara') {
      octx.rotate(rot * 0.8);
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
    } else if (d.type === 'rinnegan' || d.type === 'rinnesh') {
      for (let r = 0.2; r <= 1.25; r += 0.22) {
        octx.strokeStyle = '#050505';
        octx.lineWidth = 4.5;
        octx.beginPath();
        octx.arc(0, 0, ir * r * 1.4, 0, Math.PI * 2);
        octx.stroke();
      }
      octx.fillStyle = '#050505';
      octx.beginPath();
      octx.arc(0, 0, ir * 0.16, 0, Math.PI * 2);
      octx.fill();
      if (d.type === 'rinnesh') {
        for (let r = 0.42; r <= 0.86; r += 0.22) {
          for (let i = 0; i < 3; i++) {
            drawTomoe(octx, ir * r * 1.4, ir * 0.09, rot * 0.5 + (i * Math.PI * 2) / 3 + r * 2);
          }
        }
      }
    } else if (d.type === 'toad') {
      octx.fillStyle = '#050505';
      octx.fillRect(-ir * 0.58, -ir * 0.16, ir * 1.16, ir * 0.32);
    } else if (d.type === 'kurama') {
      octx.fillStyle = '#050505';
      octx.beginPath();
      octx.ellipse(0, 0, ir * 0.16, ir * 0.88, 0, 0, Math.PI * 2);
      octx.fill();
    } else if (d.type === 'sixpaths') {
      octx.fillStyle = '#050505';
      octx.fillRect(-ir * 0.6, -ir * 0.15, ir * 1.2, ir * 0.3);
      octx.fillRect(-ir * 0.15, -ir * 0.72, ir * 0.3, ir * 1.44);
    } else if (d.type === 'tenseigan') {
      octx.strokeStyle = '#ffffff';
      octx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        octx.save();
        octx.rotate(rot * 0.4 + (i * Math.PI) / 3);
        octx.beginPath();
        octx.ellipse(0, -ir * 0.42, ir * 0.24, ir * 0.42, 0, 0, Math.PI * 2);
        octx.stroke();
        octx.restore();
      }
    }
    octx.restore();

    octx.fillStyle = 'rgba(255,255,255,0.75)';
    octx.beginPath();
    octx.ellipse(ix - ir * 0.34, cy - ir * 0.32, ir * 0.18, ir * 0.12, -0.5, 0, Math.PI * 2);
    octx.fill();

    octx.strokeStyle = '#050505';
    octx.lineWidth = 9;
    octx.beginPath();
    octx.moveTo(cx - ew / 2, cy);
    octx.quadraticCurveTo(cx, cy - eh * 1.15, cx + ew / 2, cy);
    octx.quadraticCurveTo(cx, cy + eh * 1.15, cx - ew / 2, cy);
    octx.stroke();

    octx.restore();
  }

  function renderAsciiMatrix(d, t) {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, W, H);

    // Phosphor aura bloom
    const bloom = ctx.createRadialGradient(W * 0.5, H * 0.47, 12, W * 0.5, H * 0.47, Math.min(W, H) * 0.48);
    bloom.addColorStop(0, `${d.accent}${transitionFx > 0.2 ? '40' : '24'}`);
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);

    const cols = W < 500 ? 78 : 112;
    const stepX = Math.max(5, W / cols);
    const stepY = Math.max(6, stepX * 1.28);
    const fontSize = Math.max(6, Math.floor(stepY * 0.96));

    const img = octx.getImageData(0, 0, off.width, off.height).data;
    const ow = off.width;
    const ramp = d.veins ? VEIN_GLYPHS : GLYPHS;
    const split = transitionFx * 6;

    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'top';

    for (let y = 0; y < off.height; y += stepY) {
      const rowNoise = Math.sin(y * 0.08 + t * 18);
      const tearX =
        transitionFx > 0.08 && Math.abs(rowNoise) > 0.78
          ? Math.sin(y * 0.5 + t * 40) * transitionFx * 28
          : 0;

      for (let x = 0; x < off.width; x += stepX) {
        const ix = Math.min(ow - 1, Math.floor(x));
        const iy = Math.min(off.height - 1, Math.floor(y));
        const i = (iy * ow + ix) * 4;
        const a = img[i + 3];
        if (a < 18) continue;

        const r = img[i], g = img[i + 1], b = img[i + 2];
        const lum = ((r * 0.299 + g * 0.587 + b * 0.114) / 255) * (a / 255);
        if (lum < 0.05) continue;

        // Subtle animated glyph shimmer during transitions
        const shimmer = transitionFx > 0.12 ? Math.random() * 0.25 : 0;
        const gIdx = Math.min(
          ramp.length - 1,
          Math.max(0, Math.floor((lum + shimmer) * (ramp.length - 1)))
        );
        const ch = ramp[gIdx];
        if (ch === ' ') continue;

        const px = x + tearX;
        if (transitionFx > 0.15 && lum > 0.35) {
          ctx.fillStyle = `rgba(${Math.min(255, r + 40)}, 24, 24, ${0.42 * transitionFx})`;
          ctx.fillText(ch, px - split, y);
          ctx.fillStyle = `rgba(55, 195, 255, ${0.36 * transitionFx})`;
          ctx.fillText(ch, px + split, y);
        }

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillText(ch, px, y);
      }
    }

    // Horizontal CRT scanline overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    for (let y = 0; y < H; y += 3) {
      ctx.fillRect(0, y, W, 1);
    }
  }

  function loop(now) {
    const dt = Math.min(64, now - lastTime);
    lastTime = now;
    const t = now * 0.001;

    rot += dt * 0.0008;
    transitionFx *= Math.pow(0.88, dt / 16.6);

    if (closingForSwitch && pendingIdx !== null) {
      blink += (0.01 - blink) * 0.35;
      if (blink <= 0.06) {
        idx = pendingIdx;
        pendingIdx = null;
        closingForSwitch = false;
        elapsed = 0;
        transitionFx = 1;
        applyMetadata(list[idx]);
        triggerAudio(list[idx]);
      }
    } else {
      blink += (1 - blink) * 0.14;
      if (playing) {
        elapsed += dt;
        if (elapsed >= DURATION) requestEye(idx + 1);
      }
    }

    ui.progress.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;

    const d = list[idx];
    drawEyeSource(d, t);
    renderAsciiMatrix(d, t);

    requestAnimationFrame(loop);
  }

  if (list.length) {
    applyMetadata(list[0]);
    transitionFx = 0.65;
  }
  requestAnimationFrame(loop);
})();
