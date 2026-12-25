/* SANGRAM-MOTION — Phase 1 — Battle atmosphere refinement
 * Standalone enhancement. No edits to the existing site script.
 * Change only the values below to tune the effects.
 */
(() => {
  "use strict";
  const CONFIG = {
    features: { logo: true, cursor: true, doors: true, typography: true, scroll: true, atmosphere: true },
    colors: { gold: "#C9A24B", orange: "#e94b1b" },
    durations: { logo: 2800, logoLite: 1450, logoMax: 3500, logoLiteMax: 2000, settle: 420, word: 680, stagger: 110,
      heading: 680, divider: 800, content: 540, door: 920, dustMin: 3600, dustMax: 7400, haze: 14500, liteScale: .66 },
    particles: { logo: 540, logoLite: 20, cursor: 9, door: 16, doorLite: 4, atmosphere: 14, atmosphereLite: 4,
      mobileTotalCap: 40, sampleWidth: 220, pixelRatioCap: 1.5 },
    cursor: { normalRadius: 14, activeRadius: 21, downRadius: 10, follow: .16, idleAfter: 480 },
    device: { liteWidth: 860, maxLowCores: 4, maxLowMemory: 4 },
    fps: { badFrameMs: 33, consecutive: 28 },
    ease: "cubic-bezier(.16, 1, .3, 1)",
    sessionKey: "sangram-motion-logo-intro-v1"
  };

  function boot() {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const nav = window.navigator;
    const strength = () => {
      if (reduced.matches) return "off";
      if (innerWidth <= CONFIG.device.liteWidth || !fine.matches || nav.maxTouchPoints > 0 ||
          (nav.hardwareConcurrency && nav.hardwareConcurrency <= CONFIG.device.maxLowCores) ||
          (nav.deviceMemory && nav.deviceMemory <= CONFIG.device.maxLowMemory) ||
          nav.connection?.saveData) return "lite";
      return "full";
    };
    let mode = strength();
    root.dataset.sangramMotion = mode;
    root.dataset.sangramMotionDoors = CONFIG.features.doors ? "on" : "off";
    if (mode === "off") return;

    const { features, colors, durations, particles: limits } = CONFIG;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const rand = (a, b) => a + Math.random() * (b - a);
    const easeOut = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
    const setCSS = () => {
      const multiplier = mode === "lite" ? durations.liteScale : 1;
      root.style.setProperty("--sm-gold", colors.gold);
      root.style.setProperty("--sm-orange", colors.orange);
      root.style.setProperty("--sm-ease", CONFIG.ease);
      for (const key of ["settle", "word", "heading", "divider", "content", "door"]) {
        root.style.setProperty("--sm-" + (key === "settle" ? key : key + "-time"),
          Math.round(durations[key] * multiplier) + "ms");
      }
    };
    setCSS();

    // CSS scroll enhancements never hide content before the intersection.
    // If IntersectionObserver is absent, leave the original site static.
    let scrollObserver = null;
    if ("IntersectionObserver" in window && (features.scroll || features.typography)) {
      const jobs = new Map();
      scrollObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const job = jobs.get(entry.target);
          if (!job || !entry.isIntersecting || job.started) return;
          job.started = true;
          // Batch 1: a clipped heading must not pause its own entrance.
          // These short, one-shot reveals finish once triggered. Continuous
          // particles, doors and hidden-tab suspension remain independent.
          scrollObserver.unobserve(entry.target);
          entry.target.classList.remove("sangram-motion-offscreen");
          entry.target.classList.add(job.className);
        });
      }, { threshold: .08 });
      const observeOnce = (el, className) => {
        jobs.set(el, { className, started: false });
        // Release bookkeeping when the final one-shot animation ends.
        // The original reveal observer remains independent and untouched.
        const onEnd = event => {
          if (!event.animationName.startsWith("sangram-motion-")) return;
          if (className === "sangram-motion-word-sequence") {
            const words = el.querySelectorAll(".sangram-motion-word-inner");
            if (event.target !== words[words.length - 1]) return;
          } else if (event.target !== el) return;
          jobs.delete(el);
          scrollObserver.unobserve(el);
          el.classList.remove("sangram-motion-offscreen");
          el.removeEventListener("animationend", onEnd);
        };
        el.addEventListener("animationend", onEnd);
        scrollObserver.observe(el);
      };
      if (features.typography) {
        const heading = document.querySelector(".hero-title");
        if (heading) {
          // Preserve original text and emphasis, including line breaks.
          const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
          const nodes = [];
          while (walker.nextNode()) nodes.push(walker.currentNode);
          let index = 0;
          for (const node of nodes) {
            const fragment = document.createDocumentFragment();
            for (const part of node.textContent.split(/(\s+)/)) {
              if (!part) continue;
              if (/^\s+$/.test(part)) {
                fragment.appendChild(document.createTextNode(part));
              } else {
                const mask = document.createElement("span");
                const word = document.createElement("span");
                mask.className = "sangram-motion-word";
                word.className = "sangram-motion-word-inner";
                word.textContent = part;
                word.style.setProperty("--sm-word-delay",
                  Math.round(index++ * durations.stagger * (mode === "lite" ? durations.liteScale : 1)) + "ms");
                mask.appendChild(word);
                fragment.appendChild(mask);
              }
            }
            node.parentNode.replaceChild(fragment, node);
          }
          if (index) observeOnce(heading, "sangram-motion-word-sequence");
        }
      }
      if (features.scroll) {
        document.querySelectorAll(".section-heading h2, .awards-heading h2, .why-layout h2, .registration-inner h2, .faq-intro h2")
          .forEach(el => observeOnce(el, "sangram-motion-heading-enter"));
        document.querySelectorAll(".section-rail").forEach(el => {
          el.classList.add("sangram-motion-divider-ready");
          observeOnce(el, "sangram-motion-divider-enter");
        });
        document.querySelectorAll(".description-copy p, .event-facts, .faq-intro > p, .faq-list details")
          .forEach(el => observeOnce(el, "sangram-motion-content-enter"));
      }
    }

    // Real DOM layers are painted below the existing rotating door leaves.
    // No canvas gap approximation or hover state JS is needed anymore.
    const observedLayers = [];
    const decorative = (name) => {
      const el = document.createElement("span");
      el.className = name;
      el.setAttribute("aria-hidden", "true");
      return el;
    };
    const addMotes = (layer, fullCount, liteCount, atmosphere = false) => {
      for (let i = 0; i < fullCount; i++) {
        const mote = decorative("sangram-motion-mote");
        if (i >= liteCount) mote.classList.add("sangram-motion-extra-mote");
        const edge = i % 2 === 0;
        mote.style.setProperty("--sm-x", (atmosphere ? (edge ? rand(3, 17) : rand(83, 97)) : rand(17, 83)) + "%");
        mote.style.setProperty("--sm-y", rand(atmosphere ? 12 : 28, 95) + "%");
        mote.style.setProperty("--sm-size", rand(atmosphere ? 1.7 : 1.3, atmosphere ? 3.6 : 3.2) + "px");
        mote.style.setProperty("--sm-drift", rand(-22, 22) + "px");
        mote.style.setProperty("--sm-rise", rand(24, 68) + "px");
        mote.style.setProperty("--sm-mote-time", rand(durations.dustMin, durations.dustMax) + "ms");
        mote.style.setProperty("--sm-mote-delay", -rand(0, durations.dustMin) + "ms");
        if (i % 3 === 0) mote.classList.add("sangram-motion-orange-mote");
        layer.appendChild(mote);
      }
    };
    if (features.doors) {
      root.classList.add("sangram-motion-doors");
      document.querySelectorAll(".room-card .door-graphic").forEach(graphic => {
        const layer = decorative("sangram-motion-door-dust sangram-motion-observed");
        addMotes(layer, limits.door, limits.doorLite);
        graphic.appendChild(layer);
        observedLayers.push(layer);
      });
    }
    if (features.atmosphere) {
      document.querySelectorAll(".identity, .description-main").forEach(host => {
        host.classList.add("sangram-motion-atmosphere-host");
        const layer = decorative("sangram-motion-atmosphere sangram-motion-observed");
        layer.style.setProperty("--sm-haze-time", durations.haze + "ms");
        addMotes(layer, limits.atmosphere, limits.atmosphereLite, true);
        host.appendChild(layer);
        observedLayers.push(layer);
      });
    }
    // CSS particles stay reliable even when canvas is unsupported or disabled.
    // Observe the owning container, rather than an absolute decorative layer.
    if ("IntersectionObserver" in window) {
      const atmosphereObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const layer = observedLayers.find(item => item.parentElement === entry.target);
          if (layer) layer.classList.toggle("sangram-motion-visible", entry.isIntersecting);
        }
      }, { threshold: .04 });
      observedLayers.forEach(layer => atmosphereObserver.observe(layer.parentElement));
    }
    document.addEventListener("visibilitychange", () => {
      root.classList.toggle("sangram-motion-suspended", document.hidden);
    });

    // One shared canvas for the original logo assembly and desktop cursor.
    // Dust now uses CSS behind the leaves to avoid canvas occlusion errors.
    let canvas, ctx;
    try {
      canvas = document.createElement("canvas");
      ctx = canvas.getContext("2d", { alpha: true });
      if (!ctx) return;
      canvas.className = "sangram-motion-canvas";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
    } catch {
      return; // CSS typography/doors and the original logo still work.
    }

    let viewW = 0, viewH = 0, dpr = 1, frame = 0, last = 0, disabled = false;
    let quality = 1, forceLite = false, slowFrames = 0;
    const cursor = { active: false, x: 0, y: 0, tx: 0, ty: 0, radius: CONFIG.cursor.normalRadius,
      over: false, down: false, motion: 0, elapsed: 0, idle: 0 };
    const motes = Array.from({ length: limits.cursor }, () => ({
      angle: rand(0, Math.PI * 2), distance: rand(23, 47), phase: rand(0, Math.PI * 2)
    }));
    let intro = null;
    let introCancelled = false;
    let introWatchdog = 0;
    // One short opportunity per load. A late image must not disappear again.
    const introDeadline = performance.now() + (mode === "lite" ? durations.logoLiteMax : durations.logoMax);
    let logoVisible = false;
    let logoObserver = null;
    const logo = document.querySelector(".identity .logo");

    function resizeCanvas() {
      viewW = Math.max(1, window.innerWidth);
      viewH = Math.max(1, window.innerHeight);
      // Lite mode takes an even smaller resolution; cap both modes.
      dpr = Math.min(window.devicePixelRatio || 1, mode === "lite" ? 1.25 : limits.pixelRatioCap);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();

    // Keep a static ring when the pointer rests; do not redraw the canvas
    // on every refresh for the rest of the visit.
    const cursorNeedsFrame = () => features.cursor && mode === "full" && cursor.active &&
      cursor.idle < CONFIG.cursor.idleAfter;
    const hasWork = () => Boolean(intro || cursorNeedsFrame());
    function schedule() {
      if (!disabled && !document.hidden && !frame && hasWork()) frame = requestAnimationFrame(render);
    }
    function clear() {
      ctx.clearRect(0, 0, viewW, viewH);
    }

    // Use sample color/darkness to exclude the ivory or transparent background,
    // then shuffle to distribute target points across the true logo silhouette.
    function sampleLogo(img) {
      const w = Math.min(limits.sampleWidth, img.naturalWidth);
      const h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
      const sampling = document.createElement("canvas");
      sampling.width = w;
      sampling.height = h;
      const sample = sampling.getContext("2d", { willReadFrequently: true });
      if (!sample) return [];
      sample.drawImage(img, 0, 0, w, h);
      const pixels = sample.getImageData(0, 0, w, h).data;
      const candidates = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];
        const luminance = r * .2126 + g * .7152 + b * .0722;
        if (a > 90 && (luminance < 170 || (r - b > 55 && g < 175))) {
          candidates.push({ x: (x + .5) / w, y: (y + .5) / h });
        }
      }
      const count = mode === "lite" ? limits.logoLite : limits.logo;
      // Partial Fisher-Yates: uniform picks, no duplicate target pixels.
      const n = Math.min(count, candidates.length);
      for (let i = 0; i < n; i++) {
        const j = i + Math.floor(Math.random() * (candidates.length - i));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      // Two restrained streams converge like an opening banner. Targets
      // still come from the real pixels in the original supplied logo.
      return candidates.slice(0, n).map((p, i) => ({
        ...p,
        startX: i % 2 ? rand(.78, 1.05) : rand(-.05, .22),
        startY: clamp(p.y + rand(-.55, .55), -.12, 1.12),
        bend: (i % 2 ? 1 : -1) * rand(.10, .26),
        delay: rand(0, .16) + Math.abs(p.x - .5) * .09,
        size: rand(.7, 1.65), gold: Math.random() < .36
      }));
    }

    function logoRect() {
      const r = logo.getBoundingClientRect();
      const factor = Math.min(r.width / logo.naturalWidth, r.height / logo.naturalHeight);
      const w = logo.naturalWidth * factor, h = logo.naturalHeight * factor;
      return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h };
    }

    function sessionSeen() {
      try { return sessionStorage.getItem(CONFIG.sessionKey) === "1"; } catch { return false; }
    }
    function markSession() {
      try { sessionStorage.setItem(CONFIG.sessionKey, "1"); } catch { /* private storage can be blocked */ }
    }
    function startLogo() {
      if (!features.logo || !logo || intro || introCancelled || sessionSeen() ||
          !logoVisible || !logo.complete || !logo.naturalWidth || disabled || reduced.matches || document.hidden) return;
      try {
        const duration = mode === "lite" ? durations.logoLite : durations.logo;
        if (introDeadline - performance.now() < duration) {
          introCancelled = true;
          logoObserver?.disconnect();
          return;
        }
        const targets = sampleLogo(logo);
        if (targets.length < 12) { introCancelled = true; return; }
        const rect = logoRect();
        if (rect.w < 10 || rect.h < 10) return;
        const startedAt = performance.now();
        const remaining = Math.min(introDeadline - startedAt, mode === "lite" ? durations.logoLiteMax : durations.logoMax);
        if (remaining < duration) {
          // Keep the already-visible native logo if the image/observer was late.
          introCancelled = true;
          logoObserver?.disconnect();
          return;
        }
        intro = { points: targets, startedAt, duration, settling: false };
        // Arm the independent timer BEFORE hiding the native logo. CSS has a
        // second, independent reveal deadline if JS callbacks are suspended.
        introWatchdog = setTimeout(() => finishLogo(true), remaining);
        logo.style.setProperty("--sm-logo-max-time", remaining + "ms");
        markSession();
        logo.classList.add("sangram-motion-logo-active");
        schedule();
      } catch {
        // Failure after activation must also release the real logo immediately.
        if (intro) finishLogo(true);
        else introCancelled = true;
      }
    }

    function settleLogo() {
      if (!intro || intro.settling || !logo) return;
      intro.settling = true;
      logo.classList.remove("sangram-motion-logo-active");
      logo.classList.add("sangram-motion-logo-finished", "sangram-motion-logo-settling");
    }

    function finishLogo(skip = false) {
      if (!intro) {
        if (skip) { introCancelled = true; if (features.logo && logo) markSession(); }
        return;
      }
      // Both the normal end and all cancellation paths converge on an
      // unconditional visible state, including after a partially played fade.
      clearTimeout(introWatchdog);
      introWatchdog = 0;
      introCancelled = true;
      intro = null;
      logo.classList.remove("sangram-motion-logo-active", "sangram-motion-logo-settling");
      logo.classList.add("sangram-motion-logo-finished");
      logo.style.removeProperty("--sm-logo-max-time");
      logoObserver?.disconnect();
      if (frame && !cursorNeedsFrame()) {
        cancelAnimationFrame(frame);
        frame = 0; last = 0;
      }
      // A timer/visibility skip may occur without another canvas frame.
      // Clear stranded logo particles, retaining any existing idle cursor ring.
      if (skip && !disabled) {
        try {
          clear();
          if (!document.hidden) drawCursor(0);
        } catch { /* The logo is already visible, even if the canvas failed. */ }
      }
    }

    if (features.logo && logo && !sessionSeen()) {
      // Real image load and visibility both required. No preloader or gate.
      if ("IntersectionObserver" in window) {
        logoObserver = new IntersectionObserver(([entry]) => {
          logoVisible = entry.isIntersecting;
          if (!logoVisible && intro) finishLogo(true); // user has moved on
          else if (logoVisible) startLogo();
          schedule();
        }, { threshold: .1 });
        logoObserver.observe(logo);
      } else {
        const r = logo.getBoundingClientRect();
        logoVisible = r.bottom > 0 && r.top < innerHeight;
      }
      logo.addEventListener("load", startLogo, { once: true });
      logo.addEventListener("error", () => { introCancelled = true; }, { once: true });
      startLogo();
      // No preventDefault: any click/tap/key skips, but the original action still runs.
      document.addEventListener("pointerdown", () => finishLogo(true), { passive: true, once: true });
      document.addEventListener("keydown", () => finishLogo(true), { once: true });
    }

    if (features.cursor) {
      window.addEventListener("pointermove", e => {
        if (mode !== "full" || e.pointerType === "touch" || reduced.matches || disabled) return;
        if (!cursor.active) { cursor.x = e.clientX; cursor.y = e.clientY; }
        cursor.active = true;
        cursor.idle = 0;
        cursor.tx = e.clientX;
        cursor.ty = e.clientY;
        cursor.over = Boolean(e.target.closest?.("a, button, summary, .room-card, input, select, textarea, [role=button]"));
        cursor.down = (e.buttons & 1) !== 0;
        schedule();
      }, { passive: true });
      window.addEventListener("pointerdown", () => { cursor.down = true; cursor.idle = 0; schedule(); }, { passive: true });
      window.addEventListener("pointerup", () => { cursor.down = false; cursor.idle = 0; schedule(); }, { passive: true });
      const hideCursor = () => {
        cursor.active = false;
        // The idle canvas may have no scheduled frame to clear it.
        if (!disabled && !intro) clear();
      };
      window.addEventListener("pointercancel", hideCursor, { passive: true });
      document.addEventListener("pointerout", e => { if (!e.relatedTarget) hideCursor(); }, { passive: true });
      window.addEventListener("blur", hideCursor);
    }

    function drawLogo(now) {
      if (!intro || !logoVisible) return;
      const r = logoRect();
      if (r.y + r.h < 0 || r.y > viewH || r.w < 1) { finishLogo(true); return; }
      // Intro duration is wall-clock elapsed time, never accumulated capped
      // frame deltas. Cursor smoothing and the original FPS guard stay intact.
      const progress = clamp((now - intro.startedAt) / intro.duration, 0, 1);
      const revealAt = mode === "lite" ? .60 : .82;
      const fade = progress > revealAt ? clamp((1 - progress) / (1 - revealAt), 0, 1) : 1;
      if (progress >= revealAt) settleLogo();
      ctx.save();
      // Contain the effect around its image box; never obscure surrounding text.
      ctx.beginPath();
      ctx.rect(r.x - 12, r.y - 12, r.w + 24, r.h + 24);
      ctx.clip();
      const cap = Math.floor((mode === "lite" ? limits.logoLite : limits.logo) * quality);
      const count = Math.min(cap, intro.points.length);
      // Two color batches, short trails on a sparse subset, no blur/filter.
      for (const gold of [false, true]) {
        const color = gold ? colors.gold : colors.orange;
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.lineWidth = .7;
        for (let i = 0; i < count; i++) {
          const p = intro.points[i];
          if (p.gold !== gold) continue;
          const local = clamp((progress - p.delay) / (1 - p.delay) * 1.18, 0, 1);
          const t = easeOut(local);
          const x = r.x + lerp(p.startX, p.x, t) * r.w;
          const arc = 4 * t * (1 - t) * p.bend;
          const y = r.y + (lerp(p.startY, p.y, t) + arc) * r.h;
          if (mode === "full" && i % 7 === 0 && local > .03 && local < .91) {
            const tail = easeOut(Math.max(0, local - .045));
            ctx.globalAlpha = .18 * fade;
            ctx.beginPath();
            const tailArc = 4 * tail * (1 - tail) * p.bend;
            ctx.moveTo(r.x + lerp(p.startX, p.x, tail) * r.w, r.y + (lerp(p.startY, p.y, tail) + tailArc) * r.h);
            ctx.lineTo(x, y); ctx.stroke();
          }
          ctx.globalAlpha = fade * (.44 + .45 * t);
          ctx.fillRect(x, y, p.size, p.size);
        }
      }
      ctx.restore();
      if (progress >= 1) finishLogo();
    }

    function drawCursor(dt) {
      if (!cursor.active || mode !== "full" || !features.cursor) return;
      const c = cursor, f = 1 - Math.pow(1 - CONFIG.cursor.follow, dt / 16.67);
      const distance = Math.hypot(c.tx - c.x, c.ty - c.y);
      c.x = lerp(c.x, c.tx, f);
      c.y = lerp(c.y, c.ty, f);
      const target = c.down ? CONFIG.cursor.downRadius : c.over ? CONFIG.cursor.activeRadius : CONFIG.cursor.normalRadius;
      c.radius = lerp(c.radius, target, f);
      c.motion = lerp(c.motion, Math.min(distance * .34, 15), f);
      c.elapsed += dt;
      c.idle += dt;
      ctx.save();
      ctx.strokeStyle = colors.gold; ctx.lineWidth = 1.1; ctx.globalAlpha = c.over ? .69 : .45;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = colors.orange; ctx.globalAlpha = .55;
      ctx.beginPath(); ctx.arc(c.x, c.y, 1.45, 0, Math.PI * 2); ctx.fill();
      // Localized motes only: motion pushes the nearby dust slightly outward.
      ctx.fillStyle = colors.gold;
      const n = Math.max(2, Math.floor(limits.cursor * quality));
      for (let i = 0; i < n; i++) {
        const p = motes[i], drift = Math.sin(c.elapsed * .0012 + p.phase) * 4;
        const radius = Math.max(c.radius + 7, p.distance + drift + c.motion);
        ctx.globalAlpha = .19 + .12 * (Math.sin(c.elapsed * .001 + p.phase) + 1) / 2;
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(p.angle) * radius, c.y + Math.sin(p.angle) * radius, .8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function render(now) {
      frame = 0;
      if (disabled || document.hidden) { last = 0; return; }
      const raw = last ? now - last : 16.67;
      const dt = clamp(raw, 1, 65);
      last = now;
      // Sustained missed frames reduce draw count; further degradation selects
      // lite (cursor off; max ~40 total NEW particles). Original effects untouched.
      slowFrames = raw > CONFIG.fps.badFrameMs ? slowFrames + 1 : Math.max(0, slowFrames - 2);
      if (slowFrames >= CONFIG.fps.consecutive) {
        slowFrames = 0;
        if (quality === 1) quality = .5;
        else if (mode === "full") {
          mode = "lite"; forceLite = true; cursor.active = false;
          root.dataset.sangramMotion = mode; setCSS(); resizeCanvas();
        } else quality = .5;
      }
      try {
        clear();
        drawLogo(now);
        drawCursor(dt);
      } catch {
        disableCanvas();
        return;
      }
      if (hasWork()) schedule();
      else {
        // Preserve the final static ring; clear only when it is not needed.
        if (!(features.cursor && mode === "full" && cursor.active)) clear();
        last = 0;
      }
    }

    function disableCanvas() {
      disabled = true;
      if (frame) cancelAnimationFrame(frame);
      frame = 0; last = 0;
      finishLogo(true);
      cursor.active = false;
      canvas.remove();
      logoObserver?.disconnect();
    }

    let resizeFrame = 0;
    window.addEventListener("resize", () => {
      if (disabled || resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        if (disabled) return;
        mode = forceLite ? "lite" : strength();
        root.dataset.sangramMotion = mode;
        if (mode !== "full") cursor.active = false;
        setCSS(); resizeCanvas(); schedule();
      });
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
      root.classList.toggle("sangram-motion-suspended", document.hidden);
      if (document.hidden) {
        // Do not resume a half-hidden logo after a background-tab suspension.
        if (intro) finishLogo(true);
        if (frame) cancelAnimationFrame(frame);
        frame = 0; last = 0; slowFrames = 0;
        if (!disabled) clear();
      } else {
        startLogo(); // Only within the initial deadline, if not yet attempted.
        schedule();
      }
    });

    const onMotionPreference = () => {
      if (!reduced.matches) return;
      root.dataset.sangramMotion = "off";
      scrollObserver?.disconnect();
      // Existing reduced-motion styles still apply. Safest: remove new canvas,
      // leave visible content and turn off decorative door layers.
      root.classList.remove("sangram-motion-doors");
      disableCanvas();
    };
    if (reduced.addEventListener) reduced.addEventListener("change", onMotionPreference);
    else if (reduced.addListener) reduced.addListener(onMotionPreference);
  }

  // Original script.js registers and runs first. Isolate errors entirely.
  const safelyBoot = () => {
    try { boot(); }
    catch (error) {
      // No dependencies, errors must never interfere with the original website.
      console.warn("SANGRAM motion enhancement skipped:", error);
      document.querySelectorAll(".sangram-motion-logo-active").forEach(el => {
        el.classList.remove("sangram-motion-logo-active");
        el.classList.add("sangram-motion-logo-finished");
      });
      document.querySelector(".sangram-motion-canvas")?.remove();
    }
  };
  if (document.readyState === "complete") safelyBoot();
  else document.addEventListener("DOMContentLoaded", safelyBoot, { once: true });
})();

/* SANGRAM-MOTION — Phase 2, isolated additive layer. */
(() => {
  'use strict';
  const PHASE2 = { tilt: 6, magnet: 6, follow: .18, flip: 460, flipLite: 300, embers: 12, gold: '#C9A24B', orange: '#e94b1b', ink: true, cards: true, buttons: true, clock: true, finale: true };
  function init() {
    const root = document.documentElement;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const full = () => !reduce.matches && fine.matches && root.dataset.sangramMotion === 'full' && innerWidth > 860;
    root.style.setProperty('--sm2-gold', PHASE2.gold);
    root.style.setProperty('--sm2-orange', PHASE2.orange);
    root.style.setProperty('--sm2-flip', PHASE2.flip + 'ms');
    const visible = new Set(), moving = new Map(), flips = new Map();
    let raf = 0, lastFrame = 0;
    const reset = el => {
      el.style.removeProperty('--sm2-x'); el.style.removeProperty('--sm2-y');
      el.style.removeProperty('--sm2-rx'); el.style.removeProperty('--sm2-ry');
      el.style.removeProperty('--sm2-light-x'); el.style.removeProperty('--sm2-light-y');
      el.classList.remove('b2-tracking');
    };
    // A decorative split-flap overlay is a sibling of the live digit span.
    // No timer writes, accessible text, IDs, or event boundaries are changed.
    function clearFlip(unit) {
      const active = flips.get(unit);
      if (!active) return;
      clearTimeout(active.cleanup);
      active.overlay.remove();
      flips.delete(unit);
    }
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(e => {
      e.target.classList.toggle('sm2-visible', e.isIntersecting);
      if(e.isIntersecting) visible.add(e.target); else { visible.delete(e.target); moving.delete(e.target); reset(e.target); clearFlip(e.target); }
    })) : null;
    const watch = el => { if(observer) observer.observe(el); else { visible.add(el); el.classList.add('sm2-visible'); } };
    function tick(now) {
      raf = 0;
      if(document.hidden || !full()) { moving.forEach((_,el)=>reset(el)); moving.clear(); lastFrame = 0; return; }
      const dt = lastFrame ? Math.max(1, Math.min(48, now - lastFrame)) : 16.67;
      lastFrame = now;
      const follow = 1 - Math.pow(1 - PHASE2.follow, dt / 16.67);
      let pending = false;
      moving.forEach((s,el) => {
        if(!visible.has(el)) { reset(el); moving.delete(el); return; }
        s.x += (s.tx-s.x)*follow; s.y += (s.ty-s.y)*follow;
        if(s.card) { el.style.setProperty('--sm2-rx', (-s.y*PHASE2.tilt)+'deg'); el.style.setProperty('--sm2-ry',(s.x*PHASE2.tilt)+'deg'); }
        else { el.style.setProperty('--sm2-x', (s.x*PHASE2.magnet)+'px'); el.style.setProperty('--sm2-y',(s.y*PHASE2.magnet)+'px'); }
        el.style.setProperty('--sm2-light-x',(50+s.x*40)+'%'); el.style.setProperty('--sm2-light-y',(50+s.y*40)+'%');
        if(Math.abs(s.tx-s.x)+Math.abs(s.ty-s.y)>.004) pending=true;
        else if(!s.tx&&!s.ty) { reset(el); moving.delete(el); }
      });
      if(pending) raf=requestAnimationFrame(tick);
      else lastFrame = 0;
    }
    const schedule=()=>{if(!raf&&!document.hidden) raf=requestAnimationFrame(tick);};
    function interactive(el,card) {
      watch(el); el.classList.add(card?'sm2-card':'sm2-magnet');
      el.addEventListener('pointermove', e=>{
        if(!full()||e.pointerType==='touch'||!visible.has(el)) return;
        const r=el.getBoundingClientRect(), clamp=v=>Math.max(-1,Math.min(1,v));
        const s=moving.get(el)||{x:0,y:0,card};
        if (!r.width || !r.height) return;
        // Measure around the untranslated button to avoid magnetic feedback.
        const offsetX = card ? 0 : s.x*PHASE2.magnet;
        const offsetY = card ? 0 : s.y*PHASE2.magnet;
        s.tx=clamp((e.clientX-r.left-r.width/2+offsetX)/(r.width/2));
        s.ty=clamp((e.clientY-r.top-r.height/2+offsetY)/(r.height/2));
        el.classList.add('b2-tracking');
        moving.set(el,s); schedule();
      },{passive:true});
      const release=()=>{const s=moving.get(el);if(s){s.tx=s.ty=0;schedule();}};
      el.addEventListener('pointerleave',release);
      el.addEventListener('pointercancel',release);
      el.addEventListener('blur',release);
    }
    if(PHASE2.cards) document.querySelectorAll('.room-card').forEach(el=>interactive(el,true));
    if(PHASE2.buttons) document.querySelectorAll('.big-cta').forEach(el=>interactive(el,false));
    function animateClock(el, unit, previous, next) {
      clearFlip(unit);
      if (reduce.matches || document.hidden || !visible.has(unit) || root.dataset.sangramMotion === 'off') return;
      // Get the exact live glyph metrics instead of hard-coding a panel size.
      const rect = el.getBoundingClientRect();
      if (!rect.height || !rect.width) return;
      const duration = full() ? PHASE2.flip : PHASE2.flipLite;
      const css = getComputedStyle(el);
      const overlay = document.createElement('div');
      overlay.className = 'b2-clock-overlay';
      overlay.setAttribute('aria-hidden','true');
      overlay.style.setProperty('--b2-flip-time', duration+'ms');
      overlay.style.height = rect.height+'px';
      overlay.style.fontFamily = css.fontFamily;
      overlay.style.fontSize = css.fontSize;
      overlay.style.fontWeight = css.fontWeight;
      overlay.style.lineHeight = css.lineHeight;
      overlay.style.letterSpacing = css.letterSpacing;
      const panel = (cls, value) => {
        const half = document.createElement('div');
        half.className = 'b2-clock-half '+cls;
        const glyph = document.createElement('b');
        glyph.textContent = value;
        half.appendChild(glyph);
        overlay.appendChild(half);
      };
      panel('b2-clock-hold', previous);
      panel('b2-clock-fall', previous);
      panel('b2-clock-rise', next);
      unit.appendChild(overlay);
      // One finite animation per real digit change; the timer stays independent.
      const cleanup = setTimeout(()=>clearFlip(unit),duration+35);
      flips.set(unit,{overlay,cleanup});
    }
    if(PHASE2.clock) document.querySelectorAll('#days,#hours,#minutes,#seconds').forEach(el=>{
      const unit=el.closest('.countdown-unit'); if(!unit)return; unit.classList.add('sm2-clock'); watch(unit);
      let previous=el.textContent;
      // MutationObserver is optional: the real live digits remain static if unavailable.
      if (typeof MutationObserver !== 'function') return;
      new MutationObserver(()=>{
        const next=el.textContent;
        if(next===previous)return;
        const old=previous;
        previous=next;
        animateClock(el,unit,old,next);
      }).observe(el,{childList:true,characterData:true,subtree:true});
    });
    const finale=document.querySelector('.registration-inner');
    if(finale&&PHASE2.finale){finale.classList.add('sm2-finale');watch(finale);const layer=document.createElement('div');layer.className='sm2-embers';layer.setAttribute('aria-hidden','true');for(let i=0;i<PHASE2.embers;i++){const dot=document.createElement('i');dot.style.cssText=`--x:${(i*37)%97}%;--y:${(i*23)%95}%;--delay:${-i*.81}s;--duration:${7+i%5}s`;layer.append(dot);}finale.append(layer);}
    if(PHASE2.ink){const area=document.querySelector('.description-section');if(area){area.classList.add('sm2-ink');watch(area);area.addEventListener('pointermove',e=>{if(!full()||!visible.has(area))return;const r=area.getBoundingClientRect();area.style.setProperty('--sm2-ink-x',((e.clientX-r.left)/r.width-.5)*18+'px');area.style.setProperty('--sm2-ink-y',((e.clientY-r.top)/r.height-.5)*12+'px');},{passive:true});}}
    const stop=()=>{
      if(raf)cancelAnimationFrame(raf);
      raf=0;lastFrame=0;moving.forEach((_,el)=>reset(el));moving.clear();
      for (const unit of flips.keys()) clearFlip(unit);
    };
    document.addEventListener('visibilitychange',()=>{root.classList.toggle('sm2-paused',document.hidden);if(document.hidden)stop();});
    reduce.addEventListener?.('change',stop); fine.addEventListener?.('change',stop); window.addEventListener('resize',stop,{passive:true});
    window.addEventListener('blur',stop);
    // Reset translations on a scroll without interrupting the countdown overlay.
    window.addEventListener('scroll',()=>{
      if(!moving.size)return;
      if(raf)cancelAnimationFrame(raf);
      raf=0;lastFrame=0;moving.forEach((_,el)=>reset(el));moving.clear();
    },{passive:true});
  }
  const boot=()=>{try{init();}catch(e){console.warn('SANGRAM Phase 2 skipped:',e);}};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();

/* SANGRAM Phase 3 — no changes to existing timers or interaction handlers. */
(()=>{
 'use strict';
 const config={progress:true,entry:true,grain:true,depth:true,dust:true,emphasis:true,photos:true,nav:true,counters:true,sound:true,depthPx:9,dustCounts:[7,5,8,4],countMs:700};
 function boot(){
 const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const full=()=>!reduced.matches&&root.dataset.sangramMotion==='full'&&innerWidth>860;
 const decorative=(cls,parent=document.body)=>{const e=document.createElement('div');e.className=cls;e.setAttribute('aria-hidden','true');parent.append(e);return e;};
 if(config.progress)decorative('sm3-progress');
 if(config.entry&&!reduced.matches){const e=decorative('sm3-curtain');setTimeout(()=>e.remove(),800);}
 if(config.grain)decorative('sm3-grain');
 const sections=[...document.querySelectorAll('.description-section,.rooms-section,.awards-section,.why-section')];
 const active=new Set();const depths=new Map();
 const io='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{target.classList.toggle('sm3-inview',isIntersecting);if(isIntersecting)active.add(target);else active.delete(target);})):null;
 sections.forEach((s,i)=>{if(!io)return;if(getComputedStyle(s).position==='static')s.style.position='relative';io.observe(s);if(config.dust){const layer=decorative('sm3-atmosphere',s);for(let j=0;j<config.dustCounts[i%4];j++){const dot=document.createElement('i');dot.style.cssText=`--x:${(j*37+13)%96}%;--y:${(j*29+17)%94}%;--duration:${8+j%4}s;--delay:${-j*1.3}s`;layer.append(dot);}}if(config.depth)depths.set(s,decorative('sm3-depth',s));});
 const nav=[...document.querySelectorAll('nav, .sticky-nav, .site-nav, .site-navigation, .site-header')].find(e=>['fixed','sticky'].includes(getComputedStyle(e).position));
 if(nav&&config.nav)nav.classList.add('sm3-nav');
 let previous=scrollY, frame=0;
 function update(){frame=0;const y=Math.max(0,scrollY),max=Math.max(1,root.scrollHeight-innerHeight);if(config.progress)root.style.setProperty('--sm3-progress',Math.min(1,y/max));if(nav&&config.nav){nav.classList.toggle('sm3-scrolled',y>40);if(!full()||y<100||nav.matches(':focus-within')||nav.querySelector('[aria-expanded="true"]'))nav.classList.remove('sm3-away');else if(Math.abs(y-previous)>5){nav.classList.toggle('sm3-away',y>previous);previous=y;}}if(full())active.forEach(s=>{const d=depths.get(s);if(d){const r=s.getBoundingClientRect();d.style.setProperty('--sm3-depth',Math.max(-config.depthPx,Math.min(config.depthPx,(r.top+r.height/2-innerHeight/2)*.025))+'px');}});}
 const schedule=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(update);};
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});schedule();
 const once='IntersectionObserver'in window?new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{if(!isIntersecting)return;once.unobserve(target);if(target.classList.contains('sm3-emphasis'))target.classList.add('sm3-seen');else if(target.tagName==='IMG'){if(full())target.classList.add('sm3-photo');}else if(config.counters&&!reduced.matches&&!document.hidden&&target.animate){/* Visual counter accent; original text remains available to assistive technology. */target.animate([{opacity:.65,scale:'.96'},{opacity:1,scale:'1'}],{duration:config.countMs,easing:'ease-out'});}}),{threshold:.15}):null;
 if(once){if(config.emphasis)document.querySelectorAll('.hero-title em,.section-heading h2 em,.registration-inner h2 em').forEach(e=>{e.classList.add('sm3-emphasis');once.observe(e);});if(config.photos)document.querySelectorAll('main img:not(.logo):not(.committee-emblem)').forEach(e=>{if(!e.complete)e.loading='lazy';once.observe(e);});if(config.counters)document.querySelectorAll('.award strong').forEach(e=>once.observe(e));}
 document.querySelectorAll('footer a,.quick-link').forEach(e=>e.classList.add('sm3-link'));
 if(config.sound){const host=document.querySelector('footer');if(host){const b=document.createElement('button');b.type='button';b.className='sm3-sound';b.textContent='Sound: off';b.setAttribute('aria-pressed','false');host.append(b);let enabled=false,ctx;const tone=(freq,duration)=>{if(!enabled||!ctx||ctx.state!=='running'||document.hidden||reduced.matches)return;const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.type='triangle';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.55,t+duration);g.gain.setValueAtTime(.018,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+duration);};b.addEventListener('click',async()=>{try{if(!enabled){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio){b.disabled=true;b.textContent='Sound unavailable';return;}ctx=ctx||new Audio();await ctx.resume();enabled=true;}else{enabled=false;await ctx.suspend();}b.textContent='Sound: '+(enabled?'on':'off');b.setAttribute('aria-pressed',String(enabled));}catch{enabled=false;b.textContent='Sound: off';b.setAttribute('aria-pressed','false');}});document.querySelectorAll('.room-card').forEach(e=>{e.addEventListener('pointerenter',()=>{if(full())tone(115,.22);},{passive:true});e.addEventListener('click',()=>{if(!full())tone(115,.22);});});const sec=document.querySelector('#seconds');if(sec){let old=sec.textContent;new MutationObserver(()=>{const next=sec.textContent;if(next!==old){old=next;const r=sec.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0)tone(280,.055);}}).observe(sec,{childList:true,subtree:true,characterData:true});}}}
 document.addEventListener('visibilitychange',()=>{root.classList.toggle('sm3-paused',document.hidden);if(!document.hidden)schedule();});
 reduced.addEventListener?.('change',()=>{nav?.classList.remove('sm3-away');schedule();});
 }
 const safe=()=>{try{boot();}catch(e){console.warn('SANGRAM Phase 3 skipped:',e);}};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',safe,{once:true});else safe();
})();

/* SANGRAM V2 — Batch 2: polish the existing interaction surfaces.
   No timers, routes, form destinations, or base interaction handlers replaced. */
(() => {
  "use strict";
  const BATCH2 = {
    nav: true, doorFocus: true, currencyVisibility: true, grainIdle: true,
    navGlideMs: 260, menuEnterMs: 210, grainIdleMs: 280
  };

  function boot() {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 861px)");
    root.style.setProperty("--b2-nav-time", BATCH2.navGlideMs + "ms");
    root.style.setProperty("--b2-menu-time", BATCH2.menuEnterMs + "ms");

    // Unstick visual hover/focus on touch after a second tap. The existing
    // door-open class, keyboard toggle, focus ring and hover handlers are
    // still the authority. Escape closes the visual state until re-entered.
    if (BATCH2.doorFocus) {
      document.querySelectorAll(".room-card").forEach(card => {
        card.classList.add("b2-door-visual");
        const reenter = () => card.classList.remove("b2-door-dismissed");
        card.addEventListener("pointerenter", reenter, { passive: true });
        card.addEventListener("focusin", reenter);
        card.addEventListener("focusout", reenter);
        card.addEventListener("keydown", event => {
          if (event.key === "Escape") card.classList.add("b2-door-dismissed");
          else if (event.key === "Enter" || event.key === " ") {
            // The original key handler already toggled door-open. Match that
            // state visually even when keyboard focus remains on the card.
            card.classList.toggle("b2-door-dismissed", !card.classList.contains("door-open"));
          }
        });
        // A deliberate touch tap retakes control after a keyboard dismissal.
        card.addEventListener("pointerdown", reenter, { passive: true });
      });
    }

    // The original notes and coins keep their counts, speed, random delay,
    // artwork, trajectory and keyframes. Pause only out of sight or hidden.
    const awards = document.querySelector(".awards-section");
    if (BATCH2.currencyVisibility && awards && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          entry.target.classList.toggle("b2-money-inview", entry.isIntersecting);
        }
      }, { threshold: 0 });
      observer.observe(awards);
      root.classList.add("b2-currency-managed");
    }

    // Preserve the film grain look, but animate it only during scrolling.
    // No additional canvas/particles are created by this Batch.
    let grainTimeout = 0;
    function freezeGrain() {
      clearTimeout(grainTimeout);
      grainTimeout = 0;
      root.classList.remove("b2-grain-active");
    }
    if (BATCH2.grainIdle) {
      root.classList.add("b2-grain-managed");
      window.addEventListener("scroll", () => {
        if (document.hidden || reduced.matches || root.dataset.sangramMotion !== "full") return;
        if (!grainTimeout) root.classList.add("b2-grain-active");
        clearTimeout(grainTimeout);
        grainTimeout = setTimeout(freezeGrain, BATCH2.grainIdleMs);
      }, { passive: true });
    }

    const updateVisibility = () => {
      root.classList.toggle("b2-tab-hidden", document.hidden);
      if (document.hidden) freezeGrain();
    };
    document.addEventListener("visibilitychange", updateVisibility);
    updateVisibility();
    reduced.addEventListener?.("change", freezeGrain);

    if (!BATCH2.nav) return;
    const nav = document.getElementById("section-navigation");
    const trigger = document.querySelector(".menu-toggle");
    if (!nav || !trigger) return;
    const links = Array.from(nav.querySelectorAll("a[href^='#']"));
    if (!links.length) return;

    // Move one decorative highlight behind the current/hovered link. The
    // existing active-section script still sets aria-current and handles all
    // navigation. The registration link retains its stronger dark CTA.
    const pill = document.createElement("i");
    pill.className = "b2-nav-glide";
    pill.setAttribute("aria-hidden", "true");
    nav.appendChild(pill);
    nav.classList.add("b2-nav-enhanced");
    let hovered = null, focused = null, raf = 0;
    const usable = link => link && !link.classList.contains("nav-register");
    function measure() {
      raf = 0;
      if (!desktop.matches) {
        pill.classList.remove("b2-nav-visible");
        if (trigger.getAttribute("aria-expanded") === "true") {
          const target = trigger.getBoundingClientRect();
          const menu = nav.getBoundingClientRect();
          if (menu.width > 0) {
            nav.style.setProperty("--b2-menu-origin", `${target.left + target.width / 2 - menu.left}px ${target.top + target.height / 2 - menu.top}px`);
          }
        }
        return;
      }
      const active = links.find(link => link.getAttribute("aria-current") === "location");
      const candidate = hovered || focused || active;
      if (!usable(candidate) || document.hidden) {
        pill.classList.remove("b2-nav-visible");
        return;
      }
      const box = candidate.getBoundingClientRect();
      const host = nav.getBoundingClientRect();
      if (!box.width || !host.width) return;
      pill.style.setProperty("--b2-nav-x", (box.left - host.left - 6) + "px");
      pill.style.setProperty("--b2-nav-width", (box.width + 12) + "px");
      pill.classList.add("b2-nav-visible");
    }

    function schedule() {
      if (!raf && !document.hidden) raf = requestAnimationFrame(measure);
    }
    links.forEach(link => {
      link.addEventListener("pointerenter", event => {
        if (event.pointerType === "touch") return;
        hovered = link; schedule();
      }, { passive: true });
      link.addEventListener("pointerleave", () => {
        if (hovered === link) hovered = null;
        schedule();
      }, { passive: true });
      link.addEventListener("focusin", () => { focused = link; schedule(); });
      link.addEventListener("focusout", () => {
        if (focused === link) focused = null;
        schedule();
      });
    });
    // The source menu's existing click listener runs first. The origin is
    // measured synchronously before the browser paints its open animation.
    trigger.addEventListener("click", () => {
      if (raf) cancelAnimationFrame(raf);
      measure();
    });
    if (typeof MutationObserver === "function") {
      const observer = new MutationObserver(schedule);
      // Do not observe the pill: its own class updates must not feed back.
      links.forEach(link => observer.observe(link, { attributes: true, attributeFilter: ["aria-current"] }));
      observer.observe(trigger, { attributes: true, attributeFilter: ["aria-expanded"] });
    }
    window.addEventListener("resize", () => { hovered = null; schedule(); }, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    desktop.addEventListener?.("change", schedule);
    document.fonts?.ready.then(schedule).catch(() => {});
    schedule();
  }

  function safeBoot() {
    try { boot(); }
    catch (error) { console.warn("SANGRAM Batch 2 polish skipped:", error); }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", safeBoot, { once:true });
  else safeBoot();
})();
