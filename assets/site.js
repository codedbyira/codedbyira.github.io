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

  /* Numbers count up: "3+", "120+", "100%" */
  const countUp = (el) => {
    const text = el.textContent;
    const match = text.match(/^(\D*)(\d+)(.*)$/s);
    if (!match || match[3].includes(':')) return;
    const end = Number(match[2]);
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 1400);
      el.textContent = p < 1 ? `${match[1]}${Math.round(end * (1 - (1 - p) ** 3))}${match[3]}` : text;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /* Scroll animation: only for content below the first screen. Not used in the theme editor. */
  const GROUPS = [
    ['.sp-panel[data-sp-reveal], .sp-love[data-sp-reveal], .sp-cta__title, .sp-cta__contacts, .sp-cta__card', '', 0],
    ['.sp-cta__script', '', 0],
    ['.sp-proj', '', 0.1],
    ['.sp-about__list li, .sp-serv li, .sp-edu li', 'sp-in--left', 0.08],
    ['.sp-stat, .sp-tools__group li, .sp-quote, .sp-cta__sun, .sp-ai__tools li, .sp-ai__uses li, .sp-ai__chat', 'sp-in--pop', 0.06],
    ['.sp-time > li', '', 0.1],
  ];
  const initReveal = (root) => {
    if (!canMove() || window.Shopify?.designMode) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        target.classList.remove('sp-wait');
        target.classList.add('sp-in');
        const number = target.querySelector(':scope > .sp-stat__num');
        if (number) countUp(number);
      });
    }, { threshold: 0.05 });
    GROUPS.forEach(([selector, style, step]) => {
      root.querySelectorAll(selector).forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight) return;
        const place = [...el.parentElement.children].indexOf(el) % 8;
        el.style.setProperty('--d', `${(place * step).toFixed(2)}s`);
        if (style) el.classList.add(style);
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

  /* Split the headline into letters. Screen readers still get the whole sentence. */
  const splitLetters = (title) => {
    if (title.dataset.split) return;
    title.dataset.split = 'true';
    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    title.querySelectorAll(':scope > span').forEach((line) => {
      line.setAttribute('aria-hidden', 'true');
      [...line.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim()).forEach((node) => {
        const letters = document.createDocumentFragment();
        [...node.textContent.trim()].forEach((char) => {
          if (char === ' ') return letters.append(' ');
          const span = document.createElement('span');
          span.className = 'sp-letter';
          span.textContent = char;
          letters.append(span);
        });
        if (/\s$/.test(node.textContent) && node.nextSibling) letters.append(' ');
        node.replaceWith(letters);
      });
    });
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
    if (!window.Shopify?.designMode) root.querySelectorAll('.sp-hero__title').forEach(splitLetters);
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

  const init = (root) => {
    root.querySelectorAll('.sp-ai').forEach(initTyping);
    root.querySelectorAll('.sp-love').forEach(initSlider);
    root.querySelectorAll('.sp-hero').forEach(initParallax);
    initHover(root);
    initReveal(root);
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
