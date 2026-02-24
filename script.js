/* ═══════════════════════════════════════════════════════════
   MENTAL MANTRA — JavaScript
   Gravity physics · Scroll animations · Particles · UI
   ═══════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ─── DOM REFERENCES ─── */
  const nav         = document.getElementById('main-nav');
  const navToggle   = document.getElementById('nav-toggle');
  const navLinks    = document.getElementById('nav-links');
  const gravityBtn  = document.getElementById('gravity-toggle');
  const contactForm = document.getElementById('contact-form');
  const formStatus  = document.getElementById('form-status');
  const canvas      = document.getElementById('particle-canvas');
  const ctx         = canvas.getContext('2d');

  /* ═══════════════════════════════════════════════════
     1) AMBIENT FLOATING PARTICLES (background canvas)
     ═══════════════════════════════════════════════════ */
  let particles = [];
  const PARTICLE_COUNT = 50;

  function resizeCanvas() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  /** Create a single particle with randomised properties */
  function createParticle() {
    return {
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 3 + 1,                        // radius
      dx: (Math.random() - 0.5) * 0.4,                 // horizontal drift
      dy: (Math.random() - 0.5) * 0.3 - 0.15,          // slight upward drift
      opacity: Math.random() * 0.35 + 0.08,
      hue: Math.random() > 0.5 ? 260 : 220,            // purple or blue
    };
  }

  function initParticles() {
    particles = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(createParticle());
  }

  function drawParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x += p.dx;
      p.y += p.dy;

      // Wrap around edges softly
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;
      if (p.y < -10) p.y = canvas.height + 10;
      if (p.y > canvas.height + 10) p.y = -10;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${p.hue}, 70%, 70%, ${p.opacity})`;
      ctx.fill();
    }
    requestAnimationFrame(drawParticles);
  }

  resizeCanvas();
  initParticles();
  drawParticles();
  window.addEventListener('resize', () => { resizeCanvas(); initParticles(); });

  /* ═══════════════════════════════════════════════════
     2) NAVBAR SCROLL EFFECT
     ═══════════════════════════════════════════════════ */
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  /* Mobile toggle */
  navToggle.addEventListener('click', () => {
    navToggle.classList.toggle('active');
    navLinks.classList.toggle('open');
  });
  navLinks.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      navToggle.classList.remove('active');
      navLinks.classList.remove('open');
    });
  });

  /* ═══════════════════════════════════════════════════
     3) SCROLL-TRIGGERED REVEAL ANIMATIONS
     ═══════════════════════════════════════════════════ */
  const reveals = document.querySelectorAll('.reveal');

  function checkReveals() {
    const trigger = window.innerHeight * 0.88;
    for (const el of reveals) {
      if (el.getBoundingClientRect().top < trigger) {
        el.classList.add('visible');
      }
    }
  }
  window.addEventListener('scroll', checkReveals, { passive: true });
  checkReveals(); // initial check

  /* ═══════════════════════════════════════════════════
     4) COUNTER ANIMATION (About stats)
     ═══════════════════════════════════════════════════ */
  const counters = document.querySelectorAll('.stat-number[data-count]');
  const countedSet = new Set();

  function animateCounters() {
    for (const el of counters) {
      if (countedSet.has(el)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.9) {
        countedSet.add(el);
        const target = +el.dataset.count;
        const duration = 1600; // ms
        const start = performance.now();

        function step(now) {
          const progress = Math.min((now - start) / duration, 1);
          // Ease-out cubic
          const ease = 1 - Math.pow(1 - progress, 3);
          el.textContent = Math.round(ease * target).toLocaleString();
          if (progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }
    }
  }
  window.addEventListener('scroll', animateCounters, { passive: true });
  animateCounters();

  /* ═══════════════════════════════════════════════════
     5) CONTACT FORM — simple validation & UX
     ═══════════════════════════════════════════════════ */
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    // Basic validation already handled by required attr
    formStatus.textContent = '✓ Thank you! We'll reach out soon.';
    formStatus.classList.add('visible');
    contactForm.reset();
    setTimeout(() => formStatus.classList.remove('visible'), 5000);
  });

  /* ═══════════════════════════════════════════════════
     6) GOOGLE-ANTIGRAVITY-STYLE GRAVITY PHYSICS
     ═══════════════════════════════════════════════════
     When the user clicks "Activate Calm Gravity", every
     floating element in the hero section reacts to a
     simple physics simulation — falling with gravity,
     bouncing on the floor, then settling.
     ═══════════════════════════════════════════════════ */

  let gravityActive = false;
  let gravityBodies = [];     // physics bodies
  let gravityRAF    = null;   // animation frame id

  /** Physics constants */
  const GRAVITY       = 0.35;   // px/frame²  (gentle pull)
  const BOUNCE_DAMP   = 0.45;   // energy retained on bounce
  const FRICTION      = 0.98;   // horizontal friction per frame
  const FLOOR_OFFSET  = 60;     // px above bottom of hero section
  const SETTLE_SPEED  = 0.15;   // velocity below which we consider "settled"

  /** Build physics body from a DOM shape element */
  function createBody(el) {
    const heroRect = document.getElementById('hero').getBoundingClientRect();
    const elRect   = el.getBoundingClientRect();

    return {
      el: el,
      x: elRect.left - heroRect.left + elRect.width / 2,
      y: elRect.top  - heroRect.top  + elRect.height / 2,
      vx: (Math.random() - 0.5) * 3,   // slight random horizontal impulse
      vy: 0,
      width: elRect.width,
      height: elRect.height,
      settled: false,
      rotation: 0,
      vr: (Math.random() - 0.5) * 4,   // rotational velocity
    };
  }

  /** Main physics step */
  function physicsTick() {
    const hero = document.getElementById('hero');
    const heroH = hero.offsetHeight;
    const heroW = hero.offsetWidth;
    const floor = heroH - FLOOR_OFFSET;

    let allSettled = true;

    for (const b of gravityBodies) {
      if (b.settled) continue;
      allSettled = false;

      // Apply gravity
      b.vy += GRAVITY;

      // Apply friction
      b.vx *= FRICTION;

      // Update position
      b.x += b.vx;
      b.y += b.vy;

      // Rotation
      b.rotation += b.vr;
      b.vr *= 0.97;

      // Floor collision
      const halfH = b.height / 2;
      if (b.y + halfH >= floor) {
        b.y = floor - halfH;
        b.vy = -Math.abs(b.vy) * BOUNCE_DAMP;
        b.vr *= 0.6;

        // Settle check
        if (Math.abs(b.vy) < SETTLE_SPEED) {
          b.vy = 0;
          b.vx = 0;
          b.vr = 0;
          b.settled = true;
        }
      }

      // Side walls (keep within hero)
      const halfW = b.width / 2;
      if (b.x - halfW < 0) { b.x = halfW; b.vx = Math.abs(b.vx) * BOUNCE_DAMP; }
      if (b.x + halfW > heroW) { b.x = heroW - halfW; b.vx = -Math.abs(b.vx) * BOUNCE_DAMP; }

      // Apply transform to DOM element
      b.el.style.position = 'absolute';
      b.el.style.left = `${b.x - halfW}px`;
      b.el.style.top  = `${b.y - halfH}px`;
      b.el.style.transform = `rotate(${b.rotation}deg)`;
    }

    if (!allSettled) {
      gravityRAF = requestAnimationFrame(physicsTick);
    }
  }

  /** Activate gravity: freeze CSS animation, start physics */
  function startGravity() {
    const shapes = document.querySelectorAll('.float-shape[data-gravity]');

    // Disable CSS animation & capture current visual position
    shapes.forEach(el => el.classList.add('gravity-active'));

    // Wait one frame so layout updates
    requestAnimationFrame(() => {
      gravityBodies = [];
      shapes.forEach(el => gravityBodies.push(createBody(el)));
      gravityRAF = requestAnimationFrame(physicsTick);
    });
  }

  /** Deactivate gravity: restore original CSS animations */
  function stopGravity() {
    if (gravityRAF) cancelAnimationFrame(gravityRAF);
    gravityRAF = null;
    gravityBodies = [];

    const shapes = document.querySelectorAll('.float-shape[data-gravity]');
    shapes.forEach(el => {
      el.classList.remove('gravity-active');
      el.style.left = '';
      el.style.top  = '';
      el.style.transform = '';
    });
  }

  /** Toggle button handler */
  gravityBtn.addEventListener('click', () => {
    gravityActive = !gravityActive;
    gravityBtn.classList.toggle('active', gravityActive);
    gravityBtn.textContent = gravityActive ? 'Deactivate Gravity' : 'Activate Calm Gravity';

    if (gravityActive) {
      startGravity();
    } else {
      stopGravity();
    }
  });

  /* ═══════════════════════════════════════════════════
     7) SMOOTH SCROLL for CTA LINK
     ═══════════════════════════════════════════════════ */
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', (e) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });

})();
