import { data, fmt } from './util.js';

/**
 * Avis Google (section « Ils nous font confiance »).
 * Les données viennent de /api/reviews : copie en base des avis renvoyés par l'API Google Business Profile.
 * Rien n'est inventé ni modifié : la note moyenne et le nombre d'avis sont ceux fournis par Google.
 * Sans données (serveur absent, intégration non configurée, erreur) : lien vers la page Google officielle
 * s'il est configuré, sinon la section reste masquée.
 */
export function initReviews() {
  const root = document.querySelector('[data-reviews]');
  if (!root) return;
  const t = data.reviews ?? {};
  const $ = (s) => root.querySelector(s);
  const body = $('[data-reviews-body]');
  const fallback = root.dataset.fallback || null;

  // Visible tout de suite (squelette) ; le chargement démarre à l'approche de la section.
  root.hidden = false;
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        load();
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(root);
  } else load();

  async function load() {
    let payload = null;
    try {
      const res = await fetch('/api/reviews?limit=20', { headers: { Accept: 'application/json' } });
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) payload = await res.json();
    } catch {}
    if (!payload || payload.enabled === false) return unavailable(payload?.enabled === false);
    if (!payload.available) return unavailable(false);
    render(payload);
  }

  function setLink(sel, href) {
    const a = $(sel);
    if (!href) return;
    a.href = href;
    a.hidden = false;
  }

  /** Pas d'avis à montrer : lien officiel seul, ou section masquée. */
  function unavailable(disabled) {
    if (disabled || !fallback) {
      root.hidden = true;
      return;
    }
    body.setAttribute('aria-busy', 'false');
    body.replaceChildren(message(t.error));
    $('[data-reviews-foot]').hidden = false;
  }

  function message(text) {
    const p = document.createElement('p');
    p.className = 'reviews__empty';
    p.textContent = text;
    return p;
  }

  const lang = data.lang === 'ar' ? 'ar-MA' : data.lang === 'en' ? 'en-GB' : 'fr-FR';
  const fmtDate = (d) => new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' }).format(new Date(d));
  const fmtNum = (n) => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);

  function stars(rating, cls = '') {
    const s = document.createElement('span');
    s.className = `stars ${cls}`;
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', fmt(t.stars, { n: rating }));
    s.style.setProperty('--rating', String(rating));
    const fill = document.createElement('span');
    fill.className = 'stars__fill';
    s.append(fill);
    return s;
  }

  function initials(name) {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    return (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)[0] : '');
  }

  function card(r) {
    const art = document.createElement('article');
    art.className = 'review';
    const head = document.createElement('header');
    head.className = 'review__head';
    const avatar = document.createElement('span');
    avatar.className = 'review__avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = r.author ? initials(r.author).toUpperCase() : 'G';
    // Photo de l'auteur fournie par Google (attribution exigée par Google Maps Platform).
    if (r.authorPhoto) {
      const img = document.createElement('img');
      img.src = r.authorPhoto;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => img.remove());
      avatar.append(img);
    }
    const who = document.createElement('div');
    who.className = 'review__who';
    const name = document.createElement('p');
    name.className = 'review__name';
    name.dir = 'auto';
    if (r.authorUri) {
      const a = document.createElement('a');
      a.href = r.authorUri;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = r.author ?? t.anonymous;
      name.append(a);
    } else name.textContent = r.author ?? t.anonymous;
    const date = document.createElement('p');
    date.className = 'review__date';
    const time = document.createElement('time');
    time.dateTime = r.date;
    time.textContent = fmtDate(r.date);
    date.append(time);
    who.append(name, date);
    head.append(avatar, who);

    const text = document.createElement('p');
    text.className = 'review__text';
    text.dir = 'auto';
    text.textContent = r.comment;

    art.append(head, stars(r.rating, 'review__stars'), text);
    if (r.reviewUri) {
      const link = document.createElement('a');
      link.className = 'review__source';
      link.href = r.reviewUri;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t.viewOnMaps;
      art.append(link);
    }

    if (r.reply?.comment) {
      const reply = document.createElement('div');
      reply.className = 'review__reply';
      const label = document.createElement('p');
      label.className = 'review__reply-label';
      label.textContent = t.reply;
      const rt = document.createElement('p');
      rt.dir = 'auto';
      rt.textContent = r.reply.comment;
      reply.append(label, rt);
      art.append(reply);
    }
    return art;
  }

  function render(p) {
    // Note et total : valeurs fournies par Google, affichées telles quelles.
    if (p.averageRating) {
      $('[data-reviews-avg]').textContent = fmtNum(p.averageRating);
      const s = $('[data-reviews-stars]');
      s.style.setProperty('--rating', String(p.averageRating));
      s.parentElement.setAttribute('aria-label', fmt(t.ratingLabel, { r: fmtNum(p.averageRating) }));
      s.parentElement.setAttribute('role', 'group');
      $('[data-reviews-count]').textContent = p.totalReviewCount === 1 ? t.countOne : fmt(t.count, { n: p.totalReviewCount });
      $('[data-reviews-score]').hidden = false;
    }
    if (p.source === 'places') $('[data-reviews-source]').textContent = t.sourcePlaces;
    setLink('[data-reviews-all]', p.mapsUri || fallback);
    setLink('[data-reviews-write]', p.newReviewUri);
    $('[data-reviews-foot]').hidden = false;
    body.setAttribute('aria-busy', 'false');

    if (!p.reviews?.length) {
      body.replaceChildren(message(t.empty));
      return;
    }
    const track = document.createElement('div');
    track.className = 'reviews__track';
    track.tabIndex = 0;
    track.setAttribute('role', 'region');
    track.setAttribute('aria-label', t.title);
    for (const r of p.reviews) track.append(card(r));
    body.replaceChildren(track);
    clampLong(track);
    carousel(track);
  }

  /** Avis longs : 7 lignes, puis « Lire la suite ». */
  function clampLong(track) {
    for (const text of track.querySelectorAll('.review__text')) {
      text.classList.add('is-clamped');
      if (text.scrollHeight <= text.clientHeight + 2) {
        text.classList.remove('is-clamped');
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'review__more';
      btn.textContent = t.more;
      btn.setAttribute('aria-expanded', 'false');
      btn.addEventListener('click', () => {
        const open = text.classList.toggle('is-clamped') === false;
        btn.textContent = open ? t.less : t.more;
        btn.setAttribute('aria-expanded', String(open));
      });
      text.after(btn);
    }
  }

  /** Carrousel horizontal : défilement natif (tactile, molette, clavier) + boutons précédent / suivant. */
  function carousel(track) {
    const nav = $('[data-reviews-nav]');
    const prev = $('[data-reviews-prev]');
    const next = $('[data-reviews-next]');
    const rtl = document.documentElement.dir === 'rtl';
    const step = () => (track.firstElementChild?.getBoundingClientRect().width ?? 320) + 20;
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const pos = Math.abs(track.scrollLeft);
      nav.hidden = max <= 4;
      prev.disabled = pos <= 4;
      next.disabled = pos >= max - 4;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: (rtl ? 1 : -1) * step(), behavior: 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: (rtl ? -1 : 1) * step(), behavior: 'smooth' }));
    track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    window.addEventListener('resize', update);
    update();
  }
}

/**
 * Note moyenne Google affichée hors de la page « Avis » (bande verte, bandeau de l'accueil mobile).
 * Un seul appel à /api/reviews/summary ; sans réponse de Google, les badges restent masqués.
 */
export async function initRating() {
  const badges = [...document.querySelectorAll('[data-rating]')];
  if (!badges.length) return;
  let p = null;
  try {
    const res = await fetch('/api/reviews/summary', { headers: { Accept: 'application/json' } });
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) p = await res.json();
  } catch {}
  if (!p?.available || !p.averageRating) return;
  const t = data.reviews ?? {};
  const lang = data.lang === 'ar' ? 'ar-MA' : data.lang === 'en' ? 'en-GB' : 'fr-FR';
  const avg = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(p.averageRating);
  const count = p.totalReviewCount === 1 ? t.countOne : fmt(t.count, { n: p.totalReviewCount });
  for (const b of badges) {
    b.querySelector('[data-rating-avg]').textContent = avg;
    b.querySelector('[data-rating-stars]').style.setProperty('--rating', String(p.averageRating));
    if (p.totalReviewCount) b.querySelector('[data-rating-count]').textContent = count;
    b.setAttribute('aria-label', `${fmt(t.ratingLabel, { r: avg })} — ${count}. ${t.badgeLink}`);
    b.hidden = false;
    b.closest('.hb__stats')?.classList.add('has-rating');
  }
}

