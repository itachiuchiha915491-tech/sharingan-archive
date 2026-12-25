(() => {
  const list = window.DOJUTSU_LIST;
  const canvas = document.getElementById('eyeCanvas');
  const ctx = canvas.getContext('2d');

  const off = document.createElement('canvas');
  const octx = off.getContext('2d', { willReadFrequently: true });

  const glowCanvas = document.createElement('canvas');
  const gctx = glowCanvas.getContext('2d');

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

  let idx = 0;
  let playing = true;
  let audioOn = false;
  let elapsed = 0;
  const DURATION = 3800;
  let blink = 0;
  let rot = 0;
  let glitchAmt = 0;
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

    glowCanvas.width = Math.max(160, Math.floor(W * 0.5));
    glowCanvas.height = Math.max(160, Math.floor(H * 0.5));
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
    ui.tag.textContent = d.tag;
    if (triggerBlink) {
      blink = 0.04;
      glitchAmt = 1;
    }
    if (audioOn && window.AudioEngine) {
      try {
        if (typeof window.AudioEngine.playActivate === 'function') {
          window.AudioEngine.playActivate();
        } else {
          new window.AudioEngine().playActivate?.();
        }
      } catch {}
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
    const ew = Math.min(off.width * 0.88, 580);
    const eh = ew * 0.42 * blink;

    octx.clearRect(0, 0, off.width, off.height);
    if (eh < 4) return;

    if (d.shadow) {
      const sh = octx.createRadialGradient(cx, cy, eh * 0.35, cx, cy, ew * 0.62);
      sh.addColorStop(0, d.shadow);
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = sh;
      octx.beginPath();
      octx.ellipse(cx, cy, ew * 0.62, eh * 1.5, 0, 0, Math.PI * 2);
      octx.fill();
    }

    if (d.veins) {
      octx.save();
      octx.strokeStyle = 'rgba(212, 224, 248, 0.88)';
      octx.lineWidth = 3.4;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        if (Math.abs(Math.sin(ang)) < 0.2) continue;
        const sx = cx + Math.cos(ang) * (ew * 0.45);
        const sy = cy + Math.sin(ang) * (eh * 0.72);
        const mx = sx + Math.cos(ang + 0.2 * Math.sin(t * 2.4 + i)) * (ew * 0.15);
        const my = sy + Math.sin(ang) * (ew * 0.15);
        const ex = sx + Math.cos(ang) * (ew * 0.3);
        const ey = sy + Math.sin(ang) * (ew * 0.3);
        octx.beginPath();
        octx.moveTo(sx, sy);
        octx.quadraticCurveTo(mx, my, ex, ey);
        octx.stroke();
      }
      octx.restore();
    }

    if (d.bleed) {
      const drip = (Math.sin(t * 0.9) * 0.5 + 0.5) * ew * 0.3 + ew * 0.12;
      const bg = octx.createLinearGradient(0, cy + eh * 0.65, 0, cy + eh * 0.65 + drip);
      bg.addColorStop(0, '#c8161e');
      bg.addColorStop(1, 'rgba(140, 10, 15, 0.08)');
      octx.fillStyle = bg;
      octx.fillRect(cx - ew * 0.035, cy + eh * 0.62, 6, drip);
    }

    octx.save();
    octx.beginPath();
    octx.moveTo(cx - ew / 2, cy);
    octx.quadraticCurveTo(cx, cy - eh * 1.15, cx + ew / 2, cy);
    octx.quadraticCurveTo(cx, cy + eh * 1.15, cx - ew / 2, cy);
    octx.closePath();
    octx.clip();

    const sg = octx.createRadialGradient(cx, cy, ew * 0.04, cx, cy, ew * 0.54);
    if (d.type === 'rinnesh' || d.type === 'rinnegan') {
      sg.addColorStop(0, d.accent);
      sg.addColorStop(0.55, d.type === 'rinnegan' ? '#6a52a8' : '#7c1419');
      sg.addColorStop(1, '#14080e');
    } else if (d.type === 'byakugan') {
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.7, '#d8e0f0');
      sg.addColorStop(1, '#6f7994');
    } else if (d.type === 'tenseigan') {
      sg.addColorStop(0, '#eefaff');
      sg.addColorStop(0.6, '#64b5f6');
      sg.addColorStop(1, '#173654');
    } else {
      sg.addColorStop(0, '#f7f7f9');
      sg.addColorStop(0.68, '#d4d6dc');
      sg.addColorStop(1, '#5d616b');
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
        ig.addColorStop(1, '#52060a');
      }
      octx.fillStyle = ig;
      octx.beginPath();
      octx.arc(ix, cy, ir, 0, Math.PI * 2);
      octx.fill();

      // Radial iris fibers for realistic texture
      octx.save();
      octx.translate(ix, cy);
      octx.strokeStyle = 'rgba(0,0,0,0.24)';
      octx.lineWidth = 1.4;
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        octx.beginPath();
        octx.moveTo(Math.cos(a) * ir * 0.25, Math.sin(a) * ir * 0.25);
        octx.lineTo(Math.cos(a) * ir * 0.98, Math.sin(a) * ir * 0.98);
        octx.stroke();
      }
      octx.restore();

      octx.strokeStyle = '#070707';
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

    octx.fillStyle = 'rgba(255,255,255,0.72)';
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

  function renderDotMatrix(accent) {
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, W, H);

    // Ambient phosphor bloom behind the eye
    const bloom = ctx.createRadialGradient(W * 0.5, H * 0.47, 10, W * 0.5, H * 0.47, Math.min(W, H) * 0.46);
    bloom.addColorStop(0, `${accent}26`);
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);

    const stepX = Math.max(4, Math.floor(W / 118));
    const stepY = Math.max(4, Math.floor(stepX * 1.12));
    const img = octx.getImageData(0, 0, off.width, off.height).data;
    const ow = off.width;
    const shift = Math.round(glitchAmt * 6);

    for (let y = 0; y < off.height; y += stepY) {
      const rowJitter = (glitchAmt > 0.05 && Math.random() < 0.12) ? (Math.random() - 0.5) * shift * 3 : 0;
      for (let x = 0; x < off.width; x += stepX) {
        const i = (y * ow + x) * 4;
        const a = img[i + 3];
        if (a < 18) continue;
        const r = img[i], g = img[i + 1], b = img[i + 2];
        const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255;
        if (lum < 0.04) continue;

        // Subtle chromatic fringe on transition
        if (glitchAmt > 0.15 && lum > 0.45) {
          ctx.fillStyle = `rgba(${r}, 20, 20, 0.35)`;
          ctx.fillRect(x - shift + rowJitter, y, stepX * 0.65, stepY * 0.52);
          ctx.fillStyle = `rgba(40, 180, 255, 0.28)`;
          ctx.fillRect(x + shift + rowJitter, y, stepX * 0.65, stepY * 0.52);
        }

        ctx.fillStyle = `rgb(${r},${g},${b})`;
        const bw = stepX * (0.58 + lum * 0.34);
        const bh = Math.max(1.6, stepY * 0.58);
        ctx.fillRect(x + rowJitter, y, bw, bh);
      }
    }

    // Subtle CRT scanline & grain texture
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < H; y += 3) {
      ctx.fillRect(0, y, W, 1);
    }
  }

  function loop(now) {
    const dt = now - lastTime;
    lastTime = now;
    const t = now * 0.001;

    rot += dt * 0.00075;
    blink += (1 - blink) * 0.12;
    glitchAmt *= 0.88;

    if (playing) {
      elapsed += dt;
      if (elapsed >= DURATION) setEye(idx + 1);
    }
    ui.progress.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;

    const d = list[idx];
    drawEyeSource(d, t);
    renderDotMatrix(d.accent);

    requestAnimationFrame(loop);
  }

  setEye(0, false);
  requestAnimationFrame(loop);
})();
