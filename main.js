/* ============================================================
   ECHELON'27 — Cyberpunk UI interactions
   ============================================================ */

(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ============================================================
     1. BOOT SEQUENCE
     ============================================================ */
  const boot = $('#boot');
  const bootFill = $('#bootFill');
  const bootPct = $('#bootPct');
  const bootMsg = $('#bootMsg');
  let bootDone = false;

  const endBoot = (instant) => {
    if (bootDone) return;
    bootDone = true;
    document.body.classList.remove('is-locked');
    document.body.classList.add('booted');
    if (!boot) return;
    const finish = () => {
      boot.classList.add('done');
      boot.setAttribute('aria-hidden', 'true');
      setTimeout(() => { boot.style.display = 'none'; }, 500);
    };
    if (instant || reduced) finish();
    else {
      boot.classList.add('leaving');
      setTimeout(finish, 520);
    }
  };

  if (boot) {
    boot.addEventListener('click', () => endBoot(false));
    window.addEventListener('keydown', (e) => {
      if (!bootDone && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) endBoot(false);
    });

    if (reduced) {
      endBoot(true);
    } else {
      const phases = [
        { at: 0, msg: 'INITIALISING CORE' },
        { at: 30, msg: 'STREAMING CITY GRID' },
        { at: 60, msg: 'CALIBRATING NEON ENGINE' },
        { at: 86, msg: 'ECHELON CORE ONLINE' },
      ];
      const duration = 1500;
      const started = performance.now();
      let lastPhase = -1;
      const step = (now) => {
        if (bootDone) return;
        const p = Math.min(1, (now - started) / duration);
        const pct = Math.round(p * 100);
        if (bootFill) bootFill.style.width = pct + '%';
        if (bootPct) bootPct.textContent = pct;
        let phase = 0;
        phases.forEach((ph, i) => { if (pct >= ph.at) phase = i; });
        if (phase !== lastPhase) {
          lastPhase = phase;
          if (bootMsg) bootMsg.textContent = phases[phase].msg;
        }
        if (p < 1) requestAnimationFrame(step);
        else setTimeout(() => endBoot(false), 180);
      };
      requestAnimationFrame(step);
      setTimeout(() => endBoot(false), 5000); // never trap the visitor
    }
  }

  /* ============================================================
     2. CURSOR: glow, dot, trailing ring
     ============================================================ */
  const glow = $('#cursorGlow');
  const cursorDot = $('#cursorDot');
  const cursorRing = $('#cursorRing');

  if (finePointer && !reduced) {
    document.documentElement.classList.add('has-custom-cursor');
    let gx = window.innerWidth / 2, gy = window.innerHeight / 2, cx = gx, cy = gy;
    let dx = gx, dy = gy, rx = gx, ry = gy, seen = false;
    const hotSel = 'a, button, summary, .domain-card, .tl-tab, .stat, .faq-item';

    window.addEventListener('mousemove', (e) => {
      gx = dx = e.clientX; gy = dy = e.clientY;
      if (glow) glow.classList.add('on');
      if (!seen) {
        seen = true; rx = dx; ry = dy;
        cursorDot && cursorDot.classList.add('on');
        cursorRing && cursorRing.classList.add('on');
      }
      const hot = !!(e.target instanceof Element && e.target.closest(hotSel));
      if (cursorRing) cursorRing.classList.toggle('hot', hot);
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      seen = false;
      glow && glow.classList.remove('on');
      cursorDot && cursorDot.classList.remove('on', 'hot');
      cursorRing && cursorRing.classList.remove('on', 'hot');
    });

    const cursorLoop = () => {
      if (glow) {
        cx += (gx - cx) * 0.1; cy += (gy - cy) * 0.1;
        glow.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      }
      if (cursorDot) cursorDot.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      if (cursorRing) {
        rx += (dx - rx) * 0.18; ry += (dy - ry) * 0.18;
        cursorRing.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      }
      requestAnimationFrame(cursorLoop);
    };
    cursorLoop();
  }

  /* ============================================================
     3. NAV + ACTIVE LINK + CHAPTER RAIL
     ============================================================ */
  const nav = $('#nav');
  const navLinks = $('#navLinks');
  const navToggle = $('#navToggle');

  navToggle?.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    navToggle.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  $$('#navLinks a').forEach((a) => a.addEventListener('click', () => {
    navLinks.classList.remove('open');
    navToggle?.classList.remove('open');
    navToggle?.setAttribute('aria-expanded', 'false');
  }));

  const sectionIds = ['about', 'domains', 'timeline', 'prizes', 'sponsors', 'faq'];
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
  const linkEls = $$('#navLinks a[href^="#"]');
  const rail = $('#chapterRail');

  const chapterLabels = {
    about: 'About', domains: 'Domains', timeline: 'Timeline', prizes: 'Prizes', sponsors: 'Sponsors', faq: 'FAQ',
  };
  if (rail) {
    sections.forEach((sec, i) => {
      const a = document.createElement('a');
      a.href = `#${sec.id}`;
      a.dataset.target = sec.id;
      a.innerHTML = `<span class="rail-tick"></span><span class="rail-label">${String(i + 1).padStart(2, '0')} // ${chapterLabels[sec.id] || sec.id}</span>`;
      rail.appendChild(a);
    });
  }

  const setActive = (id) => {
    linkEls.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
    if (rail) $$('a', rail).forEach((a) => a.classList.toggle('active', a.dataset.target === id));
  };

  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: '-42% 0px -52% 0px' });
    sections.forEach((s) => spy.observe(s));
    const topSpy = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setActive(''); });
    }, { rootMargin: '-40% 0px -55% 0px' });
    const hero = $('#top');
    if (hero) topSpy.observe(hero);
  }

  /* ============================================================
     4. SCROLL: progress bar, nav state, hero parallax
     ============================================================ */
  const progressBar = $('#progressBar');
  const heroInner = $('#heroInner');
  const scrollCue = $('.scroll-cue');
  let ticking = false;

  const onScroll = () => {
    ticking = false;
    const y = window.scrollY;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (progressBar) progressBar.style.width = `${Math.min(100, (y / max) * 100)}%`;
    if (nav) nav.classList.toggle('scrolled', y > 24);

    if (!reduced) {
      const h = window.innerHeight;
      const p = Math.min(1, y / (h * 0.92));
      if (heroInner) {
        // Keep the hero crisp while it is still on screen. The parallax drift
        // stays, but the fade and the soft blur only start once the next
        // section has almost fully entered the viewport.
        const enter = Math.min(1, Math.max(0, (p - 0.72) / 0.28));
        heroInner.style.transform = `translate3d(0, ${(p * -70).toFixed(2)}px, 0)`;
        heroInner.style.opacity = String((1 - enter * 0.92).toFixed(3));
        heroInner.style.filter = enter > 0.01 ? `blur(${(enter * 10).toFixed(2)}px)` : 'none';
        if (scrollCue) scrollCue.style.opacity = String(Math.max(0, 1 - enter * 1.4));
      }
    }
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ============================================================
     5. SCROLL REVEAL + STAGGER
     ============================================================ */
  $$('[data-stagger]').forEach((group) => {
    Array.from(group.children).forEach((child, i) => {
      child.style.setProperty('--i', String(i));
    });
  });

  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ============================================================
     5b. SCROLL-TRIGGERED LETTER ANIMATION
     ============================================================ */
  const splitSelector = '.section-title, .tl-phase-date, .tl-day-title, .register-now-text, .fee-banner-title';
  if (!reduced) {
    const splitChars = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      let idx = 0;
      nodes.forEach((node) => {
        const text = node.nodeValue;
        if (!text.trim()) return;
        const frag = document.createDocumentFragment();
        for (const ch of text) {
          if (/\s/.test(ch)) { frag.appendChild(document.createTextNode(ch)); continue; }
          const s = document.createElement('span');
          s.className = 'ch';
          s.style.setProperty('--ci', String(idx++));
          s.textContent = ch;
          frag.appendChild(s);
        }
        node.parentNode.replaceChild(frag, node);
      });
      root.classList.add('chars');
    };
    $$(splitSelector).forEach((el) => {
      if (el.hasAttribute('data-nosplit')) return; // keep plain wrapping
      splitChars(el);
      if (el.classList.contains('reveal')) return; // handled by the reveal observer
      if ('IntersectionObserver' in window) {
        const sio = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) { en.target.classList.add('in'); sio.unobserve(en.target); }
          });
        }, { threshold: 0.2, rootMargin: '0px 0px -6% 0px' });
        sio.observe(el);
      } else {
        el.classList.add('in');
      }
    });
  }

  /* ============================================================
     6. COUNTDOWN (15 March 2027, 09:00 IST)
     ============================================================ */
  const target = new Date('2027-03-15T09:00:00+05:30').getTime();
  const cd = { d: $('#cdDays'), h: $('#cdHours'), m: $('#cdMins'), s: $('#cdSecs') };
  const pad = (n) => String(n).padStart(2, '0');
  const tickCountdown = () => {
    if (!cd.d) return;
    const diff = Math.max(0, target - Date.now());
    const sec = Math.floor(diff / 1000);
    cd.d.textContent = pad(Math.floor(sec / 86400));
    cd.h.textContent = pad(Math.floor((sec % 86400) / 3600));
    cd.m.textContent = pad(Math.floor((sec % 3600) / 60));
    cd.s.textContent = pad(sec % 60);
  };
  tickCountdown();
  setInterval(tickCountdown, 1000);

  /* ============================================================
     7. STAT COUNTERS
     ============================================================ */
  const animateCount = (el) => {
    const end = Number(el.dataset.count || 0);
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const indian = el.dataset.format === 'in';
    const dur = reduced ? 0 : (indian ? 1800 : 1400);
    const t0 = performance.now();
    const step = (now) => {
      const p = dur ? Math.min(1, (now - t0) / dur) : 1;
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(end * eased);
      el.textContent = prefix + (indian ? val.toLocaleString('en-IN') : val) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const counters = $$('[data-count]');
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { animateCount(en.target); cio.unobserve(en.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach((el) => cio.observe(el));
  } else {
    counters.forEach(animateCount);
  }

  /* ============================================================
     8. 3D TILT + SPOTLIGHT CARDS
     ============================================================ */
  if (finePointer && !reduced) {
    $$('[data-tilt]').forEach((card) => {
      let raf = 0;
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          card.style.setProperty('--rx', `${(0.5 - py) * 9}deg`);
          card.style.setProperty('--ry', `${(px - 0.5) * 11}deg`);
          card.style.setProperty('--mx', `${px * 100}%`);
          card.style.setProperty('--my', `${py * 100}%`);
        });
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ============================================================
     9. MAGNETIC BUTTONS
     ============================================================ */
  if (finePointer && !reduced) {
    $$('[data-magnet]').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) / r.width;
        const y = (e.clientY - (r.top + r.height / 2)) / r.height;
        btn.style.setProperty('--tx', `${x * 9}px`);
        btn.style.setProperty('--ty', `${y * 7}px`);
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.setProperty('--tx', '0px');
        btn.style.setProperty('--ty', '0px');
      });
    });
  }

  /* ============================================================
     10. TIMELINE TABS
     ============================================================ */
  const tabs = $$('.tl-tab');
  const panels = $$('.tl-panel');
  const activateTab = (id) => {
    tabs.forEach((tab) => {
      const on = tab.dataset.day === id;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    panels.forEach((panel) => {
      const on = panel.id === `day-${id}`;
      panel.hidden = !on;
      panel.classList.toggle('is-active', on);
      if (on) $$('.chars', panel).forEach((el) => el.classList.add('in'));
    });
  };
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.day));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const i = tabs.indexOf(tab);
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      activateTab(next.dataset.day);
    });
  });

  /* ============================================================
     11. FAQ — one open at a time (fallback for old browsers)
     ============================================================ */
  $$('.faq-item').forEach((item) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      $$('.faq-item').forEach((other) => { if (other !== item) other.open = false; });
    });
  });

  /* ============================================================
     12. DOMAIN RAIL — horizontal scroll, arrows, mouse drag
     ============================================================ */
  const railTrack = $('.domain-grid');
  const railBtns = $$('.rail-btn');
  if (railTrack) {
    const railStep = () => {
      const card = $('.domain-card', railTrack);
      return card ? card.getBoundingClientRect().width + 18 : 320;
    };
    const railCards = $$('.domain-card', railTrack);
    const railSegs = $$('.domain-line-seg');
    const cardLeft = (card) => {
      const t = railTrack.getBoundingClientRect();
      return card.getBoundingClientRect().left - t.left + railTrack.scrollLeft;
    };
    const updateRailBtns = () => {
      const max = railTrack.scrollWidth - railTrack.clientWidth - 2;
      railBtns.forEach((b) => {
        b.disabled = b.dataset.rail === 'prev' ? railTrack.scrollLeft <= 2 : railTrack.scrollLeft >= max;
      });
      if (!railSegs.length || !railCards.length) return;
      const atEnd = railTrack.scrollLeft >= railTrack.scrollWidth - railTrack.clientWidth - 2;
      let active = 0, best = Infinity;
      railCards.forEach((c, i) => {
        const d = Math.abs(cardLeft(c) - 2 - railTrack.scrollLeft);
        if (d < best) { best = d; active = i; }
      });
      if (atEnd) active = railCards.length - 1;
      railSegs.forEach((s, i) => s.classList.toggle('is-active', i === active));
    };
    let railRaf = 0;
    railTrack.addEventListener('scroll', () => {
      if (railRaf) return;
      railRaf = requestAnimationFrame(() => { railRaf = 0; updateRailBtns(); });
    }, { passive: true });
    railBtns.forEach((b) => b.addEventListener('click', () => {
      railTrack.scrollBy({ left: (b.dataset.rail === 'next' ? 1 : -1) * railStep(), behavior: reduced ? 'auto' : 'smooth' });
    }));
    // the line under the cards jumps straight to that card
    railSegs.forEach((seg) => seg.addEventListener('click', () => {
      const card = railCards[Number(seg.dataset.railIndex)];
      if (!card) return;
      railTrack.scrollTo({ left: Math.max(0, cardLeft(card) - 2), behavior: reduced ? 'auto' : 'smooth' });
    }));
    window.addEventListener('resize', updateRailBtns, { passive: true });
    updateRailBtns();

    // drag with the mouse (touch and trackpads scroll natively)
    let down = false, startX = 0, startLeft = 0, moved = 0;
    railTrack.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = 0; startX = e.clientX; startLeft = railTrack.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 5) {
        railTrack.classList.add('is-dragging');
        railTrack.scrollLeft = startLeft - dx;
      }
    });
    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      railTrack.classList.remove('is-dragging');
      setTimeout(() => { moved = 0; }, 60);
    });
    railTrack.addEventListener('click', (e) => {
      if (moved > 6) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    // mouse wheel over the domains moves them sideways one card per notch;
    // the page takes over again at the first and last card
    let wheelAcc = 0, wheelDir = 0, wheelLast = -1e9, wheelLock = 0;
    railTrack.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return; // already a sideways gesture
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      const max = railTrack.scrollWidth - railTrack.clientWidth;
      if (max <= 0) return;
      const dir = delta > 0 ? 1 : -1;
      const atEnd = dir > 0 ? railTrack.scrollLeft >= max - 1 : railTrack.scrollLeft <= 1;
      if (atEnd) return;
      e.preventDefault();
      const now = performance.now();
      if (dir !== wheelDir || now - wheelLast > 220) wheelAcc = 0;
      wheelDir = dir; wheelLast = now;
      wheelAcc += Math.abs(delta);
      if (now < wheelLock || wheelAcc < 50) return;
      wheelAcc = 0;
      wheelLock = now + 380;
      const next = Math.min(max, Math.max(0, railTrack.scrollLeft + dir * railStep()));
      railTrack.scrollTo({ left: next, behavior: reduced ? 'auto' : 'smooth' });
    }, { passive: false });
  }

  /* ============================================================
     13. DOMAIN FILES (modal)
     ============================================================ */
  const DOMAINS = {
    communication: {
      num: '01',
      title: 'Communication Technologies',
      tagline: 'Connecting devices, satellites, people and intelligent systems through next-generation communication technologies.',
      overview: 'Communication Engineering focuses on reliable, secure and intelligent communication systems that connect people, devices, industries and critical infrastructure. Build in wireless communication, optical networks, satellite systems, RF technologies, embedded communication and future communication architectures.',
      focus: [
        'Internet of Things (IoT) Communication', 'Embedded Communication Systems', 'Signal Processing',
        'Communication Network Security', 'Low-Power Communication Technologies', 'Software Defined Radio (SDR)',
        'Optical Fiber Communication', 'Photonics & Optical Systems', 'Antenna Design & Optimization',
      ],
      tools: ['ESP32 / STM32', 'Raspberry Pi', 'LoRa', 'ZigBee', 'Wi-Fi', 'Bluetooth Low Energy (BLE)', 'SDR Platforms', 'MATLAB', 'GNU Radio', 'RF Modules', 'Fiber Optics', 'AI & Machine Learning', 'Embedded Systems'],
      vision: 'To inspire the development of next-generation communication technologies that enable seamless, secure and intelligent connectivity across industries, communities and critical infrastructure.',
    },
    vlsi: {
      num: '02',
      title: 'VLSI & Hardware Systems',
      tagline: 'Designing the future of semiconductor technology, integrated circuits, embedded hardware and intelligent electronic systems.',
      overview: 'VLSI & Hardware Systems advances semiconductor technology, integrated circuit design, embedded hardware and intelligent electronic systems. From custom chip architectures and FPGA-based systems to PCB design and hardware acceleration, solve real engineering problems with cutting-edge hardware.',
      focus: [
        'FPGA-Based System Design', 'ASIC Design & Verification', 'Embedded Hardware Development',
        'PCB Design & High-Speed Layout', 'Semiconductor Device Application', 'System-on-Chip (SoC) Architecture',
        'Hardware Security', 'Hardware Acceleration', 'Low-Power Electronic Systems',
        'Electronic Design Automation (EDA)', 'Sensor Interface Design', 'Very Large Scale Integration (VLSI)',
        'Digital & Analog IC Design', 'Edge Hardware Platforms',
      ],
      tools: ['FPGA Development Boards', 'Xilinx Vivado', 'Verilog HDL', 'VHDL', 'SystemVerilog', 'Synopsys Tools', 'KiCad', 'Altium Designer', 'STM32', 'ESP32', 'Raspberry Pi', 'ARM Cortex Microcontrollers', 'MATLAB / Simulink', 'LTSpice / PSpice', 'Hardware Simulation Platforms'],
      vision: 'Drive the future of semiconductor and electronic hardware innovation with scalable, efficient and intelligent systems that answer real industrial, healthcare, communication, aerospace and consumer challenges.',
    },
    defence: {
      num: '03',
      title: 'Defence & Aerospace',
      tagline: 'Engineering intelligent defence systems, autonomous platforms and next-generation aerospace technologies.',
      overview: 'Defence & Aerospace develops advanced technologies for national security, autonomous operations, space exploration and mission-critical systems. Design solutions for defence, aviation, surveillance, navigation, secure communication and intelligent autonomous platforms, with a focus on reliability, efficiency and safety.',
      focus: [
        'Unmanned Aerial Vehicles (UAVs)', 'Autonomous Ground & Marine Systems', 'Defence Electronics',
        'Secure Military Communication', 'Navigation, Guidance & Control Systems', 'Radar & Surveillance Systems',
        'Remote Sensing', 'Mission Planning & Decision Support Systems', 'Autonomous Robotics',
        'AI for Defence Applications', 'Electronic Warfare Technologies', 'Disaster Response & Emergency Operations',
      ],
      tools: ['Pixhawk Flight Controller', 'ROS (Robot Operating System)', 'NVIDIA Jetson', 'Raspberry Pi', 'STM32', 'ESP32', 'Arduino UNO', 'GPS & GNSS Modules', 'LiDAR', 'Computer Vision', 'Artificial Intelligence', 'Machine Learning', 'Embedded Systems', 'Wireless Communication', 'LoRa', 'Sensor Fusion', 'Drone Simulation Platforms'],
      vision: 'Empower the next generation of engineers to develop intelligent, autonomous and mission-critical technologies for defence capabilities, aerospace innovation, disaster management and national technological advancement.',
    },
    ai: {
      num: '04',
      title: 'AI & Intelligent Systems',
      tagline: 'Building intelligent systems powered by artificial intelligence, machine learning and autonomous decision making.',
      overview: 'AI & Intelligent Systems develops smart, autonomous and data-driven solutions for complex real-world challenges. Combine AI, Machine Learning, Computer Vision, Edge AI and Intelligent Automation with electronics, embedded systems, robotics and smart infrastructure to build systems that learn, reason and adapt.',
      focus: [
        'Artificial Intelligence (AI)', 'Machine Learning (ML)', 'Deep Learning', 'Edge AI & TinyML',
        'Computer Vision', 'Natural Language Processing (NLP)', 'Intelligent Robotics', 'Predictive Analytics',
        'Intelligent Decision Support Systems', 'Smart Automation', 'AI for Embedded Systems',
        'AI in Communication Networks', 'Reinforcement Learning', 'Explainable AI (XAI)', 'AI for Sustainable Development',
      ],
      tools: ['Python', 'TensorFlow', 'PyTorch', 'OpenCV', 'Scikit-learn', 'YOLO', 'NVIDIA Jetson', 'Raspberry Pi', 'ESP32', 'STM32', 'TensorFlow Lite', 'Edge Impulse', 'Arduino UNO', 'ROS (Robot Operating System)', 'Jupyter Notebook'],
      vision: 'To inspire intelligent technologies that seamlessly integrate AI with engineering systems, enabling innovative solutions for healthcare, communication, manufacturing, transportation, smart cities and beyond.',
    },
    healthcare: {
      num: '05',
      title: 'Healthcare Technologies',
      tagline: 'Engineering innovative healthcare technologies that improve lives, patient care and medical systems.',
      overview: 'Healthcare Technologies develops engineering solutions that improve healthcare delivery, patient safety, disease prevention and quality of life. Integrate electronics, embedded systems, AI, IoT, communication technologies, biomedical engineering and data analytics to solve real healthcare challenges.',
      focus: [
        'Medical Electronics', 'Biomedical Instrumentation', 'Wearable Health Monitoring Systems',
        'Internet of Medical Things (IoMT)', 'Remote Patient Monitoring', 'Smart Diagnostic Systems',
        'Artificial Intelligence in Healthcare', 'Medical Imaging & Image Analysis', 'Digital Health & Telemedicine',
        'Rehabilitation & Assistive Technologies', 'Healthcare Robotics', 'Smart Prosthetics & Orthotics',
        'Healthcare Data Analytics', 'Emergency Response Systems', 'Preventive Healthcare Technologies',
      ],
      tools: ['ESP32', 'STM32', 'Arduino UNO', 'Raspberry Pi', 'IoT Platforms', 'Bluetooth Low Energy (BLE)', 'Wi-Fi', 'Python', 'TensorFlow', 'PyTorch', 'OpenCV', 'Embedded Systems', 'Biomedical Sensors', 'Cloud Computing', 'Mobile Application Development'],
      vision: 'To empower innovators to create intelligent, affordable and technology-driven healthcare solutions that improve patient outcomes and contribute to a healthier, more sustainable future.',
    },
  };

  const ORDER = ['communication', 'vlsi', 'defence', 'ai', 'healthcare'];
  const modal = $('#domainModal');
  const modalPanel = modal ? $('.modal-panel', modal) : null;
  const modalImg = $('#modalImg');
  const modalNum = $('#modalNum');
  const modalKicker = $('#modalKicker');
  const modalTitle = $('#modalTitle');
  const modalTag = $('#modalTag');
  const modalOverview = $('#modalOverview');
  const modalFocus = $('#modalFocus');
  const modalTools = $('#modalTools');
  const modalVision = $('#modalVision');
  const modalCount = $('#modalCount');
  let currentSlug = null;
  let lastFocus = null;

  // tell the 3D city to play the showcase for a domain (null = leave it)
  const notifyShowcase = (open, slug) => {
    window.dispatchEvent(new CustomEvent('echelon:showcase', { detail: { open, slug: slug || null } }));
  };

  const fillModal = (slug) => {
    const d = DOMAINS[slug];
    if (!d) return;
    currentSlug = slug;
    modalImg.src = `assets/domains/${slug}.jpg`;
    modalImg.alt = `${d.title} — ECHELON'27 domain`;
    modalNum.textContent = d.num;
    modalKicker.textContent = `FILE ${d.num} // ${ORDER.length} TRACKS`;
    modalTitle.textContent = d.title;
    modalTag.textContent = d.tagline;
    modalOverview.textContent = d.overview;
    modalFocus.innerHTML = d.focus.map((f, i) => `<li><i>${String(i + 1).padStart(2, '0')}</i>${f}</li>`).join('');
    modalTools.innerHTML = d.tools.map((t) => `<li>${t}</li>`).join('');
    modalVision.textContent = d.vision;
    modalCount.textContent = `${d.num} / ${String(ORDER.length).padStart(2, '0')}`;
    const body = $('.modal-body', modal);
    if (body) body.scrollTop = 0;
  };

  const openModal = (slug) => {
    if (!modal) return;
    lastFocus = document.activeElement;
    fillModal(slug);
    modal.hidden = false;
    document.body.classList.add('is-locked', 'modal-open');
    document.documentElement.classList.add('modal-open', 'showcase');
    requestAnimationFrame(() => modal.classList.add('open'));
    notifyShowcase(true, slug);
    const closeBtn = $('.modal-close', modal);
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  };

  const closeModal = () => {
    if (!modal || modal.hidden) return;
    modal.classList.remove('open');
    document.body.classList.remove('is-locked', 'modal-open');
    document.documentElement.classList.remove('modal-open', 'showcase');
    notifyShowcase(false, null);
    setTimeout(() => { modal.hidden = true; }, reduced ? 0 : 260);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  };

  $$('.domain-card').forEach((card) => {
    card.addEventListener('click', () => openModal(card.dataset.domain));
  });
  modal?.addEventListener('click', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-close]')) closeModal();
  });
  $('#modalPrev')?.addEventListener('click', () => {
    const i = ORDER.indexOf(currentSlug);
    fillModal(ORDER[(i + ORDER.length - 1) % ORDER.length]);
    notifyShowcase(true, currentSlug);
  });
  $('#modalNext')?.addEventListener('click', () => {
    const i = ORDER.indexOf(currentSlug);
    fillModal(ORDER[(i + 1) % ORDER.length]);
    notifyShowcase(true, currentSlug);
  });
  document.addEventListener('keydown', (e) => {
    if (modal && !modal.hidden) {
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key === 'ArrowLeft') { $('#modalPrev')?.click(); return; }
      if (e.key === 'ArrowRight') { $('#modalNext')?.click(); return; }
      if (e.key === 'Tab' && modalPanel) {
        const focusables = $$('button, a[href], [tabindex]:not([tabindex="-1"])', modalPanel)
          .filter((el) => el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
  });
})();
