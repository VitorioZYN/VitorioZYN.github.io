'use strict';

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const root = document.documentElement;
const isEnglish = () => root.lang === 'en';
const translate = (zh, en) => isEnglish() ? en : zh;

// The site still works with storage disabled or on a local file URL.
function preference(key, value) {
  try {
    if (value === undefined) return localStorage.getItem('vitorio:' + key);
    localStorage.setItem('vitorio:' + key, value);
  } catch { /* Keep this tab's settings. */ }
}

let toastTimer;
function notify(message) {
  clearTimeout(toastTimer);
  $('.toast').textContent = message;
  toastTimer = setTimeout(() => { $('.toast').textContent = ''; }, 2400);
}

function setupLanguage() {
  const button = $('#language');
  const chineseTitle = document.title;
  const strings = [];
  // Only translate leaf nodes and named attributes, preserving links and icons.
  for (const [key, attribute] of Object.entries({
    en: null, label: 'aria-label', alt: 'alt', placeholder: 'placeholder'
  })) {
    for (const node of $$('[data-' + key + ']')) {
      const original = attribute ? node.getAttribute(attribute) : node.textContent;
      strings.push(english => {
        const text = english ? node.dataset[key] : original;
        if (attribute) node.setAttribute(attribute, text);
        else node.textContent = text;
      });
    }
  }

  function apply(english) {
    root.lang = english ? 'en' : 'zh-CN';
    strings.forEach(set => set(english));
    document.title = english ? 'VITORIO // Chief Engineer · Factory Digitalization' : chineseTitle;
    button.title = button.getAttribute('aria-label');
  }
  apply(preference('language') === 'en');
  button.hidden = false;
  button.addEventListener('click', () => {
    apply(!isEnglish());
    preference('language', root.lang);
  });
}

function setupNavigation() {
  const links = $$('#nav a');
  const sections = links.map(link => $(link.hash));
  const menu = $('#menu');
  const mobile = matchMedia('(max-width: 760px)');
  const expanded = () => menu.getAttribute('aria-expanded') === 'true';
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    if (open) $('#nav a').focus({preventScroll: true});
  }
  menu.hidden = false;
  menu.addEventListener('click', () => setMenu(!expanded()));
  document.addEventListener('click', event => {
    if (expanded() && !menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (expanded() && event.key === 'Escape') {
      setMenu(false);
      menu.focus();
    }
  });
  $('.bar').addEventListener('focusout', event => {
    if (expanded() && event.relatedTarget && !$('.bar').contains(event.relatedTarget)) setMenu(false);
  });
  mobile.addEventListener('change', () => setMenu(false));

  function highlight() {
    const marker = Math.max($('header').offsetHeight + 4, innerHeight * .33);
    let active = 0;
    sections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= marker) active = index;
    });
    if (scrollY + innerHeight >= root.scrollHeight - 2) {
      // On tall displays the final sections can share the same scroll position.
      const target = links.findIndex(link => link.hash === location.hash);
      active = target >= 0 && sections[target].getBoundingClientRect().top >= $('header').offsetHeight - 2
        ? target : sections.length - 1;
    }
    links.forEach((link, index) => {
      if (index === active && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
      if (index !== active) link.removeAttribute('aria-current');
    });
  }
  highlight();
  window.addEventListener('hashchange', highlight);
  window.addEventListener('scroll', highlight, {passive: true});
  new ResizeObserver(highlight).observe(document.body);
}

function setupProjects() {
  const modal = $('dialog');
  if (!modal.showModal) return; // Leave the inline <details> as is.
  const content = $('.detail-content');
  for (const card of $$('.project')) {
    const summary = $('summary', card);
    card.classList.add('has-dialog');
    summary.setAttribute('aria-haspopup', 'dialog');
    summary.addEventListener('click', event => {
      event.preventDefault();
      const body = document.createElement('div');
      body.className = 'project-body';
      for (const selector of ['h3', '.project-meta', 'p', '.tags', '.info dl', '.project-links > a']) {
        body.append($(selector, card).cloneNode(true));
      }
      $('h3', body).id = 'project-title';
      $('dl', body).classList.add('info');
      const cover = $('.cover', card).cloneNode(true);
      $('img', cover).loading = 'eager';
      content.replaceChildren(cover, body);
      modal.showModal();
      modal.scrollTop = 0;
    });
  }
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const b = modal.getBoundingClientRect();
    if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) modal.close();
  });
  modal.addEventListener('close', () => {
    if (!modal.open) content.replaceChildren();
  });
}

function setupContact() {
  const button = $('#copy-email');
  const address = $('.address a');
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(address.textContent);
      notify(translate('邮箱地址已复制', 'Email address copied'));
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      notify(translate('已选中邮箱地址，请手动复制', 'Email address selected. Copy it manually.'));
    }
  });
}

function setupTerminal() {
  const screen = $('.term-screen');
  const input = $('#command');
  const intro = $$('.prompt', screen).map(prompt => prompt.nextElementSibling.cloneNode(true));
  $('.command').hidden = $('.shortcuts').hidden = false;

  function run(value) {
    const command = value.trim().toLowerCase();
    if (!command) return;
    input.value = '';
    if (command === 'clear') {
      screen.replaceChildren();
      return;
    }
    const prompt = document.createElement('div');
    prompt.className = 'prompt';
    prompt.textContent = command;
    const result = document.createElement('div');
    switch (command) {
      case 'whoami':
      case 'skills':
        result.append(intro[command === 'whoami' ? 0 : 1].cloneNode(true));
        break;
      case 'projects':
        for (const project of $$('.project')) {
          const link = document.createElement('a');
          link.href = '#' + project.id;
          link.textContent = $('h3', project).textContent;
          result.append(link, document.createElement('br'));
        }
        break;
      case 'contact': {
        const link = document.createElement('a');
        link.href = '#' + command;
        link.textContent = $('.address a').textContent + ' ↓';
        result.append(link);
        break;
      }
      case 'github':
        const github = document.createElement('a');
        github.href = $('.github').href;
        github.textContent = 'github.com/VitorioZYN ↗';
        github.target = '_blank';
        github.rel = 'noopener';
        result.append(github);
        break;
      case 'help':
        result.textContent = 'whoami  ·  skills  ·  projects  ·  contact  ·  github  ·  clear';
        break;
      default:
        result.textContent = translate('未知命令。输入 help 查看可用命令。', 'Unknown command. Type help for a list.');
    }
    screen.append(prompt, result);
    while (screen.childElementCount > 40) screen.firstElementChild.remove();
    screen.scrollTop = screen.scrollHeight;
  }

  $('.command').addEventListener('submit', event => {
    event.preventDefault();
    run(input.value);
  });
  for (const button of $$('.shortcuts button')) button.addEventListener('click', () => run(button.textContent));
}

function setupClock() {
  const clock = $('#clock');
  const time = $('time', clock);
  const formatter = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Shanghai', timeStyle: 'medium', hour12: false});
  function tick() {
    if (!document.hidden) time.textContent = formatter.format(new Date());
  }
  tick();
  clock.hidden = false;
  setInterval(tick, 1000);
}

function setupMotion() {
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const button = $('#motion');
  const canvas = $('#rain');
  const ctx = canvas.getContext('2d');
  let width, height, drops = [];
  let frame, last = 0, visible = false;
  const enabled = () => root.dataset.motion === 'on';

  function makeDrop(randomY) {
    const speed = 300 + Math.random() * 520;
    return {
      x: Math.random() * (width + height * .13),
      y: randomY ? Math.random() * height : -28,
      length: speed / 32,
      speed,
      opacity: .07 + Math.random() * .24
    };
  }
  function resize() {
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    width = canvas.offsetWidth;
    height = canvas.offsetHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = '#aceeff';
    ctx.lineWidth = .9;
    drops = Array.from({length: Math.min(155, Math.round(width * height / 6900))}, () => makeDrop(true));
  }
  function paint(now) {
    frame = requestAnimationFrame(paint);
    if (now - last < 32) return;
    const dt = Math.min(now - last, 70) / 1000;
    last = now;
    ctx.clearRect(0, 0, width, height);
    for (const drop of drops) {
      drop.x -= drop.speed * dt * .13;
      drop.y += drop.speed * dt;
      if (drop.y > height || drop.x < 0) Object.assign(drop, makeDrop(false));
      ctx.globalAlpha = drop.opacity * (drop.x < width * .4 ? .38 : 1);
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - drop.length * .13, drop.y + drop.length);
      ctx.stroke();
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (ctx && enabled() && visible && !document.hidden) frame = requestAnimationFrame(paint);
    else ctx?.clearRect(0, 0, width, height);
  }
  function setMotion(on) {
    root.dataset.motion = on ? 'on' : 'off';
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? translate('关闭动效', 'Turn off motion') : translate('开启动效', 'Turn on motion');
    sync();
  }

  resize();
  setMotion((preference('motion') ?? (system.matches ? 'off' : 'on')) === 'on');
  button.hidden = false;
  button.addEventListener('click', () => {
    setMotion(!enabled());
    preference('motion', root.dataset.motion);
    notify(enabled() ? translate('动效已开启', 'Motion on') : translate('动效已关闭', 'Motion off'));
  });
  $('#language').addEventListener('click', () => setMotion(enabled()));
  system.addEventListener('change', () => setMotion(!system.matches));
  document.addEventListener('visibilitychange', sync);
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
}

// Preserve the existing Pages counter. Local previews never increment it.
async function showVisits() {
  if (location.hostname !== 'vitoriozyn.github.io') return;
  let counted = false;
  try { counted = sessionStorage.getItem('pv_counted') === '1'; } catch {}
  const base = 'https://abacus.jasoncameron.dev';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(base + (counted ? '/get/' : '/hit/') + '504093361-droid/portfolio',
      {cache: 'no-store', signal: controller.signal});
    if (!response.ok) return;
    const {value} = await response.json();
    if (!Number.isFinite(value)) return;
    $('#visits b').textContent = value.toLocaleString('en-US');
    $('#visits').hidden = false;
    sessionStorage.setItem('pv_counted', '1');
  } catch { /* Omit the optional counter if its service is unavailable. */ }
  finally { clearTimeout(timer); }
}

setupLanguage();
setupNavigation();
setupProjects();
setupContact();
setupTerminal();
setupClock();
setupMotion();
showVisits();
