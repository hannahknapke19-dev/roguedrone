// Mobile menu
const toggle = document.querySelector('.nav-toggle');
const nav = document.querySelector('.nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
}

// Photo / video slots: show a labeled placeholder until the real file is added.
document.querySelectorAll('.media').forEach((slot) => {
  const el = slot.querySelector('img, video');
  if (!el) { slot.classList.add('empty'); return; }
  const markEmpty = () => { slot.classList.add('empty'); el.remove(); };
  if (el.tagName === 'IMG') {
    if (el.complete && el.naturalWidth === 0) markEmpty();
    else el.addEventListener('error', markEmpty);
  } else {
    const src = el.querySelector('source');
    if (src) src.addEventListener('error', markEmpty);
    el.addEventListener('error', markEmpty);
  }
});

// Logo: fall back to the text wordmark if images/logo.png isn't there yet.
document.querySelectorAll('.logo img').forEach((img) => {
  const hide = () => img.remove();
  if (img.complete && img.naturalWidth === 0) hide();
  else img.addEventListener('error', hide);
});

// Footer year
document.querySelectorAll('[data-year]').forEach((n) => (n.textContent = new Date().getFullYear()));

// Quote form: sends the request to the Rogue Drone Gmail through FormSubmit
// without leaving the page. If that can't run, the form posts normally.
const form = document.querySelector('form.quote');
if (form) {
  const status = form.querySelector('.form-status');
  const button = form.querySelector('button[type="submit"]');
  const mailtoLink = (data) => {
    const body = [
      `Name: ${data.name}`, `Phone: ${data.phone || ''}`, `Email: ${data.email}`,
      `Service: ${data.service}`, `Location: ${data.location || ''}`, '', data.message || '',
    ].join('\n');
    return `mailto:roguedroneservice@gmail.com?subject=${encodeURIComponent(data._subject)}&body=${encodeURIComponent(body)}`;
  };
  const show = (kind, html) => {
    status.className = 'form-status ' + kind;
    status.innerHTML = html;
  };

  form.addEventListener('submit', async (e) => {
    if (!window.fetch) return; // very old browser: let the normal post happen
    e.preventDefault();
    if (form.elements._honey && form.elements._honey.value) return; // spam bot
    const data = Object.fromEntries(new FormData(form));
    data._subject = `Quote request: ${data.service || 'General'} - ${data.name}`;
    data._replyto = data.email;

    // Opened straight from a computer (file://): FormSubmit only accepts real websites.
    if (location.protocol === 'file:') {
      show('err', `The quote form only sends once the site is online (this page was opened from a file on your computer). ` +
        `For now you can <a href="${mailtoLink(data)}">send this request by email</a> or call/text <a href="tel:+14193050590">419-305-0590</a>.`);
      return;
    }

    button.disabled = true;
    button.textContent = 'Sending...';
    status.className = 'form-status';
    status.textContent = '';
    try {
      const res = await fetch(form.action.replace('formsubmit.co/', 'formsubmit.co/ajax/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
      });
      const out = await res.json().catch(() => ({}));
      const msg = String(out.message || '');
      if (res.ok && String(out.success) !== 'false') {
        form.reset();
        show('ok', `Thanks, ${data.name}! Your request was sent. We'll email your quote to ${data.email}.`);
      } else if (/activat/i.test(msg)) {
        // First-ever submission: FormSubmit emails an "Activate Form" link to the Rogue Drone Gmail.
        show('err', `This form is waiting to be turned on. An <strong>Activate Form</strong> email was sent to ` +
          `roguedroneservice@gmail.com &mdash; open it (check Spam too) and click the button, then send this form again. ` +
          `In the meantime you can <a href="${mailtoLink(data)}">send this request by email</a>.`);
      } else {
        console.warn('FormSubmit response:', res.status, out);
        throw new Error(msg || 'Send failed');
      }
    } catch (err) {
      show('err', `Sorry, that didn&rsquo;t go through${err && err.message && err.message !== 'Failed to fetch' ? ` (${err.message})` : ''}. ` +
        `You can <a href="${mailtoLink(data)}">send this request by email</a> or call/text <a href="tel:+14193050590">419-305-0590</a>.`);
    } finally {
      button.disabled = false;
      button.textContent = 'Send quote request';
    }
  });
}

// ---------------------------------------------------------------------------
// Mini drone cursor: a little drone follows the mouse, banks as it flies,
// lifts over buttons and links, and sprays a puff of mist when you click.
// Only on computers with a mouse; phones and touchscreens keep normal behavior.
// ---------------------------------------------------------------------------
(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  const drone = document.createElement('div');
  drone.className = 'drone-cursor';
  drone.setAttribute('aria-hidden', 'true');
  drone.innerHTML = `<div class="drone-body"><svg viewBox="0 0 64 40">
    <!-- propellers -->
    <rect class="prop" x="1" y="3" width="20" height="3" rx="1.5" fill="#9dd9f3"/>
    <rect class="prop p2" x="43" y="3" width="20" height="3" rx="1.5" fill="#9dd9f3"/>
    <!-- motors -->
    <rect x="8" y="5" width="6" height="7" rx="2" fill="#1c2124"/>
    <rect x="50" y="5" width="6" height="7" rx="2" fill="#1c2124"/>
    <!-- arms -->
    <path d="M11 11 Q32 6 53 11 L53 14 Q32 10 11 14 Z" fill="#1c2124"/>
    <!-- body -->
    <rect x="23" y="7" width="18" height="11" rx="3" fill="#1c2124"/>
    <rect x="26" y="4" width="12" height="4" rx="1.5" fill="#1c2124"/>
    <rect x="25" y="10" width="14" height="3" rx="1.5" fill="#52b97c"/>
    <circle class="led" cx="38" cy="15" r="1.4" fill="#ff5a4e"/>
    <!-- landing legs -->
    <path d="M27 18 L20 31 M37 18 L44 31" stroke="#1c2124" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M16 31 H24 M40 31 H48" stroke="#1c2124" stroke-width="2.4" stroke-linecap="round"/>
    <!-- motor legs -->
    <path d="M11 12 V24 M53 12 V24" stroke="#1c2124" stroke-width="1.8"/>
  </svg></div>`;
  const dot = document.createElement('div');
  dot.className = 'drone-dot';
  dot.setAttribute('aria-hidden', 'true');
  document.body.append(drone, dot);
  root.classList.add('drone-on', 'drone-hidden');

  const body = drone.firstElementChild;
  let mx = innerWidth / 2, my = innerHeight / 2;   // real mouse position
  let x = mx, y = my, vx = 0, tilt = 0, t = 0;     // drone position / motion

  addEventListener('mousemove', (e) => {
    mx = e.clientX; my = e.clientY;
    dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    const field = e.target.closest('input, textarea, select');
    root.classList.toggle('drone-hidden', !!field);
    root.classList.toggle('drone-hover', !!e.target.closest('a, button, summary, label, .service-card'));
  }, { passive: true });
  document.addEventListener('mouseleave', () => root.classList.add('drone-hidden'));
  document.addEventListener('mouseenter', () => root.classList.remove('drone-hidden'));

  addEventListener('mousedown', () => {
    root.classList.add('drone-down');
    spray(mx, my);
  });
  addEventListener('mouseup', () => root.classList.remove('drone-down'));

  function spray(px, py) {
    const puff = document.createElement('div');
    puff.className = 'drone-puff';
    puff.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    let html = '<b></b>';
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 2 * (i / 12) + Math.random() * 0.4;
      const d = 18 + Math.random() * 22;
      html += `<i style="--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d + 10}px"></i>`;
    }
    puff.innerHTML = html;
    document.body.appendChild(puff);
    setTimeout(() => puff.remove(), 800);
  }

  (function fly() {
    t += 1;
    const ease = calm ? 1 : 0.16;
    const nx = x + (mx - x) * ease;
    vx = nx - x;
    x = nx;
    y += (my - y) * ease;
    // bank into the direction of travel, plus a gentle hover bob
    tilt += (Math.max(-28, Math.min(28, vx * 1.6)) - tilt) * 0.15;
    const bob = calm ? 0 : Math.sin(t / 14) * 2.2;
    drone.style.transform = `translate3d(${x}px, ${y + bob}px, 0) rotate(${tilt}deg)`;
    requestAnimationFrame(fly);
  })();
})();
