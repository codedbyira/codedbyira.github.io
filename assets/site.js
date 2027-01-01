(() => {
  /* Mobile menu */
  const setMenu = (header, open) => {
    const button = header.querySelector('.sp-burger');
    const drawer = header.querySelector('.sp-drawer');
    if (!button || !drawer) return;
    button.setAttribute('aria-expanded', String(open));
    drawer.hidden = !open;
  };

  document.addEventListener('click', (event) => {
    const burger = event.target.closest('.sp-burger');
    document.querySelectorAll('.sp-header').forEach((header) => {
      if (burger && header.contains(burger)) {
        setMenu(header, burger.getAttribute('aria-expanded') !== 'true');
      } else if (!event.target.closest('.sp-drawer') || event.target.closest('.sp-drawer a')) {
        setMenu(header, false);
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    document.querySelectorAll('.sp-header').forEach((header) => {
      const button = header.querySelector('.sp-burger');
      if (button?.getAttribute('aria-expanded') !== 'true') return;
      setMenu(header, false);
      button.focus();
    });
  });

  /* Testimonial dots: one per visible page */
  const initSlider = (root) => {
    const track = root.querySelector('.sp-love__track');
    const dots = root.querySelector('.sp-love__dots');
    if (!track || !dots || root.dataset.ready) return;
    root.dataset.ready = 'true';
    let pages = 0;

    const current = () => {
      const max = track.scrollWidth - track.clientWidth;
      return max > 0 ? Math.round((track.scrollLeft / max) * (pages - 1)) : 0;
    };
    const mark = () => {
      const active = current();
      [...dots.children].forEach((dot, i) => dot.setAttribute('aria-current', String(i === active)));
    };
    const build = () => {
      const count = track.children.length;
      if (!count || !track.clientWidth) return;
      const perView = Math.max(1, Math.round(track.clientWidth / track.children[0].offsetWidth));
      const next = count - perView + 1;
      if (next !== pages) {
        pages = next;
        dots.replaceChildren();
        for (let i = 0; pages > 1 && i < pages; i++) {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.setAttribute('aria-label', `${dots.dataset.label} ${i + 1}`);
          dot.addEventListener('click', () => {
            const max = track.scrollWidth - track.clientWidth;
            track.scrollTo({ left: (max * i) / (pages - 1), behavior: 'smooth' });
          });
          dots.append(dot);
        }
      }
      mark();
    };

    track.addEventListener('scroll', () => requestAnimationFrame(mark), { passive: true });
    new ResizeObserver(build).observe(track);
  };

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canMove = () => document.body.classList.contains('sp-motion') && !still.matches;

  /* Numbers roll like a slot machine, then turn back into plain text */
  const rollNumber = (el) => {
    const text = el.textContent;
    if (!/\d/.test(text)) return;
    el.setAttribute('aria-label', text);
    el.replaceChildren();
    const rolls = [];
    [...text].forEach((char, index) => {
      if (!/\d/.test(char)) return el.append(char);
      const slot = document.createElement('span');
      const reel = document.createElement('span');
      slot.className = 'sp-slot';
      reel.className = 'sp-slot__reel';
      slot.setAttribute('aria-hidden', 'true');
      const steps = 20 + Number(char);
      for (let i = 0; i <= steps; i++) {
        const digit = document.createElement('span');
        digit.textContent = i % 10;
        reel.append(digit);
      }
      slot.append(reel);
      el.append(slot);
      rolls.push(reel.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${steps}em)` }], { duration: 1500 + index * 350, easing: 'cubic-bezier(0.15, 0.85, 0.2, 1)', fill: 'forwards' }).finished);
    });
    Promise.allSettled(rolls).then(() => {
      el.textContent = text;
      el.removeAttribute('aria-label');
    });
  };

  /* Split text into letters for the heading effects. Screen readers still get the whole sentence. */
  const split = (el) => {
    if (el.dataset.split) return;
    el.dataset.split = 'true';
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    let count = 0;
    const walk = (parent) => {
      [...parent.childNodes].forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          node.setAttribute('aria-hidden', 'true');
          if (!node.matches('.sp-script, svg')) walk(node);
          return;
        }
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) return;
        const parts = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (!part.trim()) return parts.append(' ');
          const word = document.createElement('span');
          word.className = 'sp-word';
          word.setAttribute('aria-hidden', 'true');
          [...part].forEach((char) => {
            const letter = document.createElement('span');
            letter.className = 'sp-letter';
            letter.textContent = char;
            letter.style.setProperty('--i', count++);
            word.append(letter);
          });
          parts.append(word);
        });
        node.replaceWith(parts);
      });
    };
    walk(el);
  };

  /* Scroll animation: only for content below the first screen. Not used in the theme editor. */
  const GROUPS = [
    ['.sp-panel[data-sp-reveal], .sp-love[data-sp-reveal], .sp-cta__contacts, .sp-ai__chat', '', 0],
    ['.sp-h2:not(.sp-stats__title), .sp-ai__title', 'sp-in--flip', 0],
    ['.sp-cta__title', 'sp-in--bounce', 0],
    ['.sp-stats__title, .sp-about__hi, .sp-about__role', 'sp-in--wipe', 0],
    ['.sp-cta__script', '', 0],
    ['.sp-proj', 'sp-in--deal', 0.09],
    ['.sp-about__img', 'sp-in--open', 0],
    ['.sp-about__list li, .sp-edu li', 'sp-in--left', 0.08],
    ['.sp-serv li', 'sp-in--turn', 0.09],
    ['.sp-ai__uses li', 'sp-in--hinge', 0.12],
    ['.sp-tools__group li, .sp-ai__tools li', 'sp-in--drop', 0.07],
    ['.sp-stat, .sp-quote, .sp-cta__sun', 'sp-in--pop', 0.08],
    ['.sp-cta__card', 'sp-in--swing', 0],
    ['.sp-time > li', '', 0.1],
  ];
  let showRest = () => {};
  const initReveal = (root) => {
    if (!canMove() || window.Shopify?.designMode) return;
    const show = (target) => {
        observer.unobserve(target);
        target.classList.remove('sp-wait');
        target.classList.add('sp-in');
        const number = target.querySelector(':scope > .sp-stat__num');
        if (number) rollNumber(number);
        if (target.matches('.sp-cta__card')) setTimeout(() => burst(target), 700);
    };
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && show(entry.target)),
      { threshold: 0.05, rootMargin: '0px 0px -14% 0px' }
    );
    /* At the very end of the page nothing may stay hidden */
    showRest = () => document.querySelectorAll('.sp-wait').forEach((el) => {
      const box = el.getBoundingClientRect();
      if (box.top < window.innerHeight && box.left < window.innerWidth) show(el);
    });
    GROUPS.forEach(([selector, style, step]) => {
      root.querySelectorAll(selector).forEach((el) => {
        const box = el.getBoundingClientRect();
        if (box.top < window.innerHeight) return;
        const place = [...el.parentElement.children].indexOf(el) % 8;
        el.style.setProperty('--d', `${(place * step).toFixed(2)}s`);
        if (style) el.classList.add(style);
        if (style === 'sp-in--flip' || style === 'sp-in--bounce') split(el);
        if (style === 'sp-in--deal') {
          /* Every card starts from the middle of the row, like a deck */
          const deck = el.parentElement.getBoundingClientRect();
          const swipe = el.parentElement.scrollWidth > deck.width + 4;
          el.style.setProperty('--fx', swipe ? '90px' : `${Math.round(deck.left + deck.width / 2 - box.left - box.width / 2)}px`);
          el.style.setProperty('--fy', swipe ? '20px' : '120px');
          el.style.setProperty('--fr', `${swipe ? 10 : (place % 4) * 9 - 14}deg`);
        }
        el.classList.add('sp-wait');
        observer.observe(el);
      });
    });
  };

  /* Hero shapes follow the mouse */
  const initParallax = (hero) => {
    if (!canMove() || !window.matchMedia('(hover: hover)').matches) return;
    hero.addEventListener('pointermove', (event) => {
      const box = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
      hero.style.setProperty('--my', ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
    }, { passive: true });
  };

  /* ---- Creative hover, mouse devices only ---- */
  const hasMouse = window.matchMedia('(hover: hover)');

  /* Headline: letters fly apart on scroll, and jump under the mouse */
  const initTitle = (title) => {
    if (!canMove() || window.Shopify?.designMode) return;
    split(title);
    title.querySelectorAll('.sp-letter').forEach((letter, i) => {
      const side = i % 2 ? 1 : -1;
      letter.style.setProperty('--lx', Math.round(side * (60 + Math.random() * 220)));
      letter.style.setProperty('--ly', Math.round(-80 - Math.random() * 260));
      letter.style.setProperty('--lr', Math.round(side * (40 + Math.random() * 140)));
    });
    if (!hasMouse.matches) return;
    title.addEventListener('pointerover', (event) => event.target.classList.contains('sp-letter') && event.target.classList.add('is-jumping'));
    title.addEventListener('animationend', (event) => event.target.classList.remove('is-jumping'));
  };

  const tilt = (project) => {
    const card = project.querySelector('.sp-card');
    if (!card) return;
    const set = (name, value) => card.style.setProperty(name, value);
    card.addEventListener('pointermove', (event) => {
      const box = project.getBoundingClientRect();
      const x = (event.clientX - box.left) / card.offsetWidth - 0.5;
      const y = (event.clientY - box.top) / card.offsetHeight - 0.5;
      set('--ry', `${(x * 16).toFixed(1)}deg`);
      set('--rx', `${(y * -14).toFixed(1)}deg`);
      set('--gx', `${((x + 0.5) * 100).toFixed(0)}%`);
      set('--gy', `${((y + 0.5) * 100).toFixed(0)}%`);
      set('--px', `${(x * -12).toFixed(1)}px`);
      set('--py', `${(y * -12).toFixed(1)}px`);
    }, { passive: true });
    card.addEventListener('pointerleave', () => ['--rx', '--ry', '--px', '--py'].forEach((name) => card.style.removeProperty(name)));
  };

  const liquidButton = (button) => {
    const point = (event) => {
      const box = button.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top, box];
    };
    const flood = (event) => {
      const [x, y] = point(event);
      button.style.setProperty('--bx', `${x}px`);
      button.style.setProperty('--by', `${y}px`);
    };
    button.addEventListener('pointerenter', flood);
    button.addEventListener('pointermove', (event) => {
      const [x, y, box] = point(event);
      button.style.setProperty('--mgx', `${((x / box.width - 0.5) * 12).toFixed(1)}px`);
      button.style.setProperty('--mgy', `${((y / box.height - 0.5) * 10).toFixed(1)}px`);
    }, { passive: true });
    button.addEventListener('pointerleave', (event) => {
      flood(event);
      button.style.removeProperty('--mgx');
      button.style.removeProperty('--mgy');
    });
  };

  /* Little stars fly out of the number cards and the hero badge */
  const SPARK = '<svg viewBox="0 0 80 80"><g stroke="currentColor" stroke-width="10" stroke-linecap="round"><path d="M40 8v64M8 40h64M18 18l44 44M62 18L18 62"/></g></svg>';
  const burst = (el) => {
    const now = Date.now();
    if (now - (el.lastBurst || 0) < 900) return;
    el.lastBurst = now;
    const box = el.getBoundingClientRect();
    for (let i = 0; i < 10; i++) {
      const star = document.createElement('span');
      star.className = 'sp-spark';
      star.setAttribute('aria-hidden', 'true');
      star.innerHTML = SPARK;
      star.style.cssText = `left:${box.left + box.width / 2}px;top:${box.top + box.height / 2}px;color:var(--sp-${['pink', 'orange', 'amber'][i % 3]})`;
      el.closest('.sp').append(star);
      const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.5;
      const x = Math.cos(angle) * (box.width / 2 + 40);
      const y = Math.sin(angle) * (box.height / 2 + 44);
      star.animate(
        [{ transform: 'translate(0, 0) scale(0)', opacity: 1 }, { transform: `translate(${x}px, ${y}px) scale(1.2) rotate(160deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x * 1.15}px, ${y * 1.15 + 24}px) scale(0) rotate(280deg)`, opacity: 0 }],
        { duration: 850 + Math.random() * 300, easing: 'cubic-bezier(0.15, 0.7, 0.3, 1)' }
      ).finished.finally(() => star.remove()).catch(() => {});
    }
  };

  const initHover = (root) => {
    if (!canMove() || !hasMouse.matches) return;
    root.querySelectorAll('.sp-proj').forEach(tilt);
    root.querySelectorAll('.sp-btn').forEach(liquidButton);
    root.querySelectorAll('.sp-stat, .sp-hero__badge').forEach((el) => el.addEventListener('pointerenter', () => burst(el)));
  };

  /* AI chat window: types each example, shows an answer, then moves on. Runs only while on screen. */
  const initTyping = (section) => {
    const prompts = [...section.querySelectorAll('.sp-ai__prompts li')].map((li) => li.textContent.trim()).filter(Boolean);
    const typed = section.querySelector('.sp-ai__typed');
    if (!typed || !prompts.length || !canMove() || window.Shopify?.designMode) return;
    section.classList.add('sp-ai--typing');
    let prompt = 0;
    let letter = 0;
    let timer = 0;
    const step = () => {
      const text = prompts[prompt];
      if (letter <= text.length) {
        if (letter === 0) section.classList.remove('sp-ai--answer');
        typed.textContent = text.slice(0, letter++);
        timer = setTimeout(step, 45);
      } else {
        section.classList.add('sp-ai--answer');
        prompt = (prompt + 1) % prompts.length;
        letter = 0;
        timer = setTimeout(step, 3400);
      }
    };
    new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) timer = setTimeout(step, 400);
    }, { threshold: 0.2 }).observe(section.querySelector('.sp-ai__chat'));
  };

  /* ---- Everything that follows the scroll position ---- */
  const clamp = (value) => Math.min(1, Math.max(0, value));
  let scrollReady = false;
  const initScroll = () => {
    if (scrollReady || !canMove()) return;
    scrollReady = true;
    const editor = window.Shopify?.designMode;
    const header = document.querySelector('.sp-header');
    const heroes = editor ? [] : [...document.querySelectorAll('.sp-hero')];
    const bands = [...document.querySelectorAll('.sp-marquee__band')].map((band) => ({
      band,
      sets: [...band.children].flatMap((set) => set.getAnimations()).filter((animation) => animation.effect.getTiming().iterations === Infinity),
    }));
    /* Start far into the loop, so the text can also run backwards */
    bands.forEach(({ sets }) => sets.forEach((animation) => { animation.currentTime = Number(animation.effect.getTiming().duration) * 500; }));
    const timelines = editor ? [] : [...document.querySelectorAll('.sp-time')];
    timelines.forEach((list) => list.classList.add('sp-time--roll'));

    /* Page colors: see-through layers that only fade, which stays smooth on slow computers */
    const places = [document.body];
    if (header && !header.style.getPropertyValue('--sp-header-bg')) places.push(header);
    const layers = ['pink', 'amber'].map((name) => places.map((place) => {
      const layer = document.createElement('span');
      layer.className = `sp-tint sp-tint--${name}`;
      layer.setAttribute('aria-hidden', 'true');
      place.prepend(layer);
      return layer;
    }));
    const tints = [['.sp-works', 0], ['.sp-exp', 1], ['.sp-cta', 0]].map(([selector, index]) => [document.querySelector(selector), index]).filter(([el]) => el);

    let last = window.scrollY;
    let speed = 0;
    let running = false;
    const old = new Map();
    const put = (el, name, value) => {
      const key = old.get(el) || {};
      if (key[name] === value) return;
      key[name] = value;
      old.set(el, key);
      el.style.setProperty(name, value);
    };

    const frame = () => {
      /* Read */
      const y = window.scrollY;
      const height = window.innerHeight;
      const end = Math.max(1, document.documentElement.scrollHeight - height);
      const heroParts = heroes.map((hero) => clamp((y - hero.offsetTop - 20) / (hero.offsetHeight * 0.85)));
      const lines = timelines.map((list) => {
        const length = list.lastElementChild.offsetTop;
        return { length, part: clamp((height * 0.55 - list.getBoundingClientRect().top) / Math.max(1, length)), stops: [...list.children].map((item) => item.offsetTop) };
      });
      const active = tints.find(([el]) => {
        const box = el.getBoundingClientRect();
        return box.top < height * 0.55 && box.bottom > height * 0.45;
      })?.[1];
      speed += (y - last - speed) * 0.18;
      last = y;

      /* Write */
      if (header) put(header, '--p', clamp(y / end).toFixed(4));
      heroes.forEach((hero, i) => put(hero, '--hs', (heroParts[i] ** 1.4).toFixed(3)));
      timelines.forEach((list, i) => {
        const { length, part, stops } = lines[i];
        put(list, '--th', `${length}px`);
        put(list, '--tp', part.toFixed(4));
        [...list.children].forEach((item, k) => item.classList.toggle('is-lit', part > 0 && stops[k] <= part * length + 2));
      });
      bands.forEach(({ band, sets }) => {
        const rate = Math.max(-9, Math.min(10, 1 + speed * 0.16));
        sets.forEach((animation) => { animation.playbackRate = rate; });
        put(band, '--lean', Math.max(-14, Math.min(14, speed * -0.35)).toFixed(1));
      });
      layers.forEach((pair, index) => pair.forEach((layer) => layer.classList.toggle('is-on', index === active)));
      if (y >= end - 4) showRest();

      if (Math.abs(speed) > 0.05) requestAnimationFrame(frame);
      else running = false;
    };
    const wake = () => {
      if (running) return;
      running = true;
      requestAnimationFrame(frame);
    };
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake, { passive: true });
    wake();
  };

  /* The sun is the mouse pointer. The normal arrow is hidden only while the sun is showing. */
  const initCursor = () => {
    if (!canMove() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.Shopify?.designMode || document.querySelector('.sp-cursor')) return;
    const sun = document.createElement('div');
    sun.className = 'sp-cursor';
    sun.setAttribute('aria-hidden', 'true');
    const rays = '<path d="M32 5v9M32 50v9M5 32h9M50 32h9M13 13l6 6M45 45l6 6M51 13l-6 6M19 45l-6 6"/>';
    sun.innerHTML = `<svg viewBox="0 0 64 64"><g stroke="#fffaf4" stroke-width="10" stroke-linecap="round" fill="#fffaf4">${rays}<circle cx="32" cy="32" r="11"/></g><g stroke="currentColor" stroke-width="5" stroke-linecap="round">${rays}</g><circle cx="32" cy="32" r="12" fill="currentColor"/></svg><span class="sp-cursor__ring"><svg viewBox="0 0 24 24" fill="none" stroke="#fffaf4" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg></span><span class="sp-cursor__dot"></span>`;
    document.body.append(sun);
    const page = document.documentElement;
    const hide = () => {
      sun.classList.remove('is-on');
      page.classList.remove('sp-sun-pointer');
    };
    document.addEventListener('pointermove', (event) => {
      /* Touch, and fields where people type, keep their own pointer */
      if (event.pointerType !== 'mouse' || event.target.closest?.('input, textarea, select, iframe')) return hide();
      sun.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
      sun.classList.add('is-on');
      page.classList.add('sp-sun-pointer');
      const card = event.target.closest?.('a.sp-card');
      sun.classList.toggle('is-card', Boolean(card));
      sun.classList.toggle('is-light', Boolean(event.target.closest?.('.sp-marquee__band')));
      sun.classList.toggle('is-link', !card && Boolean(event.target.closest?.('a, button')));
    }, { passive: true });
    document.addEventListener('pointerdown', () => sun.classList.add('is-down'));
    document.addEventListener('pointerup', () => sun.classList.remove('is-down'));
    page.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
  };

  /* AI section: a living network of dots. Draws only while it is on screen. */
  const initNet = (panel) => {
    if (!canMove() || panel.querySelector('.sp-net')) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'sp-deco sp-net';
    canvas.setAttribute('aria-hidden', 'true');
    panel.prepend(canvas);
    const ctx = canvas.getContext('2d');
    const color = (name) => getComputedStyle(panel).getPropertyValue(name).trim();
    const colors = [color('--sp-pink'), color('--sp-orange'), color('--sp-amber')];
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    const mouse = { x: -999, y: -999 };
    let dots = [], width = 0, height = 0, visible = false, running = false, skip = false;

    const size = () => {
      width = panel.clientWidth;
      height = panel.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      dots = Array.from({ length: Math.min(48, Math.round((width * height) / 15000)) }, (_, i) => ({
        x: Math.random() * width, y: Math.random() * height, vx: Math.random() - 0.5, vy: Math.random() - 0.5, r: 1.4 + Math.random() * 2, color: colors[i % 3],
      }));
    };
    const line = (a, b, reach, strength) => {
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (Math.abs(dx) > reach || Math.abs(dy) > reach) return;
      const distance = Math.hypot(dx, dy);
      if (distance > reach) return;
      ctx.globalAlpha = (1 - distance / reach) * strength;
      ctx.strokeStyle = a.color;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };
    const draw = () => {
      if (!visible) {
        running = false;
        return;
      }
      requestAnimationFrame(draw);
      skip = !skip;
      if (skip) return;
      ctx.clearRect(0, 0, width, height);
      dots.forEach((dot, i) => {
        dot.x += dot.vx;
        dot.y += dot.vy;
        if (dot.x < 0 || dot.x > width) dot.vx *= -1;
        if (dot.y < 0 || dot.y > height) dot.vy *= -1;
        for (let k = i + 1; k < dots.length; k++) line(dot, dots[k], 120, 0.34);
        line(dot, mouse, 190, 0.85);
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = dot.color;
        ctx.beginPath();
        ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
        ctx.fill();
      });
    };
    new ResizeObserver(size).observe(panel);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !running) {
        running = true;
        requestAnimationFrame(draw);
      }
    }).observe(panel);
    panel.addEventListener('pointermove', (event) => {
      const box = panel.getBoundingClientRect();
      mouse.x = event.clientX - box.left;
      mouse.y = event.clientY - box.top;
    }, { passive: true });
    panel.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; });
  };

  const init = (root) => {
    root.querySelectorAll('.sp-hero__title').forEach(initTitle);
    root.querySelectorAll('.sp-ai__panel').forEach(initNet);
    root.querySelectorAll('[data-sp-cursor]').forEach(initCursor);
    root.querySelectorAll('.sp-ai').forEach(initTyping);
    root.querySelectorAll('.sp-love').forEach(initSlider);
    root.querySelectorAll('.sp-hero').forEach(initParallax);
    initHover(root);
    initReveal(root);
    initScroll();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => init(document));
  } else {
    init(document);
  }

  /* Theme editor */
  document.addEventListener('shopify:section:load', (event) => init(event.target));
  document.addEventListener('shopify:block:select', (event) => {
    event.target.closest('.sp-love__track, .sp-works__grid--swipe')
      && event.target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  });
})();
