// Product category filter
const tabs = document.querySelectorAll('.ptab');
const prods = document.querySelectorAll('.prod');
tabs.forEach(t => t.addEventListener('click', () => {
  tabs.forEach(x => x.classList.remove('active'));
  t.classList.add('active');
  const cat = t.dataset.cat;
  prods.forEach(p => {
    p.style.display = (cat === 'all' || p.dataset.cat === cat) ? 'flex' : 'none';
  });
}));

// Scroll reveal (respects reduced motion)
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, {threshold: .12});
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
} else {
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
}

// ===== Hero v2 =====
const motionOK = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Ambient hero video — plays on mobile & desktop; skipped only on data-saver connections
const heroVideo = document.querySelector('.hero-video');
if (heroVideo && motionOK && !(navigator.connection && navigator.connection.saveData)) {
  heroVideo.src = heroVideo.dataset.src;
  heroVideo.play().catch(() => {});
  const reveal = () => {
    if (heroVideo.currentTime > 0.45) {
      heroVideo.classList.add('on');
      heroVideo.removeEventListener('timeupdate', reveal);
    }
  };
  heroVideo.addEventListener('timeupdate', reveal);
}

// Engineering drawing draws itself in, dimension text follows
const dwg = document.querySelector('.drawing svg');
if (dwg && motionOK) {
  const strokes = dwg.querySelectorAll('line, path, rect:not([fill^="url"])');
  strokes.forEach((el, i) => {
    if (el.closest('defs')) return;
    let len = 0;
    try { len = el.getTotalLength(); } catch (e) { return; }
    if (!len) return;
    el.style.strokeDasharray = len;
    el.style.strokeDashoffset = len;
    el.getBoundingClientRect();
    el.style.transition = 'stroke-dashoffset .9s ease ' + (250 + i * 40) + 'ms';
    el.style.strokeDashoffset = '0';
  });
  dwg.querySelectorAll('text').forEach((el, i) => {
    el.style.opacity = '0';
    el.style.transition = 'opacity .6s ease ' + (1400 + i * 130) + 'ms';
    requestAnimationFrame(() => { el.style.opacity = '1'; });
  });
}

// Trust-strip counters
const counters = document.querySelectorAll('[data-count]');
if (counters.length && 'IntersectionObserver' in window && motionOK) {
  const cio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, target = +el.dataset.count, suffix = el.dataset.suffix || '';
      const t0 = performance.now(), dur = 1200;
      const tick = now => {
        const p = Math.min((now - t0) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased).toLocaleString('en-IN') + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, {threshold: .6});
  counters.forEach(el => cio.observe(el));
}

// ===== Analytics: lead events =====
// Pageviews come free from the gtag snippet in <head>. What matters for this
// business is who reaches for the phone, WhatsApp or the enquiry form, so each
// of those is its own event — mark them "Key events" in GA4 to count as leads.
const track = (name, params) => {
  if (typeof gtag === 'function') gtag('event', name, params || {});
};

// Phone taps — labelled by where on the page the number was tapped
document.querySelectorAll('a[href^="tel:"]').forEach(a => {
  a.addEventListener('click', () => {
    track('click_call', {
      number: a.getAttribute('href').replace('tel:', ''),
      placement: a.closest('.hero-ctas') ? 'hero' : 'contact'
    });
  });
});

// WhatsApp taps
document.querySelectorAll('a[href*="wa.me"]').forEach(a => {
  a.addEventListener('click', () => {
    track('click_whatsapp', {
      placement: a.classList.contains('wa') ? 'floating_button' : 'enquiry_form'
    });
  });
});

// ===== Enquiry form (FormSubmit) =====
const enqForm = document.getElementById('enq-form');
if (enqForm) {
  const FORM_ENDPOINT = 'ca1471353380d1b7a6551617eb0174ce'; // FormSubmit alias (hides the email) — keep in sync with the form action
  const FORM_EMAIL = 'kapurfastenerspvtltd@gmail.com'; // real email — used only for the on-error fallback link
  enqForm.addEventListener('submit', async (e) => {
    const fileInput = enqForm.querySelector('input[type="file"]');
    const hasFile = fileInput && fileInput.files && fileInput.files.length > 0;

    // A drawing is attached → let the browser submit normally (FormSubmit's AJAX
    // endpoint drops files, the standard endpoint keeps them). Land back on our thank-you page.
    if (hasFile) {
      const next = document.getElementById('enq-next');
      if (next) next.value = location.origin + '/thankyou.html';
      // Highest-intent lead we get: an enquiry that arrives with a drawing attached.
      track('enquiry_with_drawing', { files: fileInput.files.length });
      return; // do not preventDefault
    }

    // No file → AJAX submit, stay on the page.
    e.preventDefault();
    const status = document.getElementById('enq-status');
    const btn = enqForm.querySelector('button[type="submit"]');
    const original = btn.textContent;
    btn.disabled = true; btn.textContent = 'Sending…';
    status.textContent = '';
    status.className = 'form-status';
    try {
      const res = await fetch('https://formsubmit.co/ajax/' + FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: new FormData(enqForm)
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && String(json.success) === 'true') {
        track('enquiry_submit', { files: 0 });
        enqForm.innerHTML =
          '<div class="form-done">' +
          '<h4>Thank you — your enquiry has reached us.</h4>' +
          '<p>We respond within one working day. Have a drawing to send? ' +
          '<a href="https://wa.me/918860652022?text=Hello%20KFP%2C%20here%20is%20my%20drawing%20for%20the%20enquiry%20I%20just%20sent.">Send it on WhatsApp&nbsp;&rarr;</a></p>' +
          '</div>';
      } else {
        throw new Error(json.message || 'Submit failed');
      }
    } catch (err) {
      status.classList.add('err');
      status.innerHTML = 'Could not send right now. Please WhatsApp us at <a href="https://wa.me/918860652022">+91&nbsp;88606&nbsp;52022</a> or email <a href="mailto:' + FORM_EMAIL + '">' + FORM_EMAIL + '</a>.';
      btn.disabled = false; btn.textContent = original;
    }
  });
}

// Footer year — auto-update so the copyright never goes stale
const yrEl = document.getElementById('yr');
if (yrEl) yrEl.textContent = new Date().getFullYear();
