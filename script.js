(() => {
  'use strict';

  /* =========================================================
     1. МЯГКИЙ ПРОЦЕДУРНЫЙ ЗВУК (WEB AUDIO API)
     Без внешних файлов — работает мгновенно на любом телефоне
  ========================================================= */
  class AmbientSoundEngine {
    constructor() {
      this.ctx = null;
      this.isPlaying = false;
      this.masterGain = null;
      this.noteTimer = null;
      // Пентатоника в ля-миноре / до-мажоре (нежное аниме-пианино / колокольчики)
      this.notes = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.masterGain.connect(this.ctx.destination);
    }

    toggle() {
      if (!this.ctx) {
        this.init();
      }
      if (!this.ctx) return false;

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      if (this.isPlaying) {
        this.stop();
      } else {
        this.start();
      }
      return this.isPlaying;
    }

    start() {
      if (!this.ctx || this.isPlaying) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      this.isPlaying = true;
      this.masterGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.5);
      this.scheduleNextNote();
    }

    stop() {
      this.isPlaying = false;
      if (this.noteTimer) {
        clearTimeout(this.noteTimer);
        this.noteTimer = null;
      }
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.4);
      }
    }

    playTone(freq, duration = 2.8, volume = 0.16) {
      if (!this.ctx || !this.isPlaying) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const subOsc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      // Мягкий обертон на октаву выше
      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(freq * 2, now);

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.08;

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      subOsc.connect(subGain);
      subGain.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      subOsc.start(now);
      osc.stop(now + duration + 0.1);
      subOsc.stop(now + duration + 0.1);
    }

    playChime() {
      if (!this.ctx || !this.isPlaying) return;
      this.playTone(523.25, 1.8, 0.14);
      setTimeout(() => this.playTone(659.25, 2.2, 0.12), 140);
    }

    scheduleNextNote() {
      if (!this.isPlaying) return;
      const freq = this.notes[Math.floor(Math.random() * this.notes.length)];
      this.playTone(freq, 3.2, 0.13);

      const nextDelay = 1900 + Math.random() * 2200;
      this.noteTimer = setTimeout(() => this.scheduleNextNote(), nextDelay);
    }
  }

  const sound = new AmbientSoundEngine();

  /* =========================================================
     2. УПРАВЛЕНИЕ СЦЕНАМИ И СОСТОЯНИЕМ ИСТОРИИ
  ========================================================= */
  const scenes = {
    1: document.getElementById('scene1'),
    2: document.getElementById('scene2'),
    3: document.getElementById('scene3'),
    4: document.getElementById('scene4'),
    5: document.getElementById('scene5')
  };

  const progressDots = document.querySelectorAll('#progressDots .dot');
  const progressContainer = document.getElementById('progressDots');
  const soundToggleBtn = document.getElementById('soundToggle');
  const iconSoundOff = document.getElementById('iconSoundOff');
  const iconSoundOn = document.getElementById('iconSoundOn');

  const btnStart = document.getElementById('btnStart');
  const btnStep = document.getElementById('btnStep');
  const btnStepLabel = document.getElementById('btnStepLabel');
  const journeyQuoteBox = document.getElementById('journeyQuoteBox');
  const journeyText = document.getElementById('journeyText');
  const journeyHint = document.getElementById('journeyHint');

  const btnToFinale = document.getElementById('btnToFinale');
  const finaleLine1 = document.getElementById('finaleLine1');
  const finaleLine2 = document.getElementById('finaleLine2');
  const btnFinish = document.getElementById('btnFinish');

  const journeyPhrases = [
    'Иногда люди появляются неожиданно.',
    'Иногда даже короткое знакомство оставляет впечатление.',
    'Но каждый человек имеет право выбирать, с кем ему общаться.'
  ];

  const state = {
    currentScene: 1,
    journeyIndex: -1,
    isWalking: false,
    walkTimer: 0,
    worldScroll: 0,
    targetScroll: 0,
    characterXRatio: 0.24,
    targetCharXRatio: 0.24,
    moonScale: 1,
    targetMoonScale: 1,
    moonYRatio: 0.23,
    targetMoonYRatio: 0.23,
    cliffMode: false,
    endingDarkness: 0,
    isEnding: false,
    finalStarPulse: 0
  };

  function updateSoundIcon(active) {
    if (active) {
      iconSoundOff.classList.add('hidden');
      iconSoundOn.classList.remove('hidden');
    } else {
      iconSoundOn.classList.add('hidden');
      iconSoundOff.classList.remove('hidden');
    }
  }

  soundToggleBtn.addEventListener('click', () => {
    const active = sound.toggle();
    updateSoundIcon(active);
  });

  function switchScene(num) {
    state.currentScene = num;
    Object.keys(scenes).forEach((key) => {
      scenes[key].classList.toggle('active', Number(key) === num);
    });

    progressDots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === num - 1);
    });

    if (num === 5) {
      progressContainer.style.opacity = '0';
      soundToggleBtn.style.opacity = '0.25';
    }
  }

  /* =========================================================
     3. ЛОГИКА ПЕРЕХОДОВ МЕЖДУ СЦЕНАМИ
  ========================================================= */
  // Сцена 1 -> Сцена 2
  btnStart.addEventListener('click', () => {
    // Мягко включаем звук при первом взаимодействии, если пользователь не отключал
    if (!sound.ctx) {
      const active = sound.toggle();
      updateSoundIcon(active);
    } else if (sound.isPlaying) {
      sound.playChime();
    }

    switchScene(2);
    advanceJourney();
  });

  function advanceJourney() {
    if (state.currentScene !== 2) return;

    state.journeyIndex += 1;

    if (state.journeyIndex < journeyPhrases.length) {
      // Персонаж делает шаг вперед, мир плавно сдвигается
      state.isWalking = true;
      state.walkTimer = 1.6;
      state.targetScroll += 260;
      state.targetCharXRatio = 0.26 + state.journeyIndex * 0.08;

      if (sound.isPlaying) {
        sound.playTone(392 + state.journeyIndex * 65, 2.2, 0.12);
      }

      // Плавная смена фразы
      journeyQuoteBox.classList.remove('visible');
      setTimeout(() => {
        journeyText.textContent = journeyPhrases[state.journeyIndex];
        journeyQuoteBox.classList.add('visible');
      }, 320);

      if (state.journeyIndex === journeyPhrases.length - 1) {
        btnStepLabel.textContent = 'Остановиться под луной';
        journeyHint.textContent = 'Остался последний шаг до тихой поляны';
      } else {
        btnStepLabel.textContent = 'Идти дальше';
      }
    } else {
      // Переход к Сцене 3 (Главное послание)
      state.isWalking = true;
      state.walkTimer = 1.4;
      state.targetScroll += 220;
      state.targetCharXRatio = 0.5;
      state.targetMoonScale = 1.38;
      state.targetMoonYRatio = 0.2;

      if (sound.isPlaying) {
        sound.playChime();
      }

      switchScene(3);
    }
  }

  btnStep.addEventListener('click', (e) => {
    e.stopPropagation();
    advanceJourney();
  });

  // Тап по небу/земле в Сцене 2 также двигает персонажа вперед
  scenes[2].addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    advanceJourney();
  });

  // Сцена 3 -> Сцена 4 (Финал у края мира)
  btnToFinale.addEventListener('click', () => {
    state.isWalking = true;
    state.walkTimer = 2.0;
    state.targetScroll += 340;
    state.cliffMode = true;
    state.targetCharXRatio = 0.44;
    state.targetMoonScale = 1.25;
    state.targetMoonYRatio = 0.24;

    if (sound.isPlaying) {
      sound.playChime();
    }

    switchScene(4);

    setTimeout(() => {
      finaleLine1.classList.add('visible');
    }, 450);

    setTimeout(() => {
      finaleLine2.classList.add('visible');
      btnFinish.classList.add('visible');
    }, 1100);
  });

  // Сцена 4 -> Сцена 5 (Затемнение и одна светящаяся звезда)
  btnFinish.addEventListener('click', () => {
    if (sound.isPlaying) {
      sound.playTone(523.25, 4.0, 0.15);
      setTimeout(() => sound.stop(), 1800);
    }

    state.isEnding = true;
    switchScene(5);
  });

  /* =========================================================
     4. 2D-ГРАФИКА НА CANVAS (ОПТИМИЗИРОВАННАЯ ДЛЯ ANDROID)
  ========================================================= */
  const canvas = document.getElementById('worldCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  let width = 0;
  let height = 0;
  let dpr = 1;

  // Объекты мира
  let stars = [];
  let clouds = [];
  let fireflies = [];
  let shootingStars = [];
  let grassBlades = [];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    // Ограничиваем DPR до 1.75, чтобы слабые телефоны держали стабильные 60 FPS
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initWorldElements();
  }

  function initWorldElements() {
    const isMobile = width < 600;
    const starCount = isMobile ? 65 : 110;
    const fireflyCount = isMobile ? 16 : 26;

    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.72,
      r: 0.6 + Math.random() * 1.7,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.8,
      parallax: 0.04 + Math.random() * 0.08
    }));

    clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (width / 4) * i + Math.random() * 100,
      y: height * (0.14 + (i % 3) * 0.09),
      w: 140 + Math.random() * 120,
      h: 34 + Math.random() * 20,
      speed: 6 + Math.random() * 7,
      opacity: 0.06 + Math.random() * 0.06
    }));

    fireflies = Array.from({ length: fireflyCount }, () => ({
      x: Math.random() * width,
      y: height * (0.45 + Math.random() * 0.45),
      r: 1.4 + Math.random() * 2.1,
      phase: Math.random() * Math.PI * 2,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 10
    }));

    grassBlades = Array.from({ length: isMobile ? 36 : 60 }, (_, i) => ({
      offset: i * 28 + Math.random() * 14,
      h: 8 + Math.random() * 12,
      lean: (Math.random() - 0.5) * 6
    }));
  }

  window.addEventListener('resize', resize);
  resize();

  function spawnShootingStar() {
    if (shootingStars.length > 1 || state.isEnding) return;
    shootingStars.push({
      x: width * (0.2 + Math.random() * 0.7),
      y: height * (0.06 + Math.random() * 0.22),
      vx: -240 - Math.random() * 120,
      vy: 110 + Math.random() * 60,
      life: 1.0
    });
  }

  /* --- Отрисовка слоев --- */

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#090718');
    grad.addColorStop(0.42, '#171238');
    grad.addColorStop(0.76, '#2b1e5c');
    grad.addColorStop(1, '#161130');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function drawStars(time) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
      const sx = ((s.x - state.worldScroll * s.parallax) % width + width) % width;

      ctx.beginPath();
      ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(244, 240, 255, ${twinkle.toFixed(2)})`;
      ctx.fill();
    }
  }

  function drawShootingStars(dt) {
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const st = shootingStars[i];
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.life -= dt * 1.1;

      if (st.life <= 0) {
        shootingStars.splice(i, 1);
        continue;
      }

      const tailX = st.x - st.vx * 0.16;
      const tailY = st.y - st.vy * 0.16;

      const grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 248, 220, ${st.life})`);
      grad.addColorStop(1, 'rgba(255, 248, 220, 0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }
  }

  function drawMoon() {
    const moonX = width * 0.72 - (state.worldScroll * 0.02) % 60;
    const moonY = height * state.moonYRatio;
    const baseRadius = Math.min(width, height) * 0.075 * state.moonScale;

    // Мягкое внешнее гало
    const halo = ctx.createRadialGradient(moonX, moonY, baseRadius * 0.4, moonX, moonY, baseRadius * 3.4);
    halo.addColorStop(0, 'rgba(255, 244, 204, 0.32)');
    halo.addColorStop(0.5, 'rgba(183, 158, 255, 0.12)');
    halo.addColorStop(1, 'rgba(183, 158, 255, 0)');

    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, baseRadius * 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Диск луны
    const diskGrad = ctx.createRadialGradient(
      moonX - baseRadius * 0.25,
      moonY - baseRadius * 0.25,
      baseRadius * 0.1,
      moonX,
      moonY,
      baseRadius
    );
    diskGrad.addColorStop(0, '#fffdf5');
    diskGrad.addColorStop(0.85, '#f9eab8');
    diskGrad.addColorStop(1, '#e6cf8b');

    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, baseRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(dt) {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.x -= (c.speed + (state.isWalking ? 12 : 0)) * dt;
      if (c.x + c.w < -40) {
        c.x = width + 40;
      }

      ctx.fillStyle = `rgba(214, 204, 255, ${c.opacity})`;
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, c.h / 2);
      ctx.roundRect(c.x + c.w * 0.2, c.y - c.h * 0.45, c.w * 0.5, c.h * 0.8, c.h / 2);
      ctx.fill();
    }
  }

  function drawMountains(scrollFactor, baseHeightRatio, color, amplitude) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);

    const step = 45;
    const shift = state.worldScroll * scrollFactor;

    for (let x = 0; x <= width + step; x += step) {
      const worldX = x + shift;
      const ridge =
        Math.sin(worldX * 0.0045) * amplitude +
        Math.cos(worldX * 0.011) * (amplitude * 0.42);
      const y = height * baseHeightRatio - ridge;
      ctx.lineTo(x, y);
    }

    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  function getGroundY(screenX) {
    const base = height * 0.82;
    if (state.cliffMode) {
      const cliffEdgeX = width * 0.54;
      if (screenX <= cliffEdgeX) {
        return base + Math.sin((screenX + state.worldScroll * 0.5) * 0.01) * 4;
      }
      // Плавный обрыв у края мира
      const drop = (screenX - cliffEdgeX) * 1.45;
      return base + drop;
    }
    return base + Math.sin((screenX + state.worldScroll * 0.5) * 0.01) * 5;
  }

  function drawForegroundGround(time) {
    const grad = ctx.createLinearGradient(0, height * 0.78, 0, height);
    grad.addColorStop(0, '#14102b');
    grad.addColorStop(1, '#080614');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, height);

    const limitX = state.cliffMode ? width * 0.56 : width;
    for (let x = 0; x <= limitX; x += 12) {
      ctx.lineTo(x, getGroundY(x));
    }

    if (state.cliffMode) {
      ctx.lineTo(width * 0.52, height);
    } else {
      ctx.lineTo(width, height);
    }
    ctx.closePath();
    ctx.fill();

    // Тонкая светящаяся кромка травы от лунного света
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= limitX; x += 12) {
      const y = getGroundY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Трава и маленькие светящиеся цветы
    for (let i = 0; i < grassBlades.length; i++) {
      const g = grassBlades[i];
      const gx = ((g.offset - state.worldScroll * 0.7) % width + width) % width;
      if (state.cliffMode && gx > width * 0.53) continue;

      const gy = getGroundY(gx);
      const sway = Math.sin(time * 2 + i) * 3;

      ctx.strokeStyle = 'rgba(139, 122, 214, 0.35)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(gx, gy + 2);
      ctx.quadraticCurveTo(gx + g.lean, gy - g.h * 0.5, gx + g.lean + sway, gy - g.h);
      ctx.stroke();

      // Каждый 5-й стебелек — крошечный лунный цветок
      if (i % 5 === 0) {
        ctx.fillStyle = 'rgba(255, 232, 163, 0.75)';
        ctx.beginPath();
        ctx.arc(gx + g.lean + sway, gy - g.h, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCharacter(time) {
    const charX = width * state.characterXRatio;
    const groundY = getGroundY(charX);

    const walkCycle = state.isWalking ? Math.sin(time * 9) : 0;
    const breathe = Math.sin(time * 2.4) * 1.5;
    const bobY = state.isWalking ? Math.abs(Math.cos(time * 9)) * 2.5 : breathe;

    const baseY = groundY - bobY;

    ctx.save();
    ctx.translate(charX, baseY);

    // Мягкое сияние вокруг путника
    const aura = ctx.createRadialGradient(0, -24, 2, 0, -24, 42);
    aura.addColorStop(0, 'rgba(255, 232, 163, 0.18)');
    aura.addColorStop(1, 'rgba(255, 232, 163, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -24, 42, 0, Math.PI * 2);
    ctx.fill();

    // Ноги (шаг)
    ctx.strokeStyle = '#181430';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(-3, -12);
    ctx.lineTo(-4 + walkCycle * 5, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(3, -12);
    ctx.lineTo(4 - walkCycle * 5, 0);
    ctx.stroke();

    // Плащ (развевается на ветру)
    const capeWave = Math.sin(time * 3.5) * 3 + (state.isWalking ? 5 : 0);
    ctx.fillStyle = '#3b2d71';
    ctx.beginPath();
    ctx.moveTo(-5, -31);
    ctx.lineTo(6, -31);
    ctx.lineTo(10, -11);
    ctx.lineTo(-12 - capeWave, -10);
    ctx.closePath();
    ctx.fill();

    // Светлая кайма плаща
    ctx.strokeStyle = 'rgba(216, 198, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Шарф (развевается назад)
    const scarfTailX = -15 - capeWave * 1.4;
    const scarfTailY = -27 + Math.cos(time * 4) * 2.5;
    ctx.strokeStyle = '#e7c6ff';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-2, -31);
    ctx.quadraticCurveTo(-9, -30, scarfTailX, scarfTailY);
    ctx.stroke();

    // Голова (силуэт в аниме-стилистике)
    ctx.fillStyle = '#1d183b';
    ctx.beginPath();
    ctx.arc(1, -38, 7.2, 0, Math.PI * 2);
    ctx.fill();

    // Блик лунного света на волосах и профиле
    ctx.strokeStyle = 'rgba(255, 243, 209, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1, -38, 7.2, -Math.PI * 0.35, Math.PI * 0.25);
    ctx.stroke();

    // Маленький светящийся фонарик в руке (в сценах 1–3)
    if (!state.cliffMode) {
      const lanternX = 11 + walkCycle * 2;
      const lanternY = -17;

      ctx.strokeStyle = 'rgba(220, 210, 255, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(6, -24);
      ctx.lineTo(lanternX, lanternY - 3);
      ctx.stroke();

      const lGlow = ctx.createRadialGradient(lanternX, lanternY, 1, lanternX, lanternY, 18);
      lGlow.addColorStop(0, 'rgba(255, 238, 175, 0.95)');
      lGlow.addColorStop(0.4, 'rgba(255, 210, 120, 0.35)');
      lGlow.addColorStop(1, 'rgba(255, 210, 120, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawFireflies(time, dt) {
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      f.x += (f.vx - (state.isWalking ? 18 : 0)) * dt;
      f.y += (f.vy + Math.sin(time * 1.5 + f.phase) * 6) * dt;

      if (f.x < -10) f.x = width + 10;
      if (f.x > width + 10) f.x = -10;
      if (f.y < height * 0.35) f.y = height * 0.85;
      if (f.y > height * 0.92) f.y = height * 0.4;

      const alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * 2.5 + f.phase));

      const glow = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, f.r * 5);
      glow.addColorStop(0, `rgba(255, 244, 184, ${alpha})`);
      glow.addColorStop(1, 'rgba(255, 244, 184, 0)');

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawEndingOverlay(time) {
    if (!state.isEnding && state.endingDarkness <= 0) return;

    // Плавное погружение мира в тихую темноту
    ctx.fillStyle = `rgba(4, 3, 10, ${state.endingDarkness.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);

    if (state.endingDarkness > 0.35) {
      const starAlpha = Math.min(1, (state.endingDarkness - 0.35) / 0.65);
      const pulse = 0.78 + 0.22 * Math.sin(time * 2.2);
      const cx = width * 0.5;
      const cy = height * 0.42;

      // Мягкое сияние единственной звезды
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 48 * pulse);
      glow.addColorStop(0, `rgba(255, 249, 224, ${starAlpha})`);
      glow.addColorStop(0.3, `rgba(212, 194, 255, ${starAlpha * 0.45})`);
      glow.addColorStop(1, 'rgba(212, 194, 255, 0)');

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 48 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Лучики звезды
      ctx.strokeStyle = `rgba(255, 252, 238, ${starAlpha * pulse})`;
      ctx.lineWidth = 1.4;
      const arm = 11 * pulse;
      ctx.beginPath();
      ctx.moveTo(cx - arm, cy);
      ctx.lineTo(cx + arm, cy);
      ctx.moveTo(cx, cy - arm);
      ctx.lineTo(cx, cy + arm);
      ctx.stroke();

      // Ядро звезды
      ctx.fillStyle = `rgba(255, 255, 255, ${starAlpha})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* =========================================================
     5. ГЛАВНЫЙ ЦИКЛ АНИМАЦИИ
  ========================================================= */
  let lastTime = performance.now();
  let shootingTimer = 3.5;

  function animate(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const time = now / 1000;

    // Обновление физики и плавных переходов
    if (state.walkTimer > 0) {
      state.walkTimer -= dt;
      if (state.walkTimer <= 0) {
        state.isWalking = false;
      }
    }

    state.worldScroll += (state.targetScroll - state.worldScroll) * Math.min(1, dt * 3.2);
    state.characterXRatio += (state.targetCharXRatio - state.characterXRatio) * Math.min(1, dt * 2.5);
    state.moonScale += (state.targetMoonScale - state.moonScale) * Math.min(1, dt * 2.0);
    state.moonYRatio += (state.targetMoonYRatio - state.moonYRatio) * Math.min(1, dt * 2.0);

    if (state.isEnding) {
      state.endingDarkness = Math.min(1, state.endingDarkness + dt * 0.42);
    }

    shootingTimer -= dt;
    if (shootingTimer <= 0) {
      spawnShootingStar();
      shootingTimer = 5 + Math.random() * 6;
    }

    // Отрисовка всех слоев с эффектом параллакса
    drawSky();
    drawStars(time);
    drawShootingStars(dt);
    drawMoon();
    drawClouds(dt);

    // Дальние и ближние горы (параллакс)
    drawMountains(0.14, 0.72, '#1d1642', 36);
    drawMountains(0.32, 0.78, '#171236', 24);

    drawForegroundGround(time);
    drawCharacter(time);
    drawFireflies(time, dt);
    drawEndingOverlay(time);

    requestAnimationFrame(animate);
  }

  requestAnimationFrame(animate);
})();