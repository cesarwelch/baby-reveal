(() => {
  const config = window.REVEAL_CONFIG || {};
  const giftsConfig = window.GIFTS_CONFIG || {};
  const elements = {
    body: document.body,
    panel: document.querySelector('.reveal-panel'),
    title: document.querySelector('#result-title'),
    subtitle: document.querySelector('#result-subtitle'),
    days: document.querySelector('#days'), hours: document.querySelector('#hours'),
    minutes: document.querySelector('#minutes'), seconds: document.querySelector('#seconds'),
    secondHand: document.querySelector('.hand-second'), minuteHand: document.querySelector('.hand-minute'), hourHand: document.querySelector('.hand-hour'),
    restart: document.querySelector('#restart'), canvas: document.querySelector('#celebration-canvas'),
    registryLink: document.querySelector('#registry-link'),
    bankName: document.querySelector('#bank-name'),
    bankAccountName: document.querySelector('#bank-account-name'),
    bankAccountNumber: document.querySelector('#bank-account-number'),
    bankAccountType: document.querySelector('#bank-account-type'),
    bankNote: document.querySelector('#bank-note'),
    giftsToggle: document.querySelector('#gifts-toggle'),
    giftsPanel: document.querySelector('#gifts-panel')
  };
  const voteConfig = window.VOTE_CONFIG;
  const isDemoVotes = Boolean(voteConfig?.mode === 'demo');
  const voteStorageKey = isDemoVotes ? 'baby-reveal-demo-vote' : 'baby-reveal-vote';
  const voteElements = voteConfig ? {
    section: document.querySelector('#vote-section'), buttons: document.querySelectorAll('[data-vote]'),
    status: document.querySelector('#vote-status'), results: document.querySelector('#vote-results'),
    boyCount: document.querySelector('#boy-count'), girlCount: document.querySelector('#girl-count'),
    boyIcons: document.querySelector('#boy-icons'), girlIcons: document.querySelector('#girl-icons'),
    boyMeter: document.querySelector('#boy-meter'), girlMeter: document.querySelector('#girl-meter'),
    boyPercent: document.querySelector('#boy-percent'), girlPercent: document.querySelector('#girl-percent')
  } : null;
  if (!elements.panel) return;
  const pad = value => String(Math.max(0, value)).padStart(2, '0');
  let targetTime;
  let timer;
  let revealed = false;
  let preludeActive = false;
  let celebrationFrame = 0;
  let celebrationPieces = [];
  let fireworks = [];
  let celebrationMode = null;
  let animationId = 0;
  let nextFireworkAt = 0;
  let demoVotes = {
    boy: voteConfig?.seed?.boy ?? 12,
    girl: voteConfig?.seed?.girl ?? 15
  };

  function getTargetTime() {
    if (config.mode === 'demo') return Date.now() + (config.demoDurationMs || 10000);
    // La página real usará un instante ISO convertido previamente desde America/Tegucigalpa.
    return new Date(config.targetTime).getTime();
  }

  function applyCopy() {
    if (elements.title && config.title) elements.title.textContent = config.title;
    if (elements.subtitle && config.subtitle) elements.subtitle.textContent = config.subtitle;
  }

  function applyGifts() {
    const hasRegistry = Boolean(giftsConfig.registryUrl);
    if (elements.registryLink) {
      if (hasRegistry) {
        elements.registryLink.href = giftsConfig.registryUrl;
        elements.registryLink.textContent = giftsConfig.registryLabel || 'Abrir registro de regalos';
        elements.registryLink.classList.remove('is-pending');
        elements.registryLink.removeAttribute('aria-disabled');
        elements.registryLink.target = '_blank';
        elements.registryLink.rel = 'noopener noreferrer';
      } else {
        elements.registryLink.href = '#';
        elements.registryLink.textContent = giftsConfig.pendingLabel || 'Registro · próximamente';
        elements.registryLink.classList.add('is-pending');
        elements.registryLink.setAttribute('aria-disabled', 'true');
        elements.registryLink.removeAttribute('target');
        elements.registryLink.removeAttribute('rel');
      }
    }
    if (elements.bankName) elements.bankName.textContent = giftsConfig.bankName || 'Por confirmar';
    if (elements.bankAccountName) elements.bankAccountName.textContent = giftsConfig.accountName || 'Por confirmar';
    if (elements.bankAccountNumber) elements.bankAccountNumber.textContent = giftsConfig.accountNumber || 'Por confirmar';
    if (elements.bankAccountType) elements.bankAccountType.textContent = giftsConfig.accountType || 'Por confirmar';
    if (elements.bankNote) elements.bankNote.textContent = giftsConfig.note || '';
  }

  function renderClock() {
    const now = new Date();
    const second = now.getSeconds() + now.getMilliseconds() / 1000;
    const minute = now.getMinutes() + second / 60;
    const hour = (now.getHours() % 12) + minute / 60;
    elements.secondHand.style.transform = `rotate(${second * 6}deg)`;
    elements.minuteHand.style.transform = `rotate(${minute * 6}deg)`;
    elements.hourHand.style.transform = `rotate(${hour * 30}deg)`;
  }

  function tick() {
    const remaining = Math.max(0, targetTime - Date.now());
    const totalSeconds = Math.ceil(remaining / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    elements.days.textContent = pad(days); elements.hours.textContent = pad(hours);
    elements.minutes.textContent = pad(minutes); elements.seconds.textContent = pad(seconds);
    const inFinalSeconds = totalSeconds <= 10 && totalSeconds > 0;
    elements.body.classList.toggle('final-seconds', inFinalSeconds);
    if (inFinalSeconds && !preludeActive && !revealed) startPrelude();
    if ((!inFinalSeconds || revealed) && preludeActive && celebrationMode === 'prelude') stopCelebration();
    if (voteElements?.section && !remaining) {
      voteElements.section.classList.add('voting-closed');
      voteElements.status.textContent = 'Los votos están cerrados. La sorpresa está por llegar.';
      voteElements.buttons.forEach(button => { button.disabled = true; });
    }
    renderClock();
    if (!remaining && !revealed) reveal();
  }

  function renderVotes(data) {
    if (!voteElements || !data) return;
    const boy = data.boy || 0;
    const girl = data.girl || 0;
    const total = boy + girl;
    const boyShare = total ? Math.round((boy / total) * 100) : 50;
    const girlShare = total ? 100 - boyShare : 50;
    voteElements.boyCount.textContent = boy;
    voteElements.girlCount.textContent = girl;
    if (voteElements.boyMeter) voteElements.boyMeter.style.width = `${boyShare}%`;
    if (voteElements.girlMeter) voteElements.girlMeter.style.width = `${girlShare}%`;
    if (voteElements.boyPercent) voteElements.boyPercent.textContent = `${boyShare}%`;
    if (voteElements.girlPercent) voteElements.girlPercent.textContent = `${girlShare}%`;
    renderVoteIcons(voteElements.boyIcons, boy, 'tie');
    renderVoteIcons(voteElements.girlIcons, girl, 'dress');
    voteElements.results.hidden = false;
    const storedVote = localStorage.getItem(voteStorageKey);
    if (storedVote) {
      voteElements.status.textContent = isDemoVotes
        ? 'Tu voto de demo quedó guardado. ¡Gracias!'
        : 'Tu voto quedó guardado. ¡Gracias!';
      voteElements.buttons.forEach(button => { button.disabled = true; button.classList.toggle('is-selected', button.dataset.vote === storedVote); });
    } else {
      voteElements.status.textContent = isDemoVotes
        ? 'Demo: los totales son de ejemplo y no afectan la página real.'
        : 'Los resultados se actualizan en vivo.';
    }
  }

  function renderVoteIcons(container, count, type) {
    if (!container) return;
    const tones = type === 'tie' ? ['#72b6f2', '#4f91df', '#8bcaf8', '#377ac7', '#a1d8fb'] : ['#efa1be', '#dd719c', '#f5b6cc', '#c95587', '#f8c7d8'];
    const visibleCount = Math.min(count, 24);
    container.replaceChildren();
    for (let index = 0; index < visibleCount; index++) {
      const icon = document.createElement('span');
      icon.className = `vote-icon ${type}`;
      icon.style.setProperty('--vote-color', tones[Math.floor(Math.random() * tones.length)]);
      icon.setAttribute('title', type === 'tie' ? 'Voto Baby Boy' : 'Voto Baby Girl');
      icon.innerHTML = type === 'tie'
        ? '<svg viewBox="0 0 20 30" aria-hidden="true"><path d="M4 1h12l-2.2 7.1 2.7 7.4L10 29 3.5 15.5l2.7-7.4z"/><path class="icon-shine" d="M5.7 2.6h8.6l-1 3.1H6.7z"/></svg>'
        : '<svg viewBox="0 0 22 30" aria-hidden="true"><path d="M6 1c.4 3.3 1.8 5.1 5 5.1S15.6 4.3 16 1l3.3 3.1-1.4 8.2L21 27.5c-5.9 2-14.1 2-20 0l3.2-15.2-1.5-8.2z"/><path class="icon-shine" d="M7.1 10.2c2.5 1.6 5.3 1.6 7.8 0l1.4 13.5c-3.3 1-7.3 1-10.6 0z"/></svg>';
      container.append(icon);
    }
    if (count > visibleCount) {
      const more = document.createElement('span');
      more.className = 'more-votes';
      more.textContent = `+${count - visibleCount}`;
      container.append(more);
    }
  }

  function requestVotes(vote) {
    if (!voteConfig || !voteElements) return;
    if (isDemoVotes) {
      if (vote === 'boy') demoVotes.boy += 1;
      if (vote === 'girl') demoVotes.girl += 1;
      renderVotes({ ...demoVotes });
      return;
    }
    const params = new URLSearchParams();
    if (vote) params.set('vote', vote);
    fetch(`${voteConfig.endpoint}?${params}`, { cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('Vote endpoint unavailable');
        return response.json();
      })
      .then(renderVotes)
      .catch(() => {
      voteElements.status.textContent = 'No pudimos cargar los votos. Intenta de nuevo.';
      });
  }

  function resetDemoVoting() {
    if (!voteElements || !isDemoVotes) return;
    localStorage.removeItem(voteStorageKey);
    demoVotes = {
      boy: voteConfig?.seed?.boy ?? 12,
      girl: voteConfig?.seed?.girl ?? 15
    };
    voteElements.section?.classList.remove('voting-closed');
    voteElements.buttons.forEach(button => {
      button.disabled = false;
      button.classList.remove('is-selected');
    });
    renderVotes({ ...demoVotes });
  }

  function setupVoting() {
    if (!voteElements) return;
    voteElements.buttons.forEach(button => button.addEventListener('click', () => {
      if (localStorage.getItem(voteStorageKey)) return;
      const vote = button.dataset.vote;
      localStorage.setItem(voteStorageKey, vote);
      voteElements.status.textContent = 'Guardando tu voto…';
      voteElements.buttons.forEach(item => { item.disabled = true; });
      requestVotes(vote);
    }));
    if (isDemoVotes) renderVotes({ ...demoVotes });
    else requestVotes();
  }

  function celebrationColors() {
    return config.result === 'boy'
      ? ['#75b9ff', '#4f91df', '#234a9f', '#ffffff', '#f7d36c', '#a8d8ff']
      : ['#f7a9c5', '#ef9cbb', '#d95991', '#ffffff', '#f7d36c', '#ffd0e0'];
  }

  function prepareCanvas() {
    const canvas = elements.canvas;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    canvas.width = innerWidth * devicePixelRatio;
    canvas.height = innerHeight * devicePixelRatio;
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    return ctx;
  }

  function makePieces(count, colors, distribution) {
    return Array.from({ length: count }, (_, index) => {
      // Prelude: stagger pieces above the viewport so confetti eases in from the top.
      const cascadeY = -20 - (index / count) * innerHeight * 1.15 - Math.random() * 50;
      return {
        x: Math.random() * innerWidth,
        y: distribution === 'cascade' ? cascadeY : -30 - Math.random() * innerHeight * 0.45,
        r: 2.5 + Math.random() * 5,
        c: colors[Math.floor(Math.random() * colors.length)],
        v: 1.4 + Math.random() * 4.2,
        w: (Math.random() - 0.5) * 2.2,
        life: 40 + Math.random() * 80
      };
    });
  }

  function makeFirework(colors) {
    const x = innerWidth * (0.12 + Math.random() * 0.76);
    const targetY = innerHeight * (0.14 + Math.random() * 0.38);
    return {
      phase: 'rocket',
      x,
      y: innerHeight + 12,
      targetY,
      vx: (Math.random() - 0.5) * 1.8,
      vy: -(8.5 + Math.random() * 4.2),
      color: colors[Math.floor(Math.random() * colors.length)],
      trail: [],
      sparks: [],
      flash: 0,
      life: 0
    };
  }

  function explodeFirework(firework, colors) {
    const sparkCount = 70 + Math.floor(Math.random() * 40);
    firework.phase = 'burst';
    firework.flash = 1;
    firework.life = 90 + Math.floor(Math.random() * 30);
    firework.sparks = Array.from({ length: sparkCount }, (_, index) => {
      const angle = (Math.PI * 2 * index) / sparkCount + Math.random() * 0.18;
      const speed = 2.4 + Math.random() * 6.2;
      return {
        x: firework.x,
        y: firework.y,
        px: firework.x,
        py: firework.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.6 + Math.random() * 2.4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1
      };
    });
  }

  function stopCelebration() {
    preludeActive = false;
    celebrationMode = null;
    celebrationPieces = [];
    fireworks = [];
    nextFireworkAt = 0;
    cancelAnimationFrame(animationId);
    const canvas = elements.canvas;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, innerWidth, innerHeight);
    }
  }

  function drawConfetti(ctx) {
    celebrationPieces.forEach(p => {
      p.y += p.v;
      p.x += p.w;
      if (celebrationMode === 'prelude') {
        // Only recycle once a piece leaves the bottom — never despawn mid-screen.
        if (p.y > innerHeight + 24) {
          p.x = Math.random() * innerWidth;
          p.y = -20 - Math.random() * 90;
          p.v = 1.4 + Math.random() * 4.2;
          p.w = (Math.random() - 0.5) * 2.2;
        }
        // Wrap horizontally so side drift doesn't thin the rain.
        if (p.x < -20) p.x = innerWidth + 20;
        if (p.x > innerWidth + 20) p.x = -20;
      }
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.translate(p.x, p.y);
      ctx.rotate(celebrationFrame * 0.03 + p.x * 0.01);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    });
  }

  function drawFireworks(ctx, colors) {
    if (celebrationMode === 'finale' && celebrationFrame >= nextFireworkAt && celebrationFrame < 220) {
      fireworks.push(makeFirework(colors));
      if (Math.random() > 0.45) fireworks.push(makeFirework(colors));
      nextFireworkAt = celebrationFrame + 10 + Math.floor(Math.random() * 12);
    }

    fireworks = fireworks.filter(firework => {
      if (firework.phase === 'rocket') {
        firework.trail.push({ x: firework.x, y: firework.y, alpha: 0.85 });
        if (firework.trail.length > 14) firework.trail.shift();
        firework.x += firework.vx;
        firework.y += firework.vy;
        firework.vy += 0.09;

        firework.trail.forEach((dot, index) => {
          ctx.beginPath();
          ctx.fillStyle = firework.color;
          ctx.globalAlpha = (dot.alpha * (index + 1)) / firework.trail.length;
          ctx.arc(dot.x, dot.y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.beginPath();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fff7d1';
        ctx.arc(firework.x, firework.y, 3.2, 0, Math.PI * 2);
        ctx.fill();

        if (firework.y <= firework.targetY || firework.vy >= -1.1) {
          explodeFirework(firework, colors);
        }
        return true;
      }

      firework.life -= 1;
      if (firework.flash > 0) {
        ctx.beginPath();
        ctx.globalAlpha = firework.flash * 0.55;
        ctx.fillStyle = '#fff';
        ctx.arc(firework.x, firework.y, 18 + (1 - firework.flash) * 28, 0, Math.PI * 2);
        ctx.fill();
        firework.flash = Math.max(0, firework.flash - 0.08);
      }

      firework.sparks.forEach(spark => {
        spark.px = spark.x;
        spark.py = spark.y;
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vy += 0.04;
        spark.vx *= 0.986;
        spark.alpha = Math.max(0, firework.life / 90);

        ctx.beginPath();
        ctx.strokeStyle = spark.color;
        ctx.globalAlpha = spark.alpha;
        ctx.lineWidth = spark.r;
        ctx.lineCap = 'round';
        ctx.moveTo(spark.px, spark.py);
        ctx.lineTo(spark.x, spark.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.globalAlpha = spark.alpha * 0.75;
        ctx.fillStyle = '#fff';
        ctx.arc(spark.x, spark.y, Math.max(1.2, spark.r * 0.55), 0, Math.PI * 2);
        ctx.fill();
      });
      return firework.life > 0;
    });
    ctx.globalAlpha = 1;
  }

  function drawCelebration(ctx) {
    const colors = celebrationColors();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    // Soft trails for fireworks look better with lighter blend.
    if (celebrationMode === 'finale') {
      ctx.globalCompositeOperation = 'lighter';
      drawFireworks(ctx, colors);
      ctx.globalCompositeOperation = 'source-over';
    }

    drawConfetti(ctx);
    celebrationFrame += 1;

    const finaleDone = celebrationMode === 'finale'
      && celebrationFrame > 320
      && fireworks.length === 0;

    if (finaleDone) {
      stopCelebration();
      return;
    }
    animationId = requestAnimationFrame(() => drawCelebration(ctx));
  }

  function startPrelude() {
    const ctx = prepareCanvas();
    if (!ctx) return;
    // Stronger colors so confetti stays visible across the full ivory landing page.
    const colors = ['#d5a83d', '#efb3c8', '#7eb8ef', '#e8c56d', '#d66a95', '#4f91df', '#f0c45c'];
    preludeActive = true;
    celebrationMode = 'prelude';
    celebrationFrame = 0;
    fireworks = [];
    celebrationPieces = makePieces(180, colors, 'cascade');
    cancelAnimationFrame(animationId);
    drawCelebration(ctx);
  }

  function launchCelebration() {
    const ctx = prepareCanvas();
    if (!ctx) return;
    const colors = celebrationColors();
    preludeActive = false;
    celebrationMode = 'finale';
    celebrationFrame = 0;
    nextFireworkAt = 0;
    fireworks = [makeFirework(colors), makeFirework(colors), makeFirework(colors)];
    celebrationPieces = makePieces(170, colors, 'top');
    cancelAnimationFrame(animationId);
    drawCelebration(ctx);
  }

  function reveal() {
    revealed = true;
    clearInterval(timer);
    stopCelebration();
    applyCopy();
    elements.body.classList.remove('reveal-settled');
    elements.body.classList.add('revealed', config.result === 'boy' ? 'is-boy' : 'is-girl');
    elements.panel.setAttribute('aria-hidden', 'false');
    const settle = () => {
      elements.body.classList.add('reveal-settled');
      elements.panel.removeEventListener('transitionend', settle);
    };
    elements.panel.addEventListener('transitionend', settle);
    window.setTimeout(settle, 1400);
    launchCelebration();
  }

  function setGiftsOpen(open) {
    if (!elements.giftsToggle || !elements.giftsPanel) return;
    elements.giftsToggle.setAttribute('aria-expanded', String(open));
    elements.giftsPanel.classList.toggle('is-open', open);
    elements.giftsPanel.setAttribute('aria-hidden', String(!open));
  }

  function setupGiftsToggle() {
    if (!elements.giftsToggle || !elements.giftsPanel) return;
    const wrap = elements.giftsToggle.closest('.gifts-wrap');
    elements.giftsPanel.setAttribute('aria-hidden', 'true');
    elements.giftsToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const open = elements.giftsToggle.getAttribute('aria-expanded') === 'true';
      setGiftsOpen(!open);
    });
    document.addEventListener('click', (event) => {
      if (!wrap || !wrap.contains(event.target)) setGiftsOpen(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setGiftsOpen(false);
    });
  }

  function start() {
    revealed = false;
    stopCelebration();
    elements.body.classList.remove('revealed', 'reveal-settled', 'is-boy', 'is-girl', 'final-seconds');
    elements.panel.setAttribute('aria-hidden', 'true');
    setGiftsOpen(false);
    applyCopy();
    resetDemoVoting();
    targetTime = getTargetTime();
    clearInterval(timer); tick(); timer = setInterval(tick, 100);
  }

  applyCopy();
  applyGifts();
  setupGiftsToggle();
  elements.restart?.addEventListener('click', start);
  window.addEventListener('resize', () => {
    if (celebrationMode === 'finale') launchCelebration();
    else if (celebrationMode === 'prelude') startPrelude();
  });
  setupVoting();
  start();
})();
