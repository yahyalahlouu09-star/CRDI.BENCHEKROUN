import { buildWhatsAppMessage, data, normalizePhone, whatsappUrl } from './util.js';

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
  if (!dialog || typeof dialog.showModal !== 'function') return;

  const b = data.booking;
  const form = dialog.querySelector('[data-form]');
  const done = dialog.querySelector('[data-done]');
  const alertBox = dialog.querySelector('[data-alert]');
  const submit = dialog.querySelector('[data-submit]');
  const submitLabel = dialog.querySelector('[data-submit-label]');
  const counter = dialog.querySelector('[data-count]');
  const note = form.elements.note;
  let opener = null;

  /* ── Ouverture / fermeture ── */
  function open(exam) {
    if (!done.hidden) reset();
    if (exam && form.elements.exam) {
      const radio = [...form.elements.exam].find((r) => r.value === exam);
      if (radio) radio.checked = true;
    }
    dialog.showModal();
    document.documentElement.classList.add('dialog-open');
    const first = form.querySelector('input[name="exam"]:checked') ? form.querySelector('input[name="period"]') : form.querySelector('input[name="exam"]');
    first?.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-book]');
    if (!trigger) return;
    e.preventDefault();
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

  /* ── Validation ── */
  function validate() {
    const f = form.elements;
    const errors = {};
    if (!form.querySelector('input[name="exam"]:checked')) errors.exam = b.errors.required;
    if (!form.querySelector('input[name="period"]:checked')) errors.period = b.errors.required;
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

  function showErrors(errors) {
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
    first?.focus();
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
  const SERVER_FIELD_MSG = { name: b.errors.name, phone: b.errors.phone, consent: b.errors.consent, note: b.errors.too_long };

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
      btn.addEventListener('click', () => showDone(payload, null));
      alertBox.append(btn);
    }
    alertBox.hidden = false;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.hidden = true;
    const errors = validate();
    if (Object.keys(errors).length) return showErrors(errors);

    const f = form.elements;
    const payload = {
      exam: form.querySelector('input[name="exam"]:checked').value,
      period: form.querySelector('input[name="period"]:checked').value,
      name: f.name.value.trim(),
      phone: normalizePhone(f.phone.value),
      note: note.value.trim(),
      lang: data.lang,
      consent: true,
      website: f.website.value,
    };

    setLoading(true);
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 201 && body.ref) return showDone(payload, body.ref);
      if (res.status === 400 && body.error === 'validation' && body.details) {
        const errs = {};
        for (const key of Object.keys(body.details)) errs[key] = SERVER_FIELD_MSG[key] ?? b.errors.required;
        return showErrors(errs);
      }
      showAlert(res.status === 429 ? b.errors.rate : b.errors.server, payload);
    } catch {
      showAlert(b.errors.server, payload);
    } finally {
      setLoading(false);
    }
  });

  /* ── Écran final : envoi sur WhatsApp ── */
  function showDone(payload, ref) {
    const url = whatsappUrl(buildWhatsAppMessage(payload, ref));
    const refWrap = done.querySelector('[data-ref-wrap]');
    refWrap.hidden = !ref;
    done.querySelector('[data-ref]').textContent = ref ?? '';

    const summary = done.querySelector('[data-summary]');
    summary.replaceChildren();
    const rows = [
      [b.exam, data.exams[payload.exam]],
      [b.period, data.periods[payload.period]],
      [b.name, payload.name],
      [b.phone, payload.phone],
    ];
    if (payload.note) rows.push([b.note, payload.note]);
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
    dialog.querySelector('.booking__body').scrollTop = 0;
    done.focus({ preventScroll: true });
    // Ouverture automatique (peut être bloquée par le navigateur : le bouton reste disponible).
    if (url) window.open(url, '_blank', 'noopener');
  }

  function reset() {
    form.reset();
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
