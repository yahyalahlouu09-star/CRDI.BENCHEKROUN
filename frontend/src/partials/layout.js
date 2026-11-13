import { photoData } from '../lib/photo.js';
import { html, raw } from '../lib/html.js';
import { icon, logoMark } from '../lib/icons.js';
import { LANGS, pagePath } from '../lib/routes.js';

const LANG_LABEL = { fr: 'FR', ar: 'ع', en: 'EN' };

/** Données transmises au JavaScript du navigateur (lues depuis un bloc JSON : compatible CSP stricte). */
function appData(ctx) {
  const { d, center } = ctx;
  const data = {
    lang: ctx.lang,
    whatsapp: center.whatsapp,
    prescriptionUpload: Boolean(center.prescriptionUpload),
    privacyUrl: ctx.url({ id: 'privacy' }),
    exams: Object.fromEntries([...center.exams.map((e) => e.id), 'other'].map((id) => [id, d.exams[id].name])),
    periods: Object.fromEntries(Object.entries(d.periods).map(([k, v]) => [k, `${v.label} (${v.hint})`])),
    booking: d.booking,
    wa: d.wa,
    tour: { goTo: d.home.tour.goTo },
    reviews: d.home.reviews,
    film: ctx.film ? (({ loading, error }) => ({ loading, error }))(d.home.film) : undefined,
  };
  // « </ » neutralisé : impossible de fermer la balise <script> depuis les données.
  return raw(`<script type="application/json" id="app-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
}

function head(ctx, { title, description, ogImage, jsonLd = [], noindex = false }) {
  const { d, siteUrl, page } = ctx;
  const canonical = `${siteUrl}${ctx.url(page)}`;
  const image = ogImage ? `${siteUrl}${photoData(ctx, ogImage).og}` : null;
  return html`<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
${noindex ? html`<meta name="robots" content="noindex">` : html`<link rel="canonical" href="${canonical}">`}
${
  noindex
    ? ''
    : [
        ...LANGS.map((l) => html`<link rel="alternate" hreflang="${l}" href="${siteUrl}${ctx.urlFor(l, page)}">`),
        html`<link rel="alternate" hreflang="x-default" href="${siteUrl}${ctx.urlFor('fr', page)}">`,
      ]
}
<meta name="theme-color" content="#0d1412">
<meta name="color-scheme" content="light">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${d.meta.siteName}">
<meta property="og:locale" content="${d.locale}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
${image ? html`<meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${ctx.fonts.map((f) => html`<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin>`)}
<link rel="stylesheet" href="${ctx.assets.css}">
<script src="${ctx.assets.boot}"></script>
<script type="module" src="${ctx.assets.js}"></script>
${jsonLd.map((obj) => raw(`<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`))}
</head>`;
}

function langSwitch(ctx, cls = '') {
  return html`<div class="lang-switch ${cls}" role="group" aria-label="${ctx.d.nav.language}">${LANGS.map((l) =>
    l === ctx.lang
      ? html`<span class="lang-switch__item is-current" aria-current="true" lang="${l}">${LANG_LABEL[l]}</span>`
      : html`<a class="lang-switch__item" href="${ctx.urlFor(l, ctx.page)}" hreflang="${l}" lang="${l}" data-lang="${l}">${LANG_LABEL[l]}</a>`,
  )}</div>`;
}

function header(ctx) {
  const { d } = ctx;
  const home = ctx.url({ id: 'home' });
  const onHome = ctx.page.id === 'home';
  const links = [
    [onHome ? '#visite' : `${home}#visite`, d.nav.visit, false],
    [onHome ? '#examens' : `${home}#examens`, d.nav.exams, ctx.page.id === 'exam'],
    // Accueil en visite filmée : le médecin et le contact sont des scènes de la visite.
    [onHome && ctx.film ? '#medecin' : ctx.url({ id: 'doctor' }), d.nav.doctor, ctx.page.id === 'doctor'],
    [onHome && ctx.film ? '#contact' : ctx.url({ id: 'contact' }), d.nav.contact, ctx.page.id === 'contact'],
  ];
  return html`<header class="site-header" data-header>
  <div class="container site-header__inner">
    <a class="brand" href="${home}" aria-label="${d.nav.home}">
      ${logoMark({ size: 44 })}
      <span class="brand__text"><span class="brand__name">${d.meta.siteName}</span><span class="brand__tag">${d.brand.tagline}</span></span>
    </a>
    <nav class="nav" aria-label="${d.nav.menu}">
      <ul class="nav__list">${links.map(
        ([href, label, current]) => html`<li><a class="nav__link" href="${href}"${current ? raw(' aria-current="page"') : ''}>${label}</a></li>`,
      )}</ul>
    </nav>
    <div class="site-header__actions">
      ${langSwitch(ctx, 'lang-switch--header')}
      <button class="btn btn--primary btn--sm site-header__book" type="button" data-book>${icon('whatsapp', { size: 18 })}<span>${d.nav.book}</span></button>
      <button class="burger" type="button" aria-expanded="false" aria-controls="mobile-menu" data-burger>
        <span class="sr-only">${d.nav.openMenu}</span><span class="burger__lines" aria-hidden="true"></span>
      </button>
    </div>
  </div>
  <div class="mobile-menu" id="mobile-menu" hidden data-mobile-menu>
    <nav class="container mobile-menu__inner" aria-label="${d.nav.menu}">
      <ul class="mobile-menu__list">${links.map(
        ([href, label], i) => html`<li><a class="mobile-menu__link" href="${href}"><span class="mono">0${i + 1}</span>${label}</a></li>`,
      )}</ul>
      <div class="mobile-menu__foot">
        <button class="btn btn--primary btn--lg btn--block" type="button" data-book>${icon('whatsapp')}<span>${d.common.bookCta}</span></button>
        ${langSwitch(ctx, 'lang-switch--menu')}
      </div>
    </nav>
  </div>
</header>`;
}

function footer(ctx) {
  const { d, center } = ctx;
  const home = ctx.url({ id: 'home' });
  const year = new Date().getFullYear();
  return html`<footer class="site-footer">
  <div class="container site-footer__grid">
    <div class="site-footer__brand">
      <a class="brand brand--light" href="${home}" aria-label="${d.nav.home}">
        ${logoMark({ size: 48 })}
        <span class="brand__text"><span class="brand__name">${d.meta.siteName}</span><span class="brand__tag">${d.brand.tagline}</span></span>
      </a>
      <p class="site-footer__tagline">${d.footer.tagline}</p>
      <p class="site-footer__secure">${icon('lock', { size: 16 })}<span>${d.footer.secure}</span></p>
    </div>
    <nav class="site-footer__col" aria-label="${d.footer.explore}">
      <p class="site-footer__title">${d.footer.explore}</p>
      <ul>
        <li><a href="${home}#visite">${d.nav.visit}</a></li>
        <li><a href="${ctx.url({ id: 'doctor' })}">${d.nav.doctor}</a></li>
        <li><a href="${ctx.url({ id: 'contact' })}">${d.nav.contact}</a></li>
      </ul>
    </nav>
    <nav class="site-footer__col" aria-label="${d.footer.exams}">
      <p class="site-footer__title">${d.footer.exams}</p>
      <ul>${center.exams.map((e) => html`<li><a href="${ctx.url({ id: 'exam', exam: e })}">${d.exams[e.id].name}</a></li>`)}</ul>
    </nav>
    <div class="site-footer__col">
      <p class="site-footer__title">${d.footer.info}</p>
      <ul>
        <li><a href="${ctx.url({ id: 'privacy' })}">${d.footer.privacy}</a></li>
        ${center.instagram ? html`<li><a class="site-footer__social" href="${center.instagram}" target="_blank" rel="noopener">${icon('instagram', { size: 18 })}<span>${d.common.instagramHandle}</span></a></li>` : ''}
      </ul>
      ${langSwitch(ctx, 'lang-switch--footer')}
    </div>
  </div>
  <div class="container site-footer__base">
    <p>© ${year} ${d.meta.siteName}. ${d.footer.rights}</p>
    <p>${d.footer.emergency}</p>
  </div>
</footer>`;
}

function bookingDialog(ctx) {
  const { d, center } = ctx;
  const b = d.booking;
  const exams = [...center.exams.map((e) => e.id), 'other'];
  return html`<dialog class="booking" id="booking" aria-labelledby="booking-title" data-booking>
  <div class="booking__panel">
    <header class="booking__head">
      <div>
        <p class="eyebrow">${icon('whatsapp', { size: 16 })}<span>WhatsApp</span></p>
        <h2 class="booking__title" id="booking-title">${b.title}</h2>
      </div>
      <button class="icon-btn" type="button" data-close aria-label="${b.close}">${icon('close')}</button>
    </header>
    <div class="booking__body">
      <form class="booking__form" novalidate data-form>
        <p class="booking__intro">${b.intro}</p>
        <fieldset class="field" data-field="exam">
          <legend class="field__label">${b.exam}</legend>
          <div class="choices choices--exam">${exams.map(
            (id) => html`<label class="choice"><input type="radio" name="exam" value="${id}" required aria-describedby="err-exam"><span class="choice__box"><span class="choice__title">${d.exams[id].name}</span><span class="choice__hint">${d.exams[id].long}</span></span></label>`,
          )}</div>
          <p class="field__error" id="err-exam" hidden></p>
        </fieldset>
        <fieldset class="field" data-field="period">
          <legend class="field__label">${b.period}</legend>
          <div class="choices choices--period">${['morning', 'afternoon'].map(
            (p) => html`<label class="choice"><input type="radio" name="period" value="${p}" required aria-describedby="err-period"><span class="choice__box">${icon(
              p === 'morning' ? 'sun' : 'sunset',
              { size: 22, cls: 'choice__icon' },
            )}<span class="choice__title">${d.periods[p].label}</span><span class="choice__hint">${d.periods[p].hint}</span></span></label>`,
          )}</div>
          <p class="field__error" id="err-period" hidden></p>
        </fieldset>
        <div class="field" data-field="name">
          <label class="field__label" for="bk-name">${b.name}</label>
          <input class="input" id="bk-name" name="name" type="text" autocomplete="name" maxlength="80" required aria-describedby="err-name">
          <p class="field__error" id="err-name" hidden></p>
        </div>
        <div class="field" data-field="phone">
          <label class="field__label" for="bk-phone">${b.phone}</label>
          <input class="input" id="bk-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" placeholder="${b.phonePh}" required aria-describedby="hint-phone err-phone">
          <p class="field__hint" id="hint-phone">${b.phoneHint}</p>
          <p class="field__error" id="err-phone" hidden></p>
        </div>
        <div class="field" data-field="note">
          <label class="field__label" for="bk-note">${b.note} <span class="field__opt">(${b.optional})</span></label>
          <textarea class="input input--area" id="bk-note" name="note" rows="3" maxlength="500" placeholder="${b.notePh}" aria-describedby="hint-note err-note"></textarea>
          <p class="field__hint" id="hint-note"><span>${b.noteHint}</span><span class="field__count" data-count aria-hidden="true">0 / 500</span></p>
          <p class="field__error" id="err-note" hidden></p>
        </div>
        <div class="field upload" data-field="file" data-upload>
          <p class="field__label" id="lbl-file">${b.file.label} <span class="field__opt">(${b.optional})</span></p>
          <p class="field__hint" id="hint-file">${b.file.hint}</p>
          <label class="upload__drop" data-upload-pick>
            <input class="sr-only" id="bk-file" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" aria-labelledby="lbl-file" aria-describedby="hint-file err-file">
            <span class="upload__icon">${icon('clip', { size: 20 })}</span>
            <span class="upload__text"><span class="upload__cta">${b.file.choose}</span><span class="upload__types">${b.file.types}</span></span>
          </label>
          <div class="upload__card" hidden data-upload-card>
            <span class="upload__thumb" data-upload-thumb>${icon('doc', { size: 24 })}</span>
            <span class="upload__meta"><span class="upload__name" data-upload-name dir="auto"></span><span class="upload__size" data-upload-size></span></span>
            <span class="upload__actions">
              <button class="upload__btn" type="button" data-upload-preview>${b.file.preview}</button>
              <button class="upload__btn" type="button" data-upload-replace>${b.file.replace}</button>
              <button class="upload__btn upload__btn--danger" type="button" data-upload-remove aria-label="${b.file.remove}">${icon('trash', { size: 16 })}<span>${b.file.remove}</span></button>
            </span>
            <span class="upload__progress" hidden data-upload-progress><span class="upload__bar" data-upload-bar></span></span>
          </div>
          <p class="upload__secure" hidden data-upload-secure>${icon('lock', { size: 14 })}<span>${center.prescriptionUpload ? b.file.secure : b.file.secureWa}</span></p>
          <p class="field__error" id="err-file" hidden></p>
        </div>
        <div class="hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
        <div class="field" data-field="consent">
          <label class="check"><input type="checkbox" name="consent" required aria-describedby="err-consent"><span>${b.consent} <a href="${ctx.url({ id: 'privacy' })}">${b.privacy}</a></span></label>
          <p class="field__error" id="err-consent" hidden></p>
        </div>
        <div class="booking__alert" role="alert" hidden data-alert></div>
        <button class="btn btn--primary btn--lg btn--block" type="submit" data-submit>${icon('whatsapp')}<span data-submit-label>${b.submit}</span></button>
      </form>
      <div class="booking__done" hidden tabindex="-1" data-done>
        <div class="done__icon">${icon('check', { size: 28 })}</div>
        <h3 class="done__title">${b.readyTitle}</h3>
        <p class="done__text">${b.readyText}</p>
        <div class="done__ref" data-ref-wrap><span class="eyebrow">${b.reference}</span><strong class="done__ref-value" data-ref></strong></div>
        <dl class="done__summary" data-summary></dl>
        <p class="done__rx-title" hidden data-rx-step1><span class="done__rx-n">1</span>${b.file.waStep1}</p>
        <a class="btn btn--wa btn--lg btn--block" href="#" target="_blank" rel="noopener" data-wa-link>${icon('whatsapp')}<span>${b.send}</span></a>
        <p class="done__missing" hidden data-wa-missing>${b.waMissing}</p>
        <p class="done__file" hidden data-done-file>${icon('lock', { size: 18 })}<span>${b.fileDone}</span></p>
        <div class="done__rx" hidden data-done-rx>
          <p class="done__rx-title"><span class="done__rx-n">2</span>${b.file.waTitle}</p>
          <p class="done__rx-text" data-rx-share-text>${b.file.waShare}</p>
          <p class="done__rx-text" hidden data-rx-desk-text>${b.file.waDesktop}</p>
          <button class="btn btn--line btn--lg btn--block" type="button" data-rx-share>${icon('clip', { size: 20 })}<span>${b.file.waButton}</span></button>
          <button class="btn btn--line btn--lg btn--block" type="button" hidden data-rx-download>${icon('doc', { size: 20 })}<span>${b.file.waDownload}</span></button>
        </div>
        <p class="done__notice">${icon('clock', { size: 18 })}<span>${b.notConfirmed}</span></p>
        <p class="done__hint">${b.popupHint}</p>
        <div class="done__actions">
          <button class="btn btn--ghost" type="button" data-again>${b.again}</button>
          <button class="btn btn--ghost" type="button" data-close>${b.close}</button>
        </div>
      </div>
    </div>
  </div>
</dialog>`;
}

/** Document complet. `bodyClass` permet un en-tête transparent sur les pages à visuel plein écran. */
export function layout(ctx, { meta, body, bodyClass = '' }) {
  const { d } = ctx;
  return `<!doctype html>
<html lang="${ctx.lang}" dir="${d.dir}">
${head(ctx, meta)}
<body class="${bodyClass}">
<a class="skip-link" href="#main">${d.nav.skip}</a>
${header(ctx)}
${body}
${footer(ctx)}
${bookingDialog(ctx)}
${appData(ctx)}
</body>
</html>
`;
}

export { langSwitch };
