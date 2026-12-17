import { html, fmt } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { examArt } from '../lib/illustrations.js';
import { photo } from '../lib/photo.js';
import { breadcrumbLd, examLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { bookButton, ctaBand, pageHero } from './shared.js';

export default function examPage(ctx) {
  const { d, center } = ctx;
  const exam = ctx.page.exam;
  const t = d.examPage[exam.id];
  const name = d.exams[exam.id].name;
  const home = ctx.url({ id: 'home' });
  const self = ctx.url(ctx.page);
  // « Autres examens » : les trois suivants dans la liste (en boucle), puis le lien vers tous les examens.
  const at = center.exams.indexOf(exam);
  const others = [1, 2, 3].map((k) => center.exams[(at + k) % center.exams.length]).filter((e) => e !== exam);
  const visual = (e, opts) => (e.photo ? photo(ctx, e.photo, opts) : examArt(e.id));

  const blocks = [
    ['scan', d.examPage.about, html`${t.about.map((p) => html`<p>${p}</p>`)}`],
    ['clock', d.examPage.steps, html`<ol class="numbered">${t.steps.map((s, i) => html`<li><span>${i + 1}</span><p>${s}</p></li>`)}</ol>`],
    ['check', d.examPage.prep, html`<ul class="checks">${t.prep.map((s) => html`<li>${icon('check', { size: 18 })}<span>${s}</span></li>`)}</ul>`],
    ['lock', d.examPage.good, html`<ul class="checks">${t.good.map((s) => html`<li>${icon('arrow', { size: 18, cls: 'icon--flip' })}<span>${s}</span></li>`)}</ul>`],
  ];

  const body = html`<main id="main">
  ${pageHero(ctx, {
    crumbs: [[d.nav.exams, ctx.url({ id: 'exams' })], [name, null]],
    eyebrow: exam.equipment ? `${d.examPage.eyebrow} · ${exam.equipment}` : d.examPage.eyebrow,
    title: html`${name} <em>${d.exams[exam.id].long}</em>`,
    lead: t.lead,
    extra: html`<div class="hx__actions">${bookButton(ctx, { label: d.exams[exam.id].bookCta, exam: exam.id })}</div>`,
    media: html`<div class="frame frame--tall">${visual(exam, { sizes: '(min-width: 960px) 40vw, 92vw', eager: true, priority: true })}</div>`,
  })}

  <section class="section--tight">
    <div class="container info-grid">${blocks.map(
      ([ic, title, content]) => html`<article class="card info-card" data-reveal>
        <span class="card__icon">${icon(ic, { size: 22 })}</span>
        <h2 class="card__title">${title}</h2>
        <div class="info-card__body">${content}</div>
      </article>`,
    )}</div>
    <div class="container"><p class="notice">${icon('clock', { size: 18 })}<span>${d.examPage.general}</span></p></div>
  </section>

  ${ctaBand(ctx, { title: fmt(d.examPage.ctaTitle, { exam: name }), text: d.examPage.ctaText, exam: exam.id, label: d.exams[exam.id].bookCta })}

  ${
    others.length
      ? html`<section class="section--tight" aria-labelledby="related-title">
    <div class="container">
      <h2 class="section-title related__title" id="related-title">${d.examPage.otherExams}</h2>
      <div class="related">${others.map(
        (e) => html`<a class="card related-card" href="${ctx.url({ id: 'exam', exam: e })}">
          <span class="frame frame--square related-card__media">${visual(e, { sizes: '8rem', alt: '' })}</span>
          <span><span class="card__title">${d.exams[e.id].name}</span><span class="card__text">${d.exams[e.id].short}</span></span>
          ${icon('arrow', { cls: 'icon--flip' })}
        </a>`,
      )}<a class="card related-card related-card--all" href="${ctx.url({ id: 'exams' })}"><span class="card__title">${d.examsPage.all}</span>${icon('arrow', { cls: 'icon--flip' })}</a></div>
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
      ogImage: exam.photo || 'about.hero',
      jsonLd: [examLd(ctx, exam), breadcrumbLd(ctx, [[d.meta.siteName, home], [d.nav.exams, ctx.url({ id: 'exams' })], [name, self]])],
    },
    body,
  });
}
