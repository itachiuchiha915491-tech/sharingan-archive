(() => {
  const list = window.DOJUTSU_LIST;
  const canvas = document.getElementById('eyeCanvas');
  const ctx = canvas.getContext('2d');

  // Offscreen high-res source canvas (we sample pixels from this to build the dot matrix)
  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  const ui = {
    topIndex: document.getElementById('topIndex'),
    metaText: document.getElementById('metaText'),
    accentDash: document.getElementById('accentDash'),
    title: document.getElementById('eyeTitle'),
    subtitle: document.getElementById('eyeSubtitle'),
    kanji: document.getElementById('eyeKanji'),
    progress: document.getElementById('progressFill'),
    prev: document.getElementById('prevBtn'),
    play: document.getElementById('playBtn'),
    next: document.getElementById('nextBtn'),
    audio: document.getElementById('audioBtn')
  };

  let idx = 0;
  let playing = true;
  let audioOn = false;
  let elapsed = 0;
  const DURATION = 3800; // ms per eye
  let blink = 0; // 0 = closed, 1 = open
  let rot = 0;
  let lastTime = performance.now();
  let W = 0, H = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    off.width = Math.max(320, Math.floor(W));
    off.height = Math.max(320, Math.floor(H));
  }
  window.addEventListener('resize', resize);
  resize();

  function setEye(newIdx, triggerBlink = true) {
    idx = (newIdx + list.length) % list.length;
    elapsed = 0;
    const d = list[idx];
    document.documentElement.style.setProperty('--accent', d.accent);
    ui.topIndex.textContent = `${d.num} / ${list.length}`;
    ui.metaText.textContent = `${d.num} / ${list.length} · ${d.clan}`;
    ui.title.textContent = d.title;
    ui.subtitle.textContent = d.subtitle;
    ui.kanji.textContent = d.kanji;
    if (triggerBlink) blink = 0.02;
    if (audioOn && window.AudioEngine) {
      try { new window.AudioEngine().playActivate?.(); } catch {}
    }
  }

  ui.prev.onclick = () => setEye(idx - 1);
  ui.next.onclick = () => setEye(idx + 1);
  ui.play.onclick = () => {
    playing = !playing;
    ui.play.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
  };
  ui.audio.onclick = () => {
    audioOn = !audioOn;
    ui.audio.innerHTML = audioOn ? '&#128266;' : '&#128264;';
  };

  // Swipe support for mobile
  let touchX = 0;
  canvas.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  canvas.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) setEye(idx + (dx < 0 ? 1 : -1));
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
    const ew = Math.min(off.width * 0.86, 560);
    const eh = ew * 0.42 * blink;

    octx.clearRect(0, 0, off.width, off.height);
    if (eh < 4) return;

    // Optional Toad Sage Mode orange eyeshadow
    if (d.shadow) {
      const sh = octx.createRadialGradient(cx, cy, eh * 0.4, cx, cy, ew * 0.56);
      sh.addColorStop(0, d.shadow);
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = sh;
      octx.beginPath();
      octx.ellipse(cx, cy, ew * 0.56, eh * 1.38, 0, 0, Math.PI * 2);
      octx.fill();
    }

    // Optional Byakugan crackling veins
    if (d.veins) {
      octx.save();
      octx.strokeStyle = 'rgba(205, 215, 235, 0.82)';
      octx.lineWidth = 3.2;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        if (Math.abs(Math.sin(ang)) < 0.25) continue;
        const sx = cx + Math.cos(ang) * (ew * 0.46);
        const sy = cy + Math.sin(ang) * (eh * 0.72);
        octx.beginPath();
        octx.moveTo(sx, sy);
        const mx = sx + Math.cos(ang + 0.18 * Math.sin(t * 2 + i)) * (ew * 0.14);
        const my = sy + Math.sin(ang) * (ew * 0.14);
        octx.quadraticCurveTo(mx, my, sx + Math.cos(ang) * (ew * 0.26), sy + Math.sin(ang) * (ew * 0.26));
        octx.stroke();
      }
      octx.restore();
    }

    // Itachi blood tear
    if (d.bleed) {
      const drip = (Math.sin(t * 0.9) * 0.5 + 0.5) * ew * 0.28 + ew * 0.1;
      const bg = octx.createLinearGradient(0, cy + eh * 0.65, 0, cy + eh * 0.65 + drip);
      bg.addColorStop(0, '#c21820');
      bg.addColorStop(1, 'rgba(140, 10, 15, 0.1)');
      octx.fillStyle = bg;
      octx.fillRect(cx - ew * 0.04, cy + eh * 0.62, 5, drip);
    }

    // Almond eye clip
    octx.save();
    octx.beginPath();
    octx.moveTo(cx - ew / 2, cy);
    octx.quadraticCurveTo(cx, cy - eh * 1.15, cx + ew / 2, cy);
    octx.quadraticCurveTo(cx, cy + eh * 1.15, cx - ew / 2, cy);
    octx.closePath();
    octx.clip();

    // Sclera gradient
    const sg = octx.createRadialGradient(cx, cy, ew * 0.05, cx, cy, ew * 0.52);
    if (d.type === 'rinnesh' || d.type === 'rinnegan') {
      sg.addColorStop(0, d.accent);
      sg.addColorStop(0.55, d.type === 'rinnegan' ? '#6a52a8' : '#7c1419');
      sg.addColorStop(1, '#180c12');
    } else if (d.type === 'byakugan') {
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.7, '#d5dcef');
      sg.addColorStop(1, '#7a849e');
    } else if (d.type === 'tenseigan') {
      sg.addColorStop(0, '#e8f7ff');
      sg.addColorStop(0.6, '#7cb8e8');
      sg.addColorStop(1, '#1e3c5c');
    } else {
      sg.addColorStop(0, '#f4f4f6');
      sg.addColorStop(0.68, '#d4d6dc');
      sg.addColorStop(1, '#686b75');
    }
    octx.fillStyle = sg;
    octx.fillRect(cx - ew / 2, cy - eh * 1.2, ew, eh * 2.4);

    // Iris center with subtle gaze offset
    const ix = cx + (d.gaze || 0) * ew * 0.25;
    const ir = ew * 0.215;

    // Iris base
    if (d.type !== 'byakugan' && d.type !== 'rinnegan' && d.type !== 'rinnesh') {
      const ig = octx.createRadialGradient(ix, cy, ir * 0.1, ix, cy, ir);
      if (d.type === 'tenseigan') {
        ig.addColorStop(0, '#eefaff');
        ig.addColorStop(0.45, '#3aa8ff');
        ig.addColorStop(1, '#0e4c8a');
      } else if (d.type === 'toad' || d.type === 'sixpaths') {
        ig.addColorStop(0, '#ffe378');
        ig.addColorStop(0.65, '#f29f18');
        ig.addColorStop(1, '#854208');
      } else if (d.type === 'kurama') {
        ig.addColorStop(0, '#ffb444');
        ig.addColorStop(0.65, '#e85d0c');
        ig.addColorStop(1, '#6e1c04');
      } else {
        ig.addColorStop(0, '#ff333a');
        ig.addColorStop(0.65, '#cc181f');
        ig.addColorStop(1, '#5e080c');
      }
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, cy, ir, 0, Math.PI * 2);
      octx.fill();

      octx.strokeStyle = '#080808';
      octx.lineWidth = 4;
      octx.stroke();
    }

    // Eye pattern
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
      octx.fillStyle = '#ff333a';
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

    // Specular anime gloss highlight
    octx.fillStyle = 'rgba(255,255,255,0.65)';
    octx.beginPath();
    octx.ellipse(ix - ir * 0.34, cy - ir * 0.32, ir * 0.18, ir * 0.12, -0.5, 0, Math.PI * 2);
    octx.fill();

    // Eyelid rim shadow
    octx.strokeStyle = '#050505';
    octx.lineWidth = 8;
    octx.beginPath();
    octx.moveTo(cx - ew / 2, cy);
    octx.quadraticCurveTo(cx, cy - eh * 1.15, cx + ew / 2, cy);
    octx.quadraticCurveTo(cx, cy + eh * 1.15, cx - ew / 2, cy);
    octx.stroke();

    octx.restore();
  }

  function renderDotMatrix() {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, W, H);

    const stepX = Math.max(4, Math.floor(W / 108));
    const stepY = Math.max(4, Math.floor(stepX * 1.15));
    const img = octx.getImageData(0, 0, off.width, off.height).data;
    const ow = off.width;

    for (let y = 0; y < off.height; y += stepY) {
      for (let x = 0; x < off.width; x += stepX) {
        const i = (y * ow + x) * 4;
        const a = img[i + 3];
        if (a < 18) continue;
        const r = img[i], g = img[i + 1], b = img[i + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (lum < 0.04) continue;

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        const bw = stepX * (0.55 + lum * 0.32);
        const bh = Math.max(1.5, stepY * 0.56);
        ctx.fillRect(x, y, bw, bh);
      }
    }
  }

  function loop(now) {
    const dt = now - lastTime;
    lastTime = now;
    const t = now * 0.001;

    rot += dt * 0.00075;
    blink += (1 - blink) * 0.12;

    if (playing) {
      elapsed += dt;
      if (elapsed >= DURATION) setEye(idx + 1);
    }
    ui.progress.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;

    drawEyeSource(list[idx], t);
    renderDotMatrix();

    requestAnimationFrame(loop);
  }

  setEye(0, false);
  requestAnimationFrame(loop);
})();
