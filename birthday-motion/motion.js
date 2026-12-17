(() => {
  const { gsap, Lenis, SplitText: GSAPSplitText } = window;
  if (!gsap || !Lenis || !GSAPSplitText) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const scrollPanel = document.getElementById('scroll-sections');
  const photoLightbox = document.getElementById('photo-lightbox');
  const photoLightboxImg = document.getElementById('photo-lightbox-img');
  const name = document.querySelector('.hero-name');
  let lenis;
  let chapterEntrance;
  let lightboxTween;
  let isClosingLightbox = false;
  let greetingPlayed = false;

  gsap.registerPlugin(GSAPSplitText);
  gsap.ticker.lagSmoothing(0);

  // === Lilac Arbor Falling Petals (2D Canvas) with battery-safe RAF lifecycle ===
  const petalsCanvas = document.getElementById('petals');
  const goBtn = document.getElementById('go');
  const petalCtx = petalsCanvas ? petalsCanvas.getContext('2d') : null;

  const PALETTES = [
    ['#c93a7c', '#ffc2de'],
    ['#d8466e', '#ffd0d9'],
    ['#7c4ad0', '#e0cbff'],
    ['#e2804a', '#ffdcb4'],
    ['#b0378f', '#ffb3e0']
  ];
  const BLURS = [0, 1.5, 4, 8];
  const SPRITE_BASE = 64;
  const SPRITE_PAD = 20;
  const SPRITE_FULL = SPRITE_BASE + SPRITE_PAD * 2;
  let spriteBank = null;

  function buildPetalSprites() {
    if (spriteBank) return spriteBank;
    spriteBank = PALETTES.map(([deep, light]) =>
      BLURS.map((blur) => {
        const off = document.createElement('canvas');
        off.width = SPRITE_FULL;
        off.height = SPRITE_FULL;
        const c = off.getContext('2d');
        const cx = SPRITE_FULL / 2;
        const cy = SPRITE_FULL / 2;
        const s = SPRITE_BASE;

        c.save();
        c.translate(cx, cy);
        if (blur > 0) c.filter = `blur(${blur}px)`;

        const grad = c.createLinearGradient(0, -s * 0.45, 0, s * 0.48);
        grad.addColorStop(0, light);
        grad.addColorStop(1, deep);
        c.fillStyle = grad;

        c.beginPath();
        c.moveTo(0, s * 0.46);
        c.bezierCurveTo(-s * 0.36, s * 0.28, -s * 0.42, -s * 0.24, -s * 0.04, -s * 0.44);
        c.lineTo(0, -s * 0.38);
        c.lineTo(s * 0.04, -s * 0.44);
        c.bezierCurveTo(s * 0.42, -s * 0.24, s * 0.36, s * 0.28, 0, s * 0.46);
        c.closePath();
        c.fill();
        c.restore();

        return off;
      })
    );
    return spriteBank;
  }

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let petals = [];
  let pointerX = 0.5;
  let pointerY = 0.5;
  let smoothX = 0.5;
  let smoothY = 0.5;
  let gustTarget = 0;
  let gust = 0;
  let layerAlpha = 0;
  let lastPetalTime = 0;
  let petalRaf = 0;

  function spawnPetal(above) {
    const z = Math.random();
    const size = 9 + z * z * 44;
    const blurIdx = z > 0.88 ? 3 : z > 0.72 ? 2 : z < 0.12 ? 1 : 0;
    return {
      x: Math.random() * viewW,
      y: above ? -(60 + Math.random() * 270) : Math.random() * (viewH + 120) - 60,
      vx: 0,
      vy: 0,
      z,
      size,
      speed: 18 + z * 46 + Math.random() * 10,
      swayAmp: 14 + Math.random() * 30,
      swayFreq: 0.5 + Math.random() * 0.9,
      swayPhase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.6,
      flip: Math.random() * Math.PI * 2,
      flipSpeed: 1.2 + Math.random() * 2.2,
      paletteIdx: Math.floor(Math.random() * PALETTES.length),
      blurIdx
    };
  }

  function resizePetals() {
    if (!petalsCanvas || !petalCtx) return;
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    petalsCanvas.width = Math.round(viewW * dpr);
    petalsCanvas.height = Math.round(viewH * dpr);
    petalCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.max(30, Math.min(80, Math.round((viewW * viewH) / 18000)));
    while (petals.length < targetCount) petals.push(spawnPetal(false));
    if (petals.length > targetCount) petals.length = targetCount;
  }

  function stopPetals(clear = false) {
    if (petalRaf) {
      cancelAnimationFrame(petalRaf);
      petalRaf = 0;
    }
    lastPetalTime = 0;
    if (clear && petalCtx) petalCtx.clearRect(0, 0, viewW, viewH);
  }

  function startPetals() {
    if (!petalCtx || document.hidden || motion.matches || petalRaf) return;
    lastPetalTime = 0;
    petalRaf = requestAnimationFrame(stepPetals);
  }

  function stepPetals(now) {
    petalRaf = 0;
    if (!petalCtx || document.hidden || motion.matches) {
      if (motion.matches && petalCtx) petalCtx.clearRect(0, 0, viewW, viewH);
      return;
    }
    petalRaf = requestAnimationFrame(stepPetals);

    const dt = Math.min(0.05, lastPetalTime ? (now - lastPetalTime) / 1000 : 0.016);
    lastPetalTime = now;

    const onHome = document.body.dataset.activeTab === 'birthday-ui';
    const targetAlpha = onHome ? 1 : 0.62;
    layerAlpha += (targetAlpha - layerAlpha) * Math.min(1, dt * 1.2);
    gust += (gustTarget - gust) * Math.min(1, dt * 2.5);
    smoothX += (pointerX - smoothX) * Math.min(1, dt * 3);
    smoothY += (pointerY - smoothY) * Math.min(1, dt * 3);

    petalCtx.clearRect(0, 0, viewW, viewH);
    const bank = buildPetalSprites();
    const timeSec = now * 0.001;
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;

    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.y += p.speed * (1 + gust * 0.6) * dt;
      p.rot += p.spin * dt;
      p.flip += p.flipSpeed * dt;

      if (gust > 0.01) {
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx += (dx / dist) * 260 * (0.35 + p.z) * gust * dt;
        p.vy += (dy / dist) * 160 * (0.35 + p.z) * gust * dt;
      }
      p.vx *= Math.exp(-3.2 * dt);
      p.vy *= Math.exp(-3.2 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const swayX = Math.sin(timeSec * p.swayFreq + p.swayPhase) * p.swayAmp;
      const repelX = -(smoothX - 0.5) * 60 * (0.2 + p.z);
      const repelY = -(smoothY - 0.5) * 34 * (0.2 + p.z);
      const drawX = p.x + swayX + repelX;
      const drawY = p.y + repelY;

      if (drawY > viewH + 90 || drawX < -140 || drawX > viewW + 140) {
        petals[i] = spawnPetal(true);
        continue;
      }

      const cosF = Math.abs(Math.cos(p.flip));
      const scaleX = 0.25 + 0.75 * cosF;
      const alpha = layerAlpha * (0.6 + p.z * 0.4) * (0.55 + 0.45 * cosF);
      if (alpha < 0.01) continue;

      const sprite = bank[p.paletteIdx][p.blurIdx];
      const drawScale = p.size / SPRITE_BASE;
      const fullDraw = SPRITE_FULL * drawScale;

      petalCtx.save();
      petalCtx.globalAlpha = alpha;
      petalCtx.translate(drawX, drawY);
      petalCtx.rotate(p.rot);
      petalCtx.scale(scaleX, 1);
      petalCtx.drawImage(sprite, -fullDraw * 0.5, -fullDraw * 0.5, fullDraw, fullDraw);
      petalCtx.restore();
    }
  }

  if (petalsCanvas && petalCtx) {
    resizePetals();
    window.addEventListener('resize', resizePetals, { passive: true });
    window.addEventListener('pointermove', (e) => {
      pointerX = e.clientX / (window.innerWidth || 1);
      pointerY = e.clientY / (window.innerHeight || 1);
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopPetals(false);
      else startPetals();
    });
    startPetals();
  }

  // === #go Dispersal & Chapter Entry ===
  if (goBtn) {
    const startDispersal = () => {
      gustTarget = 1;
      window.__valley?.startHoverTransition?.();
    };
    const stopDispersal = () => {
      gustTarget = 0;
      window.__valley?.stopHoverTransition?.();
    };
    goBtn.addEventListener('pointerenter', startDispersal);
    goBtn.addEventListener('pointerleave', stopDispersal);
    goBtn.addEventListener('blur', stopDispersal);
    goBtn.addEventListener('click', () => {
      stopDispersal();
      if (typeof window.__activateBirthdayTab === 'function') {
        window.__activateBirthdayTab('person-zubair', { updateHash: true, focusHeading: true });
      } else {
        document.querySelector('.nav-pill[data-section="person-zubair"]')?.click();
      }
    });
  }

  // === Magnetic Micro-Pull on #go (desktop pointer-fine only) ===
  gsap.matchMedia().add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
    if (!goBtn) return;
    const qx = gsap.quickTo(goBtn, 'x', { duration: 0.28, ease: 'power3.out' });
    const qy = gsap.quickTo(goBtn, 'y', { duration: 0.28, ease: 'power3.out' });
    const onMove = (e) => {
      const r = goBtn.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width * 0.5)) / (r.width * 0.5);
      const ny = (e.clientY - (r.top + r.height * 0.5)) / (r.height * 0.5);
      qx(Math.max(-1, Math.min(1, nx)) * 5);
      qy(Math.max(-1, Math.min(1, ny)) * 5);
    };
    const reset = () => { qx(0); qy(0); };
    goBtn.addEventListener('pointermove', onMove);
    goBtn.addEventListener('pointerleave', reset);
    goBtn.addEventListener('click', reset);
    return () => {
      goBtn.removeEventListener('pointermove', onMove);
      goBtn.removeEventListener('pointerleave', reset);
      goBtn.removeEventListener('click', reset);
      gsap.set(goBtn, { clearProps: 'x,y' });
    };
  });

  function tick(time) {
    lenis?.raf(time * 1000);
  }

  function syncTab({ viaKeyboard = false, direction = 1 } = {}) {
    const tab = document.querySelector('[role="tabpanel"].is-active-tab');
    const home = !tab || tab.id === 'birthday-ui';

    if (motion.matches) stopPetals(true);
    else startPetals();

    chapterEntrance?.kill?.();
    chapterEntrance?.revert?.();
    chapterEntrance = undefined;

    if (home || motion.matches) {
      if (lenis) {
        gsap.ticker.remove(tick);
        lenis.destroy();
        lenis = undefined;
      }
    } else {
      if (!lenis) {
        lenis = new Lenis({
          wrapper: scrollPanel,
          content: document.getElementById('chapter-content'),
          autoRaf: false,
          smoothWheel: true,
          lerp: 0.12,
          wheelMultiplier: 0.95
        });
        gsap.ticker.add(tick);
      } else {
        lenis.reset();
      }
      lenis.resize();
      lenis.scrollTo(0, { immediate: true });
    }

    if (!motion.matches && !home && !viaKeyboard && tab) {
      // Subtle page-turn petal breeze
      gust = Math.max(gust, 0.28);

      chapterEntrance = gsap.context(() => {
        const tl = gsap.timeline();
        const textTargets = tab.querySelectorAll('.section-header, .panel-letter');
        const frame = tab.querySelector('.keepsake-frame');
        const placedImg = tab.querySelector('.keepsake-frame.has-photo img');
        const driveBtn = tab.querySelector('.drive-link-btn');

        if (textTargets.length) {
          tl.fromTo(textTargets,
            { x: direction * 16, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.34, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity' },
            0
          );
        }

        if (driveBtn) {
          tl.fromTo(driveBtn,
            { y: 12, scale: 0.96, opacity: 0 },
            { y: 0, scale: 1, opacity: 1, duration: 0.38, ease: 'power3.out', clearProps: 'transform,opacity' },
            0.02
          );
        }

        if (frame) {
          tl.fromTo(frame,
            { clipPath: 'inset(0% 0% 12% 0% round 12px)', opacity: 0 },
            { clipPath: 'inset(0% 0% 0% 0% round 12px)', opacity: 1, duration: 0.42, ease: 'power3.out', clearProps: 'clipPath,opacity' },
            0.02
          );
        }
        if (placedImg) {
          tl.fromTo(placedImg,
            { scale: 1.04 },
            { scale: 1, duration: 0.48, ease: 'power3.out', clearProps: 'transform' },
            0.02
          );
        }
      }, tab);
    }
  }

  function playGreeting() {
    if (greetingPlayed || motion.matches || !name) return;
    greetingPlayed = true;
    const split = GSAPSplitText.create(name, {
      type: 'chars',
      mask: 'chars',
      charsClass: 'greeting-character'
    });
    gsap.fromTo(split.chars, { yPercent: 95, opacity: 0 }, {
      yPercent: 0,
      opacity: 1,
      duration: 0.8,
      stagger: 0.046,
      ease: 'power3.out',
      onComplete: () => split.revert()
    });
    gsap.from('.hero-lead', {
      opacity: 0,
      y: 12,
      duration: 0.6,
      ease: 'power3.out',
      clearProps: 'transform,opacity'
    });
  }

  function onTabChange(event) {
    const viaKeyboard = Boolean(event?.detail?.viaKeyboard);
    const direction = event?.detail?.direction || 1;
    syncTab({ viaKeyboard, direction });
    if (document.body.dataset.activeTab === 'birthday-ui') playGreeting();
  }

  // === FLIP-Style Photo Lightbox GSAP Enter/Exit ===
  document.addEventListener('birthday:lightboxopen', (event) => {
    isClosingLightbox = false;
    lenis?.stop();
    if (motion.matches || !photoLightbox || !photoLightboxImg) return;
    const sourceEl = event?.detail?.sourceEl;
    lightboxTween?.kill();
    requestAnimationFrame(() => {
      const targetRect = photoLightboxImg.getBoundingClientRect();
      if (sourceEl && targetRect.width > 0 && targetRect.height > 0) {
        const srcRect = sourceEl.getBoundingClientRect();
        const dx = (srcRect.left + srcRect.width * 0.5) - (targetRect.left + targetRect.width * 0.5);
        const dy = (srcRect.top + srcRect.height * 0.5) - (targetRect.top + targetRect.height * 0.5);
        const scale = Math.max(0.35, Math.min(1, srcRect.width / targetRect.width));
        lightboxTween = gsap.fromTo(photoLightboxImg,
          { x: dx, y: dy, scale, opacity: 0.6 },
          { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.28, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      } else {
        lightboxTween = gsap.fromTo(photoLightboxImg,
          { scale: 0.94, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.24, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      }
    });
  });

  window.__animateClosePhotoLightbox = (done) => {
    if (isClosingLightbox) {
      isClosingLightbox = false;
      lightboxTween?.kill();
      if (photoLightboxImg) gsap.set(photoLightboxImg, { clearProps: 'transform,opacity' });
      done();
      return;
    }
    if (motion.matches || !photoLightbox || !photoLightbox.open || !photoLightboxImg) {
      done();
      return;
    }
    isClosingLightbox = true;
    lightboxTween?.kill();
    lightboxTween = gsap.to(photoLightboxImg, {
      opacity: 0,
      scale: 0.96,
      duration: 0.16,
      ease: 'power2.out',
      onComplete: () => {
        isClosingLightbox = false;
        gsap.set(photoLightboxImg, { clearProps: 'transform,opacity' });
        done();
      }
    });
  };

  document.addEventListener('birthday:lightboxclose', () => {
    isClosingLightbox = false;
    lightboxTween?.kill();
    lenis?.start();
  });

  // === Interruptible GSAP Measured-Height Letter Expand & Collapse ===
  window.__animateLetterToggle = (body, willExpand, onAfterChange = () => {}) => {
    if (!body) return;
    const btn = body.closest('.panel-letter')?.querySelector('.letter-toggle-btn');
    gsap.killTweensOf(body);

    if (btn && !motion.matches) {
      gsap.killTweensOf(btn);
      gsap.fromTo(btn,
        { opacity: 0.72 },
        { opacity: 1, duration: 0.2, ease: 'power2.out', clearProps: 'opacity' }
      );
    }

    if (motion.matches) {
      body.classList.toggle('is-collapsed', !willExpand);
      gsap.set(body, { clearProps: 'height,opacity,overflow' });
      onAfterChange();
      requestAnimationFrame(() => lenis?.resize());
      return;
    }

    if (willExpand) {
      const startH = body.clientHeight;
      body.classList.remove('is-collapsed');
      gsap.set(body, { clearProps: 'height' });
      const targetH = body.scrollHeight;
      onAfterChange();
      gsap.fromTo(body,
        { height: startH, opacity: 0.82, overflow: 'hidden' },
        {
          height: targetH,
          opacity: 1,
          duration: 0.28,
          ease: 'power3.out',
          clearProps: 'height,opacity,overflow',
          onComplete: () => {
            onAfterChange();
            lenis?.resize();
          }
        }
      );
    } else {
      const startH = body.clientHeight;
      gsap.set(body, { clearProps: 'height' });
      body.classList.add('is-collapsed');
      const collapsedH = body.clientHeight;
      body.classList.remove('is-collapsed');
      gsap.fromTo(body,
        { height: startH, overflow: 'hidden' },
        {
          height: collapsedH,
          duration: 0.22,
          ease: 'power2.out',
          onComplete: () => {
            body.classList.add('is-collapsed');
            gsap.set(body, { clearProps: 'height,overflow' });
            onAfterChange();
            lenis?.resize();
          }
        }
      );
    }
  };

  document.documentElement.dataset.birthdayMotion = '';
  document.addEventListener('birthday:tabchange', onTabChange);
  document.addEventListener('birthday:surpriseunlock', (event) => {
    if (motion.matches) return;
    gust = Math.max(gust, 0.45);
    const pill = event?.detail?.pill;
    if (!pill) return;
    gsap.killTweensOf(pill);
    gsap.fromTo(pill,
      { scale: 0.72, y: 6, opacity: 0 },
      { scale: 1, y: 0, opacity: 1, duration: 0.42, ease: 'back.out(2.1)', clearProps: 'transform,opacity' }
    );
  });
  motion.addEventListener('change', () => syncTab());
  onTabChange();
})();
