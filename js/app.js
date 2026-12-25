(() => {
  const list = window.DOJUTSU_LIST || [];
  const canvas = document.getElementById('eyeCanvas');
  const ctx = canvas.getContext('2d');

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
  let hapticsOn = true;
  let elapsed = 0;
  const DURATION = 3800;

  let blink = 0.02;
  let closingForSwitch = false;
  let pendingIdx = null;
  let rot = 0;
  let rotVel = 0.0011;
  let flash = 0;
  let shake = 0;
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
        new window.AudioEngine().playActivate?.(d);
      }
    } catch {}
  }

  function requestEye(newIdx, immediate = false) {
    const target = (newIdx + list.length) % list.length;
    if (immediate) {
      idx = target;
      elapsed = 0;
      blink = 0.05;
      flash = 0.9;
      rotVel = 0.025;
      shake = 8;
      applyMetadata(list[idx]);
      return;
    }
    pendingIdx = target;
    closingForSwitch = true;
    vibrate([12, 16, 20]);
  }

  ui.prev.onclick = () => { vibrate(10); requestEye(idx - 1); };
  ui.next.onclick = () => { vibrate(10); requestEye(idx + 1); };
  ui.play.onclick = () => {
    playing = !playing;
    ui.play.innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
    vibrate(10);
  };
  ui.audio.onclick = () => {
    audioOn = !audioOn;
    ui.audio.innerHTML = audioOn ? '&#128266;' : '&#128264;';
    vibrate(audioOn ? [12, 18, 12] : 8);
    if (audioOn) triggerAudio(list[idx]);
  };

  let touchX = 0;
  canvas.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  canvas.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 45) requestEye(idx + (dx < 0 ? 1 : -1));
  });

  function drawTomoe(g, r, size, angle) {
    g.save();
    g.rotate(angle);
    g.translate(r, 0);
    g.fillStyle = '#070707';
    g.beginPath();
    g.arc(0, 0, size, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(0, -size * 0.95);
    g.quadraticCurveTo(size * 1.55, -size * 0.85, size * 0.98, size * 1.65);
    g.quadraticCurveTo(size * 0.25, size * 0.28, -size * 0.1, 0);
    g.fill();
    g.restore();
  }

  function renderAnimeEye(d, t) {
    ctx.fillStyle = '#050507';
    ctx.fillRect(0, 0, W, H);

    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    const cx = W / 2 + sx;
    const cy = H * 0.47 + sy;
    const ew = Math.min(W * 0.9, 640);
    const eh = ew * 0.43 * Math.max(0.015, blink);

    // Anime chakra glow behind eye
    const aura = ctx.createRadialGradient(cx, cy, ew * 0.08, cx, cy, ew * 0.62);
    aura.addColorStop(0, `${d.accent}${flash > 0.15 ? '55' : '2c'}`);
    aura.addColorStop(0.55, `${d.accent}12`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);

    // Toad Sage / Kurama orange eyeshadow
    if (d.shadow) {
      const sh = ctx.createRadialGradient(cx, cy, eh * 0.4, cx, cy, ew * 0.66);
      sh.addColorStop(0, d.shadow);
      sh.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(cx, cy, ew * 0.66, eh * 1.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Byakugan anime veins
    if (d.veins) {
      ctx.save();
      ctx.strokeStyle = 'rgba(205, 220, 250, 0.72)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2;
        if (Math.abs(Math.sin(ang)) < 0.18) continue;
        const p0x = cx + Math.cos(ang) * (ew * 0.44);
        const p0y = cy + Math.sin(ang) * (eh * 0.72);
        const p1x = p0x + Math.cos(ang + 0.18 * Math.sin(t * 3 + i)) * (ew * 0.14);
        const p1y = p0y + Math.sin(ang) * (ew * 0.14);
        const p2x = p0x + Math.cos(ang - 0.12) * (ew * 0.28);
        const p2y = p0y + Math.sin(ang + 0.08 * Math.cos(t * 2 + i)) * (ew * 0.28);
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        ctx.quadraticCurveTo(p1x, p1y, p2x, p2y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Itachi Amaterasu blood tear
    if (d.bleed) {
      const drip = (Math.sin(t * 0.9) * 0.5 + 0.5) * ew * 0.28 + ew * 0.12;
      const bg = ctx.createLinearGradient(0, cy + eh * 0.65, 0, cy + eh * 0.65 + drip);
      bg.addColorStop(0, '#e61922');
      bg.addColorStop(0.7, '#9a0c12');
      bg.addColorStop(1, 'rgba(120, 8, 12, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(cx - 5, cy + eh * 0.62, 10, drip, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + eh * 0.62 + drip, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sharp anime almond eye clip
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - ew / 2, cy);
    ctx.quadraticCurveTo(cx - ew * 0.12, cy - eh * 1.18, cx + ew / 2, cy - eh * 0.04);
    ctx.quadraticCurveTo(cx - ew * 0.04, cy + eh * 1.18, cx - ew / 2, cy);
    ctx.closePath();
    ctx.clip();

    // Clean cel-shaded sclera
    const sg = ctx.createRadialGradient(cx, cy, ew * 0.05, cx, cy, ew * 0.55);
    if (d.type === 'rinnesh' || d.type === 'rinnegan') {
      sg.addColorStop(0, d.accent);
      sg.addColorStop(0.65, d.type === 'rinnegan' ? '#6d54b5' : '#851319');
      sg.addColorStop(1, '#1a0a12');
    } else if (d.type === 'byakugan') {
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.68, '#d9e2f5');
      sg.addColorStop(1, '#8490ab');
    } else if (d.type === 'tenseigan') {
      sg.addColorStop(0, '#f2fbff');
      sg.addColorStop(0.65, '#6cbdf8');
      sg.addColorStop(1, '#1b3e61');
    } else {
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.75, '#e8eaf0');
      sg.addColorStop(1, '#9ca2b0');
    }
    ctx.fillStyle = sg;
    ctx.fillRect(cx - ew / 2, cy - eh * 1.25, ew, eh * 2.5);

    // Top eyelid cast shadow (classic Naruto look)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy - eh * 0.68, ew * 0.55, eh * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris center
    const ix = cx + (d.gaze || 0) * ew * 0.22;
    const ir = ew * 0.22;

    if (d.type !== 'byakugan' && d.type !== 'rinnegan' && d.type !== 'rinnesh') {
      const ig = ctx.createRadialGradient(ix, cy, ir * 0.08, ix, cy, ir);
      if (d.type === 'tenseigan') {
        ig.addColorStop(0, '#ffffff');
        ig.addColorStop(0.45, '#3aa8ff');
        ig.addColorStop(1, '#0b3d70');
      } else if (d.type === 'toad' || d.type === 'sixpaths') {
        ig.addColorStop(0, '#fff099');
        ig.addColorStop(0.65, '#f5a623');
        ig.addColorStop(1, '#944a06');
      } else if (d.type === 'kurama') {
        ig.addColorStop(0, '#ffd066');
        ig.addColorStop(0.65, '#ef6512');
        ig.addColorStop(1, '#7a1f04');
      } else {
        ig.addColorStop(0, '#ff333b');
        ig.addColorStop(0.72, '#d1171f');
        ig.addColorStop(1, '#5c070b');
      }
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(ix, cy, ir, 0, Math.PI * 2);
      ctx.fill();

      // Bold black anime iris ring
      ctx.strokeStyle = '#070707';
      ctx.lineWidth = Math.max(4, ir * 0.065);
      ctx.stroke();
    }

    // Eye pattern with crisp vector edges
    ctx.save();
    ctx.translate(ix, cy);

    if (d.type === 'tomoe') {
      ctx.fillStyle = '#070707';
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.19, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < d.count; i++) {
        drawTomoe(ctx, ir * 0.56, ir * 0.135, rot + (i * Math.PI * 2) / d.count);
      }
    } else if (d.type === 'itachi') {
      ctx.rotate(rot * 1.15);
      ctx.fillStyle = '#070707';
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(ir * 0.65, -ir * 0.15, ir * 0.92, -ir * 0.56);
        ctx.quadraticCurveTo(ir * 0.35, -ir * 0.9, -ir * 0.12, -ir * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#ff2f37';
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.13, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'obito') {
      ctx.rotate(-rot * 1.2);
      ctx.fillStyle = '#070707';
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(ir * 0.45, -ir * 0.72, ir * 0.96, -ir * 0.42);
        ctx.quadraticCurveTo(ir * 0.35, -ir * 0.25, ir * 0.1, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.28, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'sasuke') {
      ctx.rotate(rot * 0.75);
      ctx.fillStyle = '#070707';
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e1262c';
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, ir * 0.26, ir * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#070707';
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, ir * 0.16, ir * 0.64, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (d.type === 'madara') {
      ctx.rotate(rot * 0.8);
      ctx.strokeStyle = '#070707';
      ctx.lineWidth = ir * 0.18;
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 3);
        ctx.fillStyle = '#070707';
        ctx.fillRect(-ir * 0.08, -ir * 0.92, ir * 0.16, ir * 0.9);
        ctx.restore();
      }
    } else if (d.type === 'rinnegan' || d.type === 'rinnesh') {
      for (let r = 0.2; r <= 1.3; r += 0.22) {
        ctx.strokeStyle = '#070707';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(0, 0, ir * r * 1.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#070707';
      ctx.beginPath();
      ctx.arc(0, 0, ir * 0.16, 0, Math.PI * 2);
      ctx.fill();
      if (d.type === 'rinnesh') {
        for (let r = 0.42; r <= 0.86; r += 0.22) {
          for (let i = 0; i < 3; i++) {
            drawTomoe(ctx, ir * r * 1.4, ir * 0.09, rot * 0.5 + (i * Math.PI * 2) / 3 + r * 2);
          }
        }
      }
    } else if (d.type === 'toad') {
      ctx.fillStyle = '#070707';
      ctx.beginPath();
      ctx.roundRect(-ir * 0.58, -ir * 0.16, ir * 1.16, ir * 0.32, 6);
      ctx.fill();
    } else if (d.type === 'kurama') {
      ctx.fillStyle = '#070707';
      ctx.beginPath();
      ctx.ellipse(0, 0, ir * 0.16, ir * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'sixpaths') {
      ctx.fillStyle = '#070707';
      ctx.beginPath();
      ctx.roundRect(-ir * 0.62, -ir * 0.15, ir * 1.24, ir * 0.3, 6);
      ctx.roundRect(-ir * 0.15, -ir * 0.72, ir * 0.3, ir * 1.44, 6);
      ctx.fill();
    } else if (d.type === 'tenseigan') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate(rot * 0.4 + (i * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, -ir * 0.42, ir * 0.24, ir * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    // Crisp anime gloss highlights
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(ix - ir * 0.36, cy - ir * 0.34, ir * 0.19, ir * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(ix + ir * 0.32, cy + ir * 0.35, ir * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Bold Naruto upper & lower ink eyelids
    ctx.save();
    ctx.strokeStyle = '#050507';
    ctx.lineWidth = Math.max(8, ew * 0.022);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - ew / 2, cy);
    ctx.quadraticCurveTo(cx - ew * 0.12, cy - eh * 1.18, cx + ew / 2, cy - eh * 0.04);
    ctx.stroke();

    ctx.lineWidth = Math.max(4, ew * 0.011);
    ctx.beginPath();
    ctx.moveTo(cx - ew / 2, cy);
    ctx.quadraticCurveTo(cx - ew * 0.04, cy + eh * 1.18, cx + ew / 2, cy - eh * 0.04);
    ctx.stroke();
    ctx.restore();

    // Activation chakra flash
    if (flash > 0.02) {
      ctx.fillStyle = `${d.accent}${Math.floor(flash * 48).toString(16).padStart(2, '0')}`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(now) {
    const dt = Math.min(64, now - lastTime);
    lastTime = now;
    const t = now * 0.001;

    rot += dt * rotVel;
    rotVel += (0.0011 - rotVel) * 0.08;
    flash *= 0.86;
    shake *= 0.82;

    if (closingForSwitch && pendingIdx !== null) {
      blink += (0.01 - blink) * 0.4;
      if (blink <= 0.05) {
        idx = pendingIdx;
        pendingIdx = null;
        closingForSwitch = false;
        elapsed = 0;
        flash = 0.85;
        rotVel = 0.028; // snappy anime spin-in
        shake = 7;
        applyMetadata(list[idx]);
        triggerAudio(list[idx]);
      }
    } else {
      blink += (1 - blink) * 0.16;
      if (playing) {
        elapsed += dt;
        if (elapsed >= DURATION) requestEye(idx + 1);
      }
    }

    ui.progress.style.width = `${Math.min(100, (elapsed / DURATION) * 100)}%`;
    renderAnimeEye(list[idx], t);

    requestAnimationFrame(loop);
  }

  if (list.length) {
    applyMetadata(list[0]);
    flash = 0.7;
    rotVel = 0.022;
  }
  requestAnimationFrame(loop);
})();
