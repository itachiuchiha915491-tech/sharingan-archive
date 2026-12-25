(() => {
  const list = window.DOJUTSU_LIST || [];
  const audio = window.audioEngine;

  const stage = document.getElementById('stage');
  const canvas = document.getElementById('eye-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const overlay = document.getElementById('start-overlay');
  const startBtn = document.getElementById('start-btn');

  const hudIndex = document.getElementById('hud-index');
  const hudClan = document.getElementById('hud-clan');
  const hudFps = document.getElementById('hud-fps');
  const hudTitle = document.getElementById('hud-title');
  const hudSub = document.getElementById('hud-sub');
  const hudJp = document.getElementById('hud-jp');
  const progressBar = document.getElementById('progress-bar');

  const btnPrev = document.getElementById('btn-prev');
  const btnPlay = document.getElementById('btn-play');
  const btnNext = document.getElementById('btn-next');
  const btnMute = document.getElementById('btn-mute');
  const btnRestart = document.getElementById('btn-restart');
  const btnFs = document.getElementById('btn-fs');

  let index = 0;
  let playing = false;
  let stageStart = performance.now();
  let pausedElapsed = 0;
  let lastFrame = performance.now();
  let frames = 0;
  let fps = 60;
  let dpr = 1;
  let width = 0;
  let height = 0;

  let saccadeX = 0;
  let saccadeY = 0;
  let nextSaccadeAt = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function syncHud() {
    const item = list[index];
    if (!item) return;
    const num = String(index + 1).padStart(2, '0');
    const total = String(list.length).padStart(2, '0');
    hudIndex.textContent = `${num} / ${total}`;
    hudClan.textContent = item.clan;
    hudTitle.textContent = item.title;
    hudSub.textContent = item.sub;
    hudJp.textContent = item.jp;
    document.documentElement.style.setProperty('--accent', item.color);
  }

  function triggerGlitch() {
    stage.classList.remove('glitch');
    void stage.offsetWidth;
    stage.classList.add('glitch');
    window.setTimeout(() => stage.classList.remove('glitch'), 190);
  }

  function goTo(nextIndex, fromUser = false) {
    index = (nextIndex + list.length) % list.length;
    stageStart = performance.now();
    pausedElapsed = 0;
    progressBar.style.width = '0%';
    syncHud();
    triggerGlitch();
    if (audio) {
      audio.playTransition(list[index].id === 'toad-sage');
    }
    if (fromUser && !playing) {
      draw(performance.now());
    }
  }

  function togglePlay() {
    playing = !playing;
    btnPlay.textContent = playing ? '❚❚' : '▶';
    if (playing) {
      stageStart = performance.now() - pausedElapsed;
      lastFrame = performance.now();
      requestAnimationFrame(loop);
    } else {
      pausedElapsed = performance.now() - stageStart;
    }
  }

  function drawEyeLidPath(cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy);
    ctx.quadraticCurveTo(cx, cy - ry * 1.18, cx + rx, cy);
    ctx.quadraticCurveTo(cx, cy + ry * 1.18, cx - rx, cy);
    ctx.closePath();
  }

  function drawTomoe(angle, dist, size, color) {
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, -dist);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-size * 0.48, 0);
    ctx.quadraticCurveTo(-size * 1.15, size * 0.65, size * 0.25, size * 1.05);
    ctx.quadraticCurveTo(-size * 0.1, size * 0.45, size * 0.48, 0);
    ctx.fill();
    ctx.restore();
  }

  function drawPattern(id, r, t) {
    const ink = '#09090b';
    const crimson = '#d91620';

    if (id === 'rinne-sharingan') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(2, r * 0.045);
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (i * 0.26), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let ring = 1; ring <= 2; ring++) {
        const dist = r * (ring * 0.34);
        for (let k = 0; k < 3; k++) {
          drawTomoe(t * 0.35 * (ring % 2 === 0 ? -1 : 1) + (k * Math.PI * 2) / 3, dist, r * 0.11, ink);
        }
      }
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (id === 'sharingan-1' || id === 'sharingan-2' || id === 'sharingan-3') {
      const count = id === 'sharingan-1' ? 1 : id === 'sharingan-2' ? 2 : 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < count; i++) {
        const angle = t * 0.75 + (i * Math.PI * 2) / count;
        drawTomoe(angle, r * 0.56, r * 0.14, ink);
      }
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (id === 'ms-base' || id === 'ms-itachi' || id === 'ms-obito') {
      const blades = 3;
      ctx.save();
      ctx.rotate(t * 0.55);
      ctx.fillStyle = ink;
      for (let i = 0; i < blades; i++) {
        ctx.rotate((Math.PI * 2) / blades);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.16);
        if (id === 'ms-itachi') {
          ctx.bezierCurveTo(r * 0.55, -r * 0.45, r * 0.75, r * 0.25, r * 0.2, r * 0.78);
          ctx.bezierCurveTo(r * 0.15, r * 0.25, -r * 0.05, r * 0.12, 0, -r * 0.16);
        } else if (id === 'ms-obito') {
          ctx.quadraticCurveTo(r * 0.85, -r * 0.55, r * 0.62, r * 0.45);
          ctx.quadraticCurveTo(r * 0.22, r * 0.12, 0, -r * 0.16);
        } else {
          ctx.lineTo(r * 0.24, -r * 0.82);
          ctx.lineTo(-r * 0.12, -r * 0.22);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (id === 'ems-sasuke') {
      ctx.save();
      ctx.rotate(t * 0.35);
      ctx.fillStyle = ink;
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.16);
        ctx.lineTo(r * 0.16, -r * 0.88);
        ctx.lineTo(0, -r * 0.62);
        ctx.lineTo(-r * 0.16, -r * 0.88);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (id === 'byakugan') {
      ctx.fillStyle = '#eef4ff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 145, 200, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (id === 'toad-sage') {
      ctx.strokeStyle = crimson;
      ctx.lineWidth = Math.max(3, r * 0.09);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.44, r * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now) {
    const item = list[index];
    if (!item) return;

    if (now > nextSaccadeAt) {
      nextSaccadeAt = now + 260 + Math.random() * 900;
      saccadeX = (Math.random() - 0.5) * 6;
      saccadeY = (Math.random() - 0.5) * 3.5;
    }

    const t = now * 0.001;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const eyeW = Math.min(width * 0.42, height * 0.34, 420);
    const eyeH = eyeW * 0.46;
    const irisR = eyeH * 0.78;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);

    // Subtle chakra aura behind eye
    const aura = ctx.createRadialGradient(cx, cy, irisR * 0.2, cx, cy, eyeW * 0.72);
    aura.addColorStop(0, item.glow);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(cx, cy, eyeW * 0.72, eyeH * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // Clip to almond eye shape
    ctx.save();
    drawEyeLidPath(cx, cy, eyeW, eyeH);
    ctx.clip();

    // Sclera base
    const scleraGrad = ctx.createRadialGradient(cx, cy, irisR * 0.4, cx, cy, eyeW);
    if (item.id === 'byakugan') {
      scleraGrad.addColorStop(0, '#ffffff');
      scleraGrad.addColorStop(1, '#9fb2d8');
    } else {
      scleraGrad.addColorStop(0, '#1e191a');
      scleraGrad.addColorStop(1, '#050506');
    }
    ctx.fillStyle = scleraGrad;
    ctx.fillRect(cx - eyeW, cy - eyeH * 1.4, eyeW * 2, eyeH * 2.8);

    // Byakugan veins
    if (item.id === 'byakugan') {
      ctx.strokeStyle = 'rgba(70, 88, 130, 0.55)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + Math.sin(t * 1.5 + i) * 0.04;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * irisR * 0.85, cy + Math.sin(a) * irisR * 0.85);
        ctx.quadraticCurveTo(
          cx + Math.cos(a + 0.12) * eyeW * 0.65,
          cy + Math.sin(a + 0.12) * eyeH * 0.85,
          cx + Math.cos(a) * eyeW * 1.05,
          cy + Math.sin(a) * eyeH * 1.1
        );
        ctx.stroke();
      }
    }

    // Iris + pattern with micro-saccade offset
    const ix = cx + saccadeX;
    const iy = cy + saccadeY;
    ctx.save();
    ctx.translate(ix, iy);

    const irisGrad = ctx.createRadialGradient(0, 0, irisR * 0.1, 0, 0, irisR);
    if (item.id === 'toad-sage') {
      irisGrad.addColorStop(0, '#fbbf24');
      irisGrad.addColorStop(0.75, '#d97706');
      irisGrad.addColorStop(1, '#78350f');
    } else if (item.id === 'byakugan') {
      irisGrad.addColorStop(0, '#ffffff');
      irisGrad.addColorStop(1, '#c7d5f2');
    } else {
      irisGrad.addColorStop(0, '#ff2a34');
      irisGrad.addColorStop(0.68, item.color);
      irisGrad.addColorStop(1, '#260306');
    }

    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(0, 0, irisR, 0, Math.PI * 2);
    ctx.fill();

    drawPattern(item.id, irisR, t);

    // Subtle corneal specular highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-irisR * 0.34, -irisR * 0.34, irisR * 0.16, irisR * 0.08, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Inner eyelid ambient shadow
    const lidShadow = ctx.createLinearGradient(0, cy - eyeH * 1.1, 0, cy + eyeH * 1.1);
    lidShadow.addColorStop(0, 'rgba(0,0,0,0.72)');
    lidShadow.addColorStop(0.25, 'rgba(0,0,0,0)');
    lidShadow.addColorStop(0.75, 'rgba(0,0,0,0)');
    lidShadow.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = lidShadow;
    ctx.fillRect(cx - eyeW, cy - eyeH * 1.3, eyeW * 2, eyeH * 2.6);

    ctx.restore();

    // Crisp outer eyelid crease
    drawEyeLidPath(cx, cy, eyeW, eyeH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function loop(now) {
    if (!playing) return;

    frames++;
    if (now - lastFrame >= 500) {
      fps = Math.round((frames * 1000) / (now - lastFrame));
      frames = 0;
      lastFrame = now;
      hudFps.textContent = `${fps} FPS · ${audio && audio.muted ? 'MUTED' : 'AUDIO ON'}`;
    }

    const item = list[index];
    const elapsed = now - stageStart;
    const pct = Math.min(100, (elapsed / item.duration) * 100);
    progressBar.style.width = `${pct}%`;

    draw(now);

    if (elapsed >= item.duration) {
      goTo(index + 1, false);
    }

    requestAnimationFrame(loop);
  }

  startBtn.addEventListener('click', () => {
    if (audio) audio.init();
    overlay.classList.add('hidden');
    playing = true;
    stageStart = performance.now();
    lastFrame = performance.now();
    syncHud();
    if (audio) audio.playTransition(list[0].id === 'toad-sage');
    requestAnimationFrame(loop);
  });

  btnPrev.addEventListener('click', () => goTo(index - 1, true));
  btnNext.addEventListener('click', () => goTo(index + 1, true));
  btnPlay.addEventListener('click', togglePlay);
  btnRestart.addEventListener('click', () => goTo(0, true));

  btnMute.addEventListener('click', () => {
    if (!audio) return;
    audio.init();
    const muted = audio.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
  });

  btnFs.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Tap/swipe on canvas
  let touchStartX = 0;
  canvas.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });

  canvas.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 45) {
      goTo(index + (dx < 0 ? 1 : -1), true);
    } else {
      goTo(index + 1, true);
    }
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') goTo(index + 1, true);
    else if (e.key === 'ArrowLeft') goTo(index - 1, true);
    else if (e.key === ' ') { e.preventDefault(); togglePlay(); }
    else if (e.key.toLowerCase() === 'm') btnMute.click();
    else if (e.key.toLowerCase() === 'r') goTo(0, true);
    else if (e.key.toLowerCase() === 'f') btnFs.click();
  });

  window.addEventListener('resize', resize);
  resize();
  syncHud();
  draw(performance.now());
})();
