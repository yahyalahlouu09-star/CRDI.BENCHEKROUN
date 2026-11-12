import { html, fmt } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { photo } from '../lib/photo.js';
import { breadcrumbLd, examLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { breadcrumb, ctaBand } from './shared.js';

export default function examPage(ctx) {
  const { d, center } = ctx;
  const exam = ctx.page.exam;
  const t = d.examPage[exam.id];
  const name = d.exams[exam.id].name;
  const home = ctx.url({ id: 'home' });
  const self = ctx.url(ctx.page);
  const others = center.exams.filter((e) => e.id !== exam.id);

  const sections = [
    ['about', d.examPage.about, html`${t.about.map((p) => html`<p>${p}</p>`)}`],
    ['steps', d.examPage.steps, html`<ol class="numbered">${t.steps.map((s) => html`<li>${s}</li>`)}</ol>`],
    ['prep', d.examPage.prep, html`<ul class="checklist">${t.prep.map((s) => html`<li>${icon('check', { size: 18 })}<span>${s}</span></li>`)}</ul>`],
    ['good', d.examPage.good, html`<ul class="bullets">${t.good.map((s) => html`<li>${s}</li>`)}</ul>`],
  ];

  const body = html`<main id="main">
  <section class="page-hero page-hero--split" aria-labelledby="page-title">
    <div class="container page-hero__grid">
      <div class="page-hero__text">
        ${breadcrumb(ctx, [[d.nav.homeShort, home], [d.nav.exams, `${home}#examens`], [name, null]])}
        <p class="eyebrow">${d.examPage.eyebrow} · ${exam.equipment}</p>
        <h1 class="display page-hero__title" id="page-title">${name}<em>${d.exams[exam.id].long}</em></h1>
        <p class="page-hero__lead">${t.lead}</p>
        <div class="actions">
          <button class="btn btn--primary btn--lg" type="button" data-book data-exam="${exam.id}">${icon('whatsapp')}<span>${d.exams[exam.id].bookCta}</span></button>
        </div>
      </div>
      <figure class="page-hero__figure">
        <div class="frame frame--tall frame--reveal">${photo(ctx, exam.photo, { sizes: '(min-width: 960px) 40vw, 92vw', eager: true, priority: true })}</div>
        <figcaption class="caption">${d.examPage.equipment} — ${t.equipment}</figcaption>
      </figure>
    </div>
  </section>

  <section class="section article" aria-label="${name}">
    <div class="container article__grid">
      <nav class="article__toc" aria-label="${name}">
        <ol>${sections.map(([id, title], i) => html`<li><a href="#${id}"><span class="mono">0${i + 1}</span>${title}</a></li>`)}</ol>
      </nav>
      <div class="article__body">
        ${sections.map(
          ([id, title, content], i) => html`<section class="article__section" id="${id}" aria-labelledby="${id}-title" data-reveal>
            <h2 class="article__title" id="${id}-title"><span class="mono">0${i + 1}</span>${title}</h2>
            ${content}
          </section>`,
        )}
        <p class="callout">${icon('clock', { size: 20 })}<span>${d.examPage.general}</span></p>
      </div>
    </div>
  </section>

  ${ctaBand(ctx, { title: fmt(d.examPage.ctaTitle, { exam: name }), text: d.examPage.ctaText, exam: exam.id, label: d.exams[exam.id].bookCta })}

  ${
    others.length
      ? html`<section class="section related" aria-labelledby="related-title">
    <div class="container">
      <h2 class="section-title section-title--sm" id="related-title">${d.examPage.otherExams}</h2>
      <div class="related__grid">${others.map(
        (e) => html`<a class="related-card" href="${ctx.url({ id: 'exam', exam: e })}" data-reveal>
          <span class="related-card__media">${photo(ctx, e.photo, { sizes: '(min-width: 960px) 30vw, 40vw' })}</span>
          <span class="related-card__body"><span class="mono">${e.equipment}</span><span class="related-card__title">${d.exams[e.id].name}</span><span>${d.exams[e.id].short}</span></span>
          ${icon('arrow', { cls: 'icon--flip related-card__arrow' })}
        </a>`,
      )}</div>
    </div>
  </section>`
      : ''
  }
</main>`;

  return layout(ctx, {
    bodyClass: 'page-exam',
    meta: {
      title: fmt(d.meta.exam.title, { exam: name, long: d.exams[exam.id].long }),
      description: `${t.lead} ${d.examPage.ctaText}`,
      ogImage: exam.photo,
      jsonLd: [examLd(ctx, exam), breadcrumbLd(ctx, [[d.meta.siteName, home], [name, self]])],
    },
    body,
  });
}
