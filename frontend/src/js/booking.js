import { buildWhatsAppMessage, data, dateRange, formatDate, normalizePhone, whatsappUrl } from './util.js';

/**
 * Demande de rendez-vous :
 *   1. validation (mêmes règles que le serveur) ;
 *   2. enregistrement chiffré côté serveur → référence ;
 *   3. ouverture de WhatsApp avec le message prérempli, que le patient envoie lui-même.
 * L'écran final rappelle que la demande N'EST PAS un rendez-vous confirmé.
 * Si le serveur est indisponible, le patient peut tout de même envoyer sa demande sur WhatsApp.
 */
export function initBooking() {
  const dialog = document.querySelector('[data-booking]');
  if (dialog && typeof dialog.showModal === 'function') setupBooking(dialog, true);
  // Formulaire posé directement dans la page (accueil) : même fonctionnement, sans fenêtre.
  for (const inline of document.querySelectorAll('[data-booking-inline]')) setupBooking(inline, false);
}

/** `dialog` : la fenêtre de réservation (`modal`) ou le bloc posé dans la page. */
function setupBooking(dialog, modal) {
  const b = data.booking;
  const form = dialog.querySelector('[data-form]');
  const done = dialog.querySelector('[data-done]');
  const alertBox = dialog.querySelector('[data-alert]');
  const submit = dialog.querySelector('[data-submit]');
  const submitLabel = dialog.querySelector('[data-submit-label]');
  const counter = dialog.querySelector('[data-count]');
  const note = form.elements.note;
  let opener = null;

  /* ── Ordonnance facultative : choix, aperçu, remplacement, retrait ── */
  const MAX_FILE = 10 * 1024 * 1024;
  const TYPES = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  const up = {
    input: form.elements.file,
    pick: dialog.querySelector('[data-upload-pick]'),
    card: dialog.querySelector('[data-upload-card]'),
    thumb: dialog.querySelector('[data-upload-thumb]'),
    name: dialog.querySelector('[data-upload-name]'),
    size: dialog.querySelector('[data-upload-size]'),
    progress: dialog.querySelector('[data-upload-progress]'),
    bar: dialog.querySelector('[data-upload-bar]'),
    secure: dialog.querySelector('[data-upload-secure]'),
    actions: dialog.querySelectorAll('[data-upload-card] button'),
  };
  const pdfThumb = up.thumb.innerHTML;
  let file = null;
  let fileUrl = null;

  const fmtSize = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} Mo`.replace('Mo', data.lang === 'en' ? 'MB' : data.lang === 'ar' ? 'ميغابايت' : 'Mo') : `${Math.max(1, Math.round(n / 1024))} ${data.lang === 'en' ? 'KB' : data.lang === 'ar' ? 'كيلوبايت' : 'Ko'}`);
  const fileType = (f) => TYPES[f.name.split('.').pop().toLowerCase()] ?? null;

  function checkFile(f) {
    const type = fileType(f);
    if (!type || (f.type && f.type !== type && !(type === 'image/jpeg' && f.type === 'image/jpg'))) return b.file.errors.type;
    if (f.size === 0) return b.file.errors.empty;
    if (f.size > MAX_FILE) return b.file.errors.size;
    return null;
  }

  function setFile(f) {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    file = f;
    fileUrl = f ? URL.createObjectURL(f) : null;
    up.card.hidden = !f;
    up.pick.hidden = Boolean(f);
    up.secure.hidden = !f;
    up.progress.hidden = true;
    up.bar.style.transform = 'scaleX(0)';
    if (!f) {
      up.input.value = '';
      return;
    }
    up.name.textContent = f.name;
    up.size.textContent = `${fmtSize(f.size)} · ${fileType(f) === 'application/pdf' ? b.file.pdf : f.name.split('.').pop().toUpperCase()}`;
    if (fileType(f) === 'application/pdf') up.thumb.innerHTML = pdfThumb;
    else {
      const img = document.createElement('img');
      img.src = fileUrl;
      img.alt = '';
      up.thumb.replaceChildren(img);
    }
  }

  up.input.addEventListener('change', () => {
    const f = up.input.files?.[0];
    if (!f) return;
    const err = checkFile(f);
    if (err) {
      up.input.value = '';
      return showErrors({ file: err }, { focus: false });
    }
    clearFieldError(up.input);
    setFile(f);
  });
  dialog.querySelector('[data-upload-replace]').addEventListener('click', () => up.input.click());
  dialog.querySelector('[data-upload-remove]').addEventListener('click', () => {
    setFile(null);
    up.pick.focus();
  });
  // Aperçu local : le fichier ne quitte pas l'appareil avant l'envoi de la demande.
  dialog.querySelector('[data-upload-preview]').addEventListener('click', () => fileUrl && window.open(fileUrl, '_blank', 'noopener'));
  up.pick.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      up.input.click();
    }
  });

  /* ── Ouverture / fermeture ── */
  function open(exam) {
    if (!done.hidden) reset();
    if (exam && form.elements.exam) {
      const radio = [...form.elements.exam].find((r) => r.value === exam);
      if (radio) radio.checked = true;
    }
    // Date souhaitée : à partir d'aujourd'hui, dans les 3 prochains mois (le centre confirme l'heure sur WhatsApp).
    const { min, max } = dateRange();
    form.elements.date.min = min;
    form.elements.date.max = max;
    dialog.showModal();
    document.documentElement.classList.add('dialog-open');
    const first = form.querySelector('input[name="exam"]:checked') ? form.elements.date : form.querySelector('input[name="exam"]');
    first?.focus({ preventScroll: true });
    // Filet de sécurité (navigateurs sans « overflow: clip ») : la fenêtre ne doit jamais rester défilée.
    const unscroll = () => { dialog.scrollTop = 0; dialog.scrollLeft = 0; };
    unscroll();
    dialog.querySelector('.booking__panel')?.addEventListener('animationend', unscroll, { once: true });
  }

  if (modal) {
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-book]');
      if (!trigger) return;
      e.preventDefault();
      // Page qui contient déjà le formulaire (accueil) : on s'y rend, examen présélectionné, sans fenêtre.
      const inline = document.querySelector('[data-booking-inline]');
      if (inline && !inline.querySelector('[data-done]:not([hidden])')) {
        const f = inline.querySelector('[data-form]');
        const radio = trigger.dataset.exam && [...f.elements.exam].find((r) => r.value === trigger.dataset.exam);
        if (radio) radio.checked = true;
        // Le focus d'abord (sans défiler), puis le défilement : le focus interromprait un défilement doux en cours.
        (f.querySelector('input[name="exam"]:checked') ? f.elements.date : f.querySelector('input[name="exam"]'))?.focus({ preventScroll: true });
        inline.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      opener = trigger;
      open(trigger.dataset.exam);
    });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('dialog-open');
      if (opener?.isConnected && opener.offsetParent !== null) opener.focus({ preventScroll: true });
    });
  } else {
    const { min, max } = dateRange();
    form.elements.date.min = min;
    form.elements.date.max = max;
  }

  /* ── Validation ── */
  function validate() {
    const f = form.elements;
    const errors = {};
    if (!form.querySelector('input[name="exam"]:checked')) errors.exam = b.errors.required;
    const date = f.date.value;
    const { min, max } = dateRange();
    if (!date) errors.date = b.errors.required;
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < min || date > max) errors.date = b.errors.date;
    const name = f.name.value.trim();
    if (!name) errors.name = b.errors.required;
    else if (name.length < 2) errors.name = b.errors.name;
    else if (name.length > 80) errors.name = b.errors.too_long;
    if (!f.phone.value.trim()) errors.phone = b.errors.required;
    else if (!normalizePhone(f.phone.value)) errors.phone = b.errors.phone;
    if (note.value.length > 500) errors.note = b.errors.too_long;
    if (!f.consent.checked) errors.consent = b.errors.consent;
    return errors;
  }

  function showErrors(errors, { focus = true } = {}) {
    let first = null;
    form.querySelectorAll('[data-field]').forEach((field) => {
      const key = field.dataset.field;
      const msg = errors[key];
      const err = field.querySelector('.field__error');
      const controls = field.querySelectorAll('input, textarea');
      err.textContent = msg ?? '';
      err.hidden = !msg;
      if (field.tagName === 'FIELDSET') field.toggleAttribute('aria-invalid', Boolean(msg));
      controls.forEach((c) => (msg ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid')));
      if (msg && !first) first = controls[0];
    });
    if (focus) first?.focus();
  }

  function clearFieldError(target) {
    const field = target.closest('[data-field]');
    if (!field) return;
    const err = field.querySelector('.field__error');
    if (err.hidden) return;
    err.hidden = true;
    field.removeAttribute('aria-invalid');
    field.querySelectorAll('[aria-invalid]').forEach((c) => c.removeAttribute('aria-invalid'));
  }
  form.addEventListener('input', (e) => clearFieldError(e.target));
  form.addEventListener('change', (e) => clearFieldError(e.target));
  note.addEventListener('input', () => (counter.textContent = `${note.value.length} / 500`));

  /* ── Envoi ── */
  const SERVER_FIELD_MSG = { name: b.errors.name, phone: b.errors.phone, consent: b.errors.consent, note: b.errors.too_long, date: b.errors.date };
  const UPLOAD_ERRORS = { file_type: b.file.errors.type, file_too_large: b.file.errors.size, file_empty: b.file.errors.empty, file_unsafe: b.file.errors.unsafe, upload_expired: b.file.errors.expired };

  /** Envoi du fichier brut avec progression (XMLHttpRequest : seule API qui la mesure à l'envoi). */
  function uploadFile(ref, token) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/requests/${encodeURIComponent(ref)}/prescription`);
      xhr.setRequestHeader('Content-Type', fileType(file));
      xhr.setRequestHeader('X-Upload-Token', token);
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      xhr.upload.addEventListener('progress', (e) => {
        if (!e.lengthComputable) return;
        const pct = Math.round((e.loaded / e.total) * 100);
        up.bar.style.transform = `scaleX(${e.loaded / e.total})`;
        submitLabel.textContent = b.file.uploading.replace('{pct}', String(pct));
      });
      xhr.addEventListener('load', () => {
        let body = {};
        try {
          body = JSON.parse(xhr.responseText || '{}');
        } catch {}
        if (xhr.status === 201 || body.error === 'already_uploaded') resolve();
        else reject(new Error(body.error || 'upload_failed'));
      });
      xhr.addEventListener('error', () => reject(new Error('network')));
      xhr.addEventListener('abort', () => reject(new Error('network')));
      up.progress.hidden = false;
      up.actions.forEach((btn) => (btn.disabled = true));
      xhr.send(file);
    });
  }

  /** Demande enregistrée, ordonnance à envoyer (ou à renvoyer après un échec). */
  async function sendPrescription(payload, ref, token) {
    setLoading(true);
    try {
      await uploadFile(ref, token);
      showDone(payload, ref, true);
    } catch (err) {
      const msg = UPLOAD_ERRORS[err.message];
      alertBox.replaceChildren();
      const p = document.createElement('p');
      p.textContent = `${b.file.errors.failed} ${msg ?? ''}`.trim();
      alertBox.append(p);
      const row = document.createElement('div');
      row.className = 'booking__alert-actions';
      if (!['file_type', 'file_too_large', 'file_empty', 'file_unsafe', 'upload_expired'].includes(err.message)) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'btn btn--line btn--sm';
        retry.textContent = b.file.errors.retry;
        retry.addEventListener('click', () => sendPrescription(payload, ref, token));
        row.append(retry);
      }
      const skip = document.createElement('button');
      skip.type = 'button';
      skip.className = 'btn btn--wa btn--sm';
      skip.textContent = b.file.errors.skip;
      skip.addEventListener('click', () => showDone(payload, ref, false));
      row.append(skip);
      alertBox.append(row);
      alertBox.hidden = false;
      up.actions.forEach((btn) => (btn.disabled = false));
    } finally {
      setLoading(false);
    }
  }

  function setLoading(on) {
    submit.disabled = on;
    submit.classList.toggle('is-loading', on);
    submitLabel.textContent = on ? b.sending : b.submit;
  }

  function showAlert(message, payload) {
    alertBox.replaceChildren();
    const p = document.createElement('p');
    p.textContent = message;
    alertBox.append(p);
    if (payload && data.whatsapp) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--wa btn--sm';
      btn.textContent = b.errors.sendAnyway;
      btn.addEventListener('click', () => showDone(payload, null, false));
      alertBox.append(btn);
    }
    alertBox.hidden = false;
  }

  /* Identifiant unique de soumission : un double clic ou une relance après coupure réseau ne crée pas deux demandes. */
  const newSubmissionId = () =>
    crypto.randomUUID?.() ??
    '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
  let submissionId = newSubmissionId();

  /* CAPTCHA adaptatif (Cloudflare Turnstile) : chargé UNIQUEMENT si le serveur le demande (comportement suspect). */
  let turnstileLoading = null;
  function loadTurnstile() {
    turnstileLoading ??= new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true;
      sc.onload = () => resolve(window.turnstile);
      sc.onerror = () => { turnstileLoading = null; reject(new Error('captcha')); };
      document.head.append(sc);
    });
    return turnstileLoading;
  }
  async function solveCaptcha(siteKey) {
    const ts = await loadTurnstile();
    return new Promise((resolve, reject) => {
      alertBox.replaceChildren();
      const box = document.createElement('div');
      alertBox.append(box);
      alertBox.hidden = false;
      ts.render(box, {
        sitekey: siteKey,
        language: data.lang,
        callback: (token) => { alertBox.hidden = true; resolve(token); },
        'error-callback': () => reject(new Error('captcha')),
      });
    });
  }
  async function postRequest(payload) {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 428 && body.details?.siteKey && !payload.captchaToken) {
      const captchaToken = await solveCaptcha(body.details.siteKey);
      return postRequest({ ...payload, captchaToken });
    }
    return { res, body };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.hidden = true;
    const errors = validate();
    if (Object.keys(errors).length) return showErrors(errors);

    const f = form.elements;
    const payload = {
      exam: form.querySelector('input[name="exam"]:checked').value,
      date: f.date.value,
      name: f.name.value.trim(),
      phone: normalizePhone(f.phone.value),
      note: note.value.trim(),
      lang: data.lang,
      consent: true,
      website: f.website.value,
      submissionId,
      // Dépôt sur le serveur seulement s'il est activé (center.config.js → prescriptionUpload) ;
      // sinon l'ordonnance est envoyée par le patient dans la conversation WhatsApp.
      ...(file && data.prescriptionUpload ? { prescription: true } : {}),
    };

    setLoading(true);
    let handedOff = false; // l'envoi de l'ordonnance prend le relais (et gère lui-même l'état du bouton)
    try {
      const { res, body } = await postRequest(payload);
      if ((res.status === 201 || res.status === 200) && body.ref) {
        submissionId = newSubmissionId(); // la prochaine demande sera une nouvelle soumission
        if (file && body.uploadToken) {
          handedOff = true;
          return void sendPrescription(payload, body.ref, body.uploadToken);
        }
        return showDone(payload, body.ref, false);
      }
      // Site publié sans serveur (ex. Vercel) : pas d'enregistrement possible, on passe directement à WhatsApp.
      if (res.status === 404 || res.status === 405 || !res.headers.get('content-type')?.includes('application/json')) {
        return showDone(payload, null, false);
      }
      if (res.status === 400 && body.error === 'validation' && body.details) {
        const errs = {};
        for (const key of Object.keys(body.details)) errs[key] = SERVER_FIELD_MSG[key] ?? b.errors.required;
        return showErrors(errs);
      }
      showAlert(res.status === 429 ? b.errors.rate : b.errors.server, payload);
    } catch {
      showAlert(b.errors.server, payload);
    } finally {
      if (!handedOff) setLoading(false);
    }
  });

  /* ── Écran final : envoi sur WhatsApp ── */
  function showDone(payload, ref, attached) {
    // Ordonnance choisie mais non déposée sur le serveur : le patient l'envoie dans la conversation WhatsApp.
    const viaWhatsApp = Boolean(file) && !attached;
    const url = whatsappUrl(buildWhatsAppMessage(payload, ref, attached ? 'server' : viaWhatsApp ? 'whatsapp' : null));
    done.querySelector('[data-done-file]').hidden = !attached;
    showPrescriptionStep(viaWhatsApp && Boolean(url));
    const refWrap = done.querySelector('[data-ref-wrap]');
    refWrap.hidden = !ref;
    done.querySelector('[data-ref]').textContent = ref ?? '';

    const summary = done.querySelector('[data-summary]');
    summary.replaceChildren();
    const rows = [
      [b.exam, data.exams[payload.exam]],
      [b.date, formatDate(payload.date)],
      [b.name, payload.name],
      [b.phone, payload.phone],
    ];
    if (payload.note) rows.push([b.note, payload.note]);
    if (file) rows.push([b.file.label, file.name]);
    for (const [k, v] of rows) {
      const div = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = k;
      dd.textContent = v;
      dd.dir = k === b.phone ? 'ltr' : 'auto'; // texte saisi : sens d'écriture propre (ex. remarque en français sur le site arabe)
      div.append(dt, dd);
      summary.append(div);
    }

    const link = done.querySelector('[data-wa-link]');
    link.hidden = !url;
    done.querySelector('[data-wa-missing]').hidden = Boolean(url);
    if (url) link.href = url;

    form.hidden = true;
    done.hidden = false;
    if (modal) dialog.querySelector('.booking__body').scrollTop = 0;
    else dialog.scrollIntoView({ block: 'start', behavior: 'smooth' });
    done.focus({ preventScroll: true });
    // Ouverture automatique (peut être bloquée par le navigateur : le bouton reste disponible).
    if (url) window.open(url, '_blank', 'noopener');
  }

  /* ── Étape 2 : envoi de l'ordonnance dans la conversation WhatsApp, par le patient lui-même ── */
  const rxBox = done.querySelector('[data-done-rx]');
  const rxShare = done.querySelector('[data-rx-share]');
  const rxDownload = done.querySelector('[data-rx-download]');
  const canShareFile = (f) => {
    try {
      return Boolean(f && navigator.canShare?.({ files: [f] }));
    } catch {
      return false;
    }
  };

  function showPrescriptionStep(on) {
    rxBox.hidden = !on;
    done.querySelector('[data-rx-step1]').hidden = !on;
    if (!on) return;
    // Téléphone : feuille de partage avec le fichier déjà sélectionné (choisir WhatsApp, puis le centre).
    // Ordinateur : le fichier se joint avec le trombone dans la conversation ouverte.
    const share = canShareFile(file);
    rxShare.hidden = !share;
    rxDownload.hidden = share;
    done.querySelector('[data-rx-share-text]').hidden = !share;
    const desk = done.querySelector('[data-rx-desk-text]');
    desk.hidden = share;
    desk.textContent = b.file.waDesktop.replace('{name}', file.name);
  }

  rxShare.addEventListener('click', async () => {
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        rxShare.hidden = true;
        rxDownload.hidden = false;
        done.querySelector('[data-rx-desk-text]').hidden = false;
      }
    }
  });
  rxDownload.addEventListener('click', () => {
    if (!fileUrl) return;
    const a = document.createElement('a');
    a.href = fileUrl;
    a.download = file.name;
    a.target = '_blank';
    a.rel = 'noopener';
    a.click();
  });

  function reset() {
    form.reset();
    setFile(null);
    counter.textContent = '0 / 500';
    alertBox.hidden = true;
    showErrors({});
    done.hidden = true;
    form.hidden = false;
  }
  dialog.querySelector('[data-again]').addEventListener('click', () => {
    reset();
    form.querySelector('input[name="exam"]')?.focus();
  });
}
