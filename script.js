(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);

  // Prices, capacities and the storage add-on come from the subscription catalog (admin web → Plans),
  // so an edit there shows up here. The numbers written in the HTML stay when the API cannot be reached.
  const PRICING_API = 'https://api.theclassping.com';
  const TRIAL_PLAN = 'starter';
  const rupiah = (amount) => `Rp${Math.round(Number(amount)).toLocaleString('id-ID')}`;
  const gigabytes = (bytes) => `${(Math.round((Number(bytes) / 2 ** 30) * 10) / 10).toLocaleString('id-ID')} GB`;
  const setText = (selector, text) => document.querySelectorAll(selector).forEach((node) => { node.textContent = text; });
  const joinList = (items) => (items.length < 3 ? items.join(' dan ') : `${items.slice(0, -1).join(', ')}, dan ${items[items.length - 1]}`);

  const showPricing = (catalog) => {
    const list = document.querySelector('[data-price-list]');
    const plans = (Array.isArray(catalog.plans) ? catalog.plans : [])
      .map((plan) => ({
        code: String(plan.code),
        name: String(plan.name),
        amount: Number(plan.amount),
        interval: plan.interval,
        students: Number(plan.features && plan.features.max_students),
        storage: Number(plan.features && plan.features.storage_bytes),
      }))
      .filter((plan) => plan.interval === 'month' && plan.amount > 0 && plan.students > 0 && plan.storage > 0);
    if (!list || catalog.currency !== 'IDR' || !plans.length) return;

    list.replaceChildren(...plans.map((plan) => {
      const item = document.createElement('li');
      const name = document.createElement('b');
      const price = document.createElement('strong');
      const period = document.createElement('small');
      const limits = document.createElement('span');
      name.textContent = plan.name;
      period.textContent = '/bulan';
      price.append(rupiah(plan.amount), period);
      limits.textContent = `Hingga ${plan.students.toLocaleString('id-ID')} siswa · ${gigabytes(plan.storage)}`;
      item.append(name, price, limits);
      return item;
    }));
    setText('[data-price-sentence]', joinList(plans.map((plan, index) =>
      `${plan.name} ${rupiah(plan.amount)} untuk hingga ${plan.students.toLocaleString('id-ID')} siswa dengan ${index ? '' : 'penyimpanan '}${gigabytes(plan.storage)}`)));
    setText('[data-price-max-students]', Math.max(...plans.map((plan) => plan.students)).toLocaleString('id-ID'));

    const trial = plans.find((plan) => plan.code === TRIAL_PLAN);
    if (trial) {
      setText('[data-price-trial]', `${trial.students.toLocaleString('id-ID')} siswa, ${gigabytes(trial.storage)}`);
      setText('[data-price-trial-storage]', gigabytes(trial.storage));
    }

    const tax = Number(catalog.tax_rate);
    if (tax > 0) setText('[data-price-tax]', `${(Math.round(tax * 1000) / 10).toLocaleString('id-ID')}%`);

    // The storage add-on: its size, price and whether it is billed monthly or once.
    const addon = (Array.isArray(catalog.addons) ? catalog.addons : [])
      .map((item) => {
        const extra = (Array.isArray(item.features) ? item.features : []).find((feature) => feature.feature === 'storage_bytes' && feature.mode === 'increment');
        return { price: Number(item.price), size: Number(extra && extra.value), monthly: item.billing === 'recurring', max: Number(item.max_quantity) };
      })
      .find((item) => item.price > 0 && item.size > 0);
    document.querySelectorAll('[data-price-addon]').forEach((node) => { node.hidden = !addon; });
    if (addon) {
      const cost = `${rupiah(addon.price)}${addon.monthly ? ' per bulan' : ' sekali bayar'}`;
      const cap = addon.max > 0 ? ` (maksimal ${gigabytes(addon.size * addon.max)} tambahan)` : '';
      setText('[data-price-addon-text]', `Tambah penyimpanan ${gigabytes(addon.size)} seharga ${cost}, kapan saja${cap}.`);
      setText('[data-price-addon-faq]', `menambah kapasitas per ${gigabytes(addon.size)} seharga ${cost}`);
    }
  };

  const loadPricing = async () => {
    if (!document.querySelector('[data-price-list]') || !window.fetch || !window.AbortController) return;
    // On a local preview, ?api=http://127.0.0.1:8000 points at a local backend.
    const local = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    const base = (local && new URLSearchParams(window.location.search).get('api')) || PRICING_API;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`${base}/api/subscription/public/plans/`, { signal: controller.signal, credentials: 'omit' });
      if (response.ok) showPricing(await response.json());
    } catch {
      // Keep the prices written in the page.
    } finally {
      clearTimeout(timer);
    }
  };
  loadPricing();

  const previewButtons = [...document.querySelectorAll('[data-preview]')];
  const previewSlides = [...document.querySelectorAll('[data-preview-panel]')];
  const track = byId('device-track');
  const dots = [...document.querySelectorAll('.carousel-dots span')];
  const arrows = [...document.querySelectorAll('[data-slide]')];
  let currentSlide = 0;

  // Real product screenshots sit in a swipeable track; tabs, dots and arrows stay in sync with it.
  const syncPreview = (index) => {
    currentSlide = Math.max(0, Math.min(previewSlides.length - 1, index));
    previewButtons.forEach((item, i) => item.setAttribute('aria-selected', String(i === currentSlide)));
    dots.forEach((dot, i) => dot.classList.toggle('is-active', i === currentSlide));
    arrows.forEach((arrow) => {
      const target = currentSlide + Number(arrow.dataset.slide);
      arrow.disabled = target < 0 || target >= previewSlides.length;
    });
  };
  const goToSlide = (index) => {
    const next = Math.max(0, Math.min(previewSlides.length - 1, index));
    track.scrollTo({ left: previewSlides[next].offsetLeft - track.offsetLeft, behavior: 'smooth' });
    syncPreview(next);
  };
  previewButtons.forEach((button, index) => button.addEventListener('click', () => goToSlide(index)));
  arrows.forEach((arrow) => arrow.addEventListener('click', () => goToSlide(currentSlide + Number(arrow.dataset.slide))));
  track.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); goToSlide(currentSlide + 1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); goToSlide(currentSlide - 1); }
  });
  let scrollTimer;
  track.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => syncPreview(Math.round(track.scrollLeft / track.clientWidth)), 80);
  }, { passive: true });
  syncPreview(0);

  const screenshotDialog = byId('screenshot-dialog');
  const dialogImage = byId('dialog-image');
  const dialogTitle = byId('dialog-title');
  document.querySelectorAll('[data-enlarge]').forEach((button) => {
    button.addEventListener('click', () => {
      const sourceImage = button.querySelector('img');
      dialogImage.src = sourceImage.currentSrc || sourceImage.src;
      dialogImage.alt = sourceImage.alt;
      dialogImage.width = sourceImage.naturalWidth;
      dialogImage.height = sourceImage.naturalHeight;
      dialogTitle.textContent = button.dataset.enlarge;
      screenshotDialog.showModal();
      screenshotDialog.scrollTop = 0;
      document.body.classList.add('modal-open');
    });
  });
  byId('dialog-close').addEventListener('click', () => screenshotDialog.close());
  screenshotDialog.addEventListener('click', (event) => {
    if (event.target !== screenshotDialog) return;
    const bounds = screenshotDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
      screenshotDialog.close();
    }
  });
  screenshotDialog.addEventListener('close', () => document.body.classList.remove('modal-open'));

  const scenarioButtons = [...document.querySelectorAll('[data-scenario]')];
  const scenarios = [...document.querySelectorAll('[data-scenario-panel]')];
  scenarioButtons.forEach((button) => {
    button.addEventListener('click', () => {
      scenarioButtons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      scenarios.forEach((panel) => { panel.hidden = panel.dataset.scenarioPanel !== button.dataset.scenario; });
    });
  });

  const initialNote = 'Alya mencoba membentuk bola dari clay dan bangga menunjukkan hasilnya kepada guru.';
  const activityNote = byId('activity-note');
  const activityStatus = byId('activity-status');
  const parentPlaceholder = byId('parent-placeholder');
  const parentActivity = byId('parent-activity');
  byId('share-activity').addEventListener('click', () => {
    if (!activityNote.value.trim()) {
      activityNote.setCustomValidity('Isi catatan untuk Alya sebelum membagikan laporan.');
      activityNote.reportValidity();
      activityNote.focus();
      return;
    }
    activityNote.setCustomValidity('');
    byId('parent-note').textContent = activityNote.value.trim();
    parentPlaceholder.hidden = true;
    parentActivity.hidden = false;
    activityStatus.textContent = 'Laporan dibagikan. Wali Alya kini dapat membacanya di portal.';
    if (window.matchMedia('(max-width: 720px)').matches) {
      parentActivity.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  });
  activityNote.addEventListener('input', () => {
    activityNote.setCustomValidity('');
    activityStatus.textContent = '';
  });

  // Two ways to pay, mirroring the guardian portal: online (settles automatically) or manual transfer (staff verifies the proof).
  const paymentFlows = {
    online: {
      states: ['Belum dibayar', 'Menunggu pembayaran', 'Lunas'],
      steps: ['1 · Belum dibayar', '2 · Menunggu pembayaran', '3 · Lunas otomatis'],
      roles: ['Langkah berikutnya · orang tua', 'Langkah berikutnya · orang tua', 'Selesai · tanpa verifikasi manual'],
      messages: [
        'Orang tua memilih metode pembayaran di portal: Virtual Account, kartu kredit, Tokopedia, atau Blibli.',
        'Instruksi pembayaran muncul di portal. Orang tua menyelesaikan pembayaran dari aplikasi bank.',
        'Pembayaran diterima dan tagihan langsung lunas. Staf sekolah tidak perlu memeriksa bukti transfer.'
      ],
      parentNotes: [
        'Tagihan dan pilihan cara bayar tersedia di portal.',
        'Nomor Virtual Account contoh sudah dibuat dan berlaku sampai batas waktu pembayaran.',
        'Status tagihan berubah menjadi lunas secara otomatis.'
      ],
      labels: ['Simulasikan bayar online', 'Simulasikan pembayaran diterima'],
      staffNote: 'Orang tua sedang membayar online. Tidak ada bukti transfer yang perlu diperiksa.',
      receipt: 'Tagihan lunas otomatis dan bukti pembayaran tersedia di portal. Tidak ada transaksi sungguhan dalam contoh ini.'
    },
    manual: {
      states: ['Belum dibayar', 'Menunggu verifikasi', 'Lunas'],
      steps: ['1 · Belum dibayar', '2 · Diperiksa sekolah', '3 · Lunas'],
      roles: ['Langkah berikutnya · orang tua', 'Langkah berikutnya · staf sekolah', 'Selesai · sekolah dan orang tua'],
      messages: [
        'Orang tua membayar lewat transfer bank, lalu mengunggah bukti bayar ke portal.',
        'Bukti bayar sudah masuk. Staf sekolah memeriksa transfer sebelum mengonfirmasi pembayaran.',
        'Pembayaran terverifikasi. Orang tua dapat mengunduh bukti pembayaran dari portal.'
      ],
      parentNotes: [
        'Tagihan dan informasi pembayaran tersedia di portal.',
        'Bukti bayar telah dikirim. Tagihan belum berstatus lunas sampai diperiksa sekolah.',
        'Status tagihan sudah lunas setelah dikonfirmasi oleh sekolah.'
      ],
      labels: ['Simulasikan unggah bukti bayar', 'Verifikasi sebagai staf sekolah'],
      staffNote: 'Bukti transfer contoh sudah diterima dan menunggu pemeriksaan.',
      receipt: 'Bukti pembayaran tersedia setelah verifikasi sekolah. Tidak ada transaksi sungguhan dalam contoh ini.'
    }
  };
  let paymentStep = 0;
  let paymentMethod = 'online';
  const paymentAction = byId('payment-action');
  const methodButtons = [...document.querySelectorAll('[data-pay-method]')];
  function renderPayment() {
    const flow = paymentFlows[paymentMethod];
    const state = ['unpaid', 'submitted', 'paid'][paymentStep];
    methodButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.payMethod === paymentMethod)));
    document.querySelectorAll('[data-payment-badge]').forEach((badge) => {
      badge.textContent = flow.states[paymentStep];
      badge.dataset.state = state;
    });
    byId('payment-message').textContent = flow.messages[paymentStep];
    byId('payment-role').textContent = flow.roles[paymentStep];
    paymentAction.hidden = paymentStep === 2;
    paymentAction.textContent = flow.labels[paymentStep] || '';
    byId('payment-proof').textContent = flow.staffNote;
    byId('payment-proof').hidden = paymentStep !== 1;
    byId('payment-receipt').textContent = flow.receipt;
    byId('payment-receipt').hidden = paymentStep !== 2;
    byId('payment-parent-note').textContent = flow.parentNotes[paymentStep];
    document.querySelectorAll('[data-payment-step]').forEach((item, index) => {
      item.textContent = flow.steps[index];
      item.classList.toggle('is-current', index === paymentStep);
      if (index === paymentStep) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
  }
  // Switching the way to pay starts that flow from the unpaid invoice.
  methodButtons.forEach((button) => button.addEventListener('click', () => {
    paymentMethod = button.dataset.payMethod;
    paymentStep = 0;
    renderPayment();
  }));
  paymentAction.addEventListener('click', () => {
    paymentStep = Math.min(paymentStep + 1, 2);
    renderPayment();
  });
  byId('demo-reset').addEventListener('click', () => {
    activityNote.value = initialNote;
    activityNote.setCustomValidity('');
    activityStatus.textContent = '';
    parentPlaceholder.hidden = false;
    parentActivity.hidden = true;
    paymentStep = 0;
    paymentMethod = 'online';
    renderPayment();
  });
  renderPayment();

  document.addEventListener('click', (event) => {
    const login = document.querySelector('.login');
    if (login.open && !login.contains(event.target)) login.open = false;
  });

  // The existing contact destination is retained. The local demo never submits data.
  const contactForm = byId('jadwalkan-demo');
  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const status = contactForm.querySelector('[role="status"]');
    const submitButton = contactForm.querySelector('[type="submit"]');
    const payload = Object.fromEntries(new FormData(contactForm));
    payload._replyto = payload.email;
    status.textContent = 'Mengirim permintaan jadwal…';
    submitButton.disabled = true;
    try {
      const response = await fetch('https://formsubmit.co/ajax/the.class.ping@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) throw new Error('Contact request failed');
      const result = await response.json();
      if (result.success !== true && result.success !== 'true') throw new Error('Contact request was not accepted');
      status.textContent = 'Terima kasih! Tim Classping akan menghubungi Anda lewat email dalam 1 hari kerja untuk mencocokkan jadwal demo.';
      contactForm.reset();
    } catch {
      status.textContent = 'Permintaan belum terkirim. Silakan coba lagi atau atur jadwal lewat WhatsApp di bawah.';
    } finally {
      submitButton.disabled = false;
    }
  });
})();
