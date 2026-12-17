import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { mock } from '../lib/homeArt.js';
import { examArt } from '../lib/illustrations.js';
import { photo } from '../lib/photo.js';
import { breadcrumbLd, clinicLd } from '../lib/seo.js';
import { layout } from '../partials/layout.js';
import { ctaBand, pageHero } from './shared.js';

const SCANS = { mri: ['mri', 480], ct: ['ct', 480], xray: ['xray', 450], mammo: ['mammo', 468], us: ['us', 468] };

export default function examsPage(ctx) {
  const { d, center } = ctx;
  const p = d.examsPage;
  const home = ctx.url({ id: 'home' });

  // Ordre et liste : center.exams. Chaque examen a sa fiche ; sans photo, une illustration.
  const cards = center.exams.map((exam) => {
    const t = p.items[exam.id];
    const href = ctx.url({ id: 'exam', exam });
    // Photo réelle de la salle quand elle existe ; sinon une image d'examen, ou l'illustration.
    const scan = SCANS[exam.id];
    const media = exam.photo
      ? photo(ctx, exam.photo, { sizes: '(min-width: 1200px) 460px, (min-width: 960px) 24vw, (min-width: 600px) 45vw, 92vw', alt: '' })
      : scan
      ? mock(`scan-${scan[0]}`, scan[1], 288)
      : examArt(exam.id);
    return html`<li class="exam-card" data-reveal>
      <div class="exam-card__media">${media}</div>
      <div class="exam-card__body">
        <h2 class="exam-card__title"><a class="exam-card__link" href="${href}">${t.name}</a></h2>
        <p class="exam-card__text">${t.text}</p>
        <div class="exam-card__actions">
          <a class="card__more" href="${href}" tabindex="-1" aria-hidden="true">${p.more}${icon('arrow', { size: 16, cls: 'icon--flip' })}</a>
          <button class="card__more exam-card__book" type="button" data-book data-exam="${exam.id}">${p.book}${icon('arrow', { size: 16, cls: 'icon--flip' })}</button>
        </div>
      </div>
    </li>`;
  });

  const body = html`<main id="main">
  ${pageHero(ctx, { crumbs: [[d.nav.exams, null]], eyebrow: p.eyebrow, title: p.title, lead: p.lead })}
  <section class="section--tight">
    <ul class="container exam-grid">${cards}</ul>
  </section>
  ${ctaBand(ctx, { title: p.ctaTitle, text: p.ctaText })}
</main>`;

  return layout(ctx, {
    bodyClass: 'page-exams',
    meta: {
      title: d.meta.exams.title,
      description: d.meta.exams.description,
      ogImage: 'mri',
      jsonLd: [clinicLd(ctx), breadcrumbLd(ctx, [[d.meta.siteName, home], [d.nav.exams, ctx.url(ctx.page)]])],
    },
    body,
  });
}
