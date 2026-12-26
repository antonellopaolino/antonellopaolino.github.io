import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(root, 'dist');
const p = JSON.parse(await readFile(path.join(root, 'data', 'profile.json'), 'utf8'));
for (const video of p.videos) {
  if (video.startSeconds !== undefined && (!Number.isSafeInteger(video.startSeconds) || video.startSeconds < 0)) {
    throw new Error(`Video ${video.id} needs a non-negative integer startSeconds.`);
  }
}
for (const figure of p.thesis.figures) {
  if (figure.animation && (!Number.isFinite(figure.animationDuration) || figure.animationDuration <= 0)) {
    throw new Error(`Figure ${figure.number} needs a positive animationDuration in seconds.`);
  }
}
for (const publication of p.publications) {
  if (typeof publication.selected !== 'boolean') {
    throw new Error(`Publication "${publication.title}" needs an explicit selected flag.`);
  }
}
const selectedPublications = p.publications.filter((publication) => publication.selected);
const isNonEmptyText = (value) => typeof value === 'string' && value.trim().length > 0;
if (p.cvSummary !== undefined && !isNonEmptyText(p.cvSummary)) {
  throw new Error('cvSummary must be non-empty text when provided.');
}
for (const experience of p.experience) {
  if (experience.cvBullets !== undefined && (
    !Array.isArray(experience.cvBullets) || !experience.cvBullets.length || !experience.cvBullets.every(isNonEmptyText)
  )) {
    throw new Error(`CV bullets for "${experience.role}" must be a non-empty array of text.`);
  }
}
for (const recognition of p.recognition) {
  if ((recognition.paper !== undefined || recognition.paperUrl !== undefined)
    && (!isNonEmptyText(recognition.paper) || !isNonEmptyText(recognition.paperUrl))) {
    throw new Error(`Recognition "${recognition.title}" needs both paper and paperUrl, or neither.`);
  }
}
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const link = (url, label, className = '') =>
  `<a href="${escape(url)}"${className ? ` class="${escape(className)}"` : ''}>${escape(label)}</a>`;
const authors = (publication) => publication.authors.map((name) =>
  name === p.name ? `<strong>${escape(name)}</strong>` : escape(name)).join(', ');
const tags = (items) => `<ul class="tags">${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`;
const pdfPath = '/assets/Antonello_Paolino_CV.pdf';
const profileIcons = {
  GitHub: 'github.svg',
  'Google Scholar': 'scholar.svg',
  LinkedIn: 'linkedin.svg',
};
const sectionHeading = (label, title, aside = '') => `
  <div class="section-heading">
    <div><p class="eyebrow">${escape(label)}</p><h2>${title}</h2></div>
    ${aside}
  </div>`;

function head(title, pathname, stylesheet, description = p.description) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <meta name="theme-color" content="#006fa6">
  <link rel="canonical" href="${p.url}${pathname}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${p.url}${pathname}">
  <meta property="og:image" content="${p.url}/assets/portrait.jpg">
  <meta property="og:image:alt" content="Portrait of Antonello Paolino">
  <meta name="twitter:card" content="summary">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/${stylesheet}">
  <script src="/assets/site.js" defer></script>
</head>`;
}

function publicationList(cv = false, publications = selectedPublications) {
  return `<ol class="${cv ? 'cv-publications' : 'publications'}">${publications.map((item) => {
    const record = item.type === 'Poster' || item.type === 'Conference abstract';
    const label = record ? 'View record \u2197' : item.type === 'Preprint' ? 'Read preprint \u2197' : 'Read paper \u2197';
    return `
    <li>
      ${cv ? '' : `<div class="publication-year">${item.year}<span>${escape(item.type)}</span></div>`}
      <div>
        <h3>${link(item.url, item.title)}</h3>
        <p class="authors">${authors(item)}</p>
        <p class="venue">${escape(item.venue)} &middot; ${item.year}${item.detail ? ` &middot; ${escape(item.detail)}` : ''}${cv && item.type === 'Preprint' ? ' &middot; Preprint' : ''}</p>
        ${cv ? `<p class="doi">${link(item.url, item.doi ? `DOI: ${item.doi}` : 'Publication record')}</p>` : link(item.url, label, 'text-link')}
      </div>
    </li>`;
  }).join('')}</ol>`;
}

function videoCard(video, index) {
  const featured = index === 0;
  const number = String(index + 1).padStart(2, '0');
  const startSeconds = video.startSeconds ?? 0;
  const url = `https://www.youtube.com/watch?v=${video.id}${startSeconds ? `&t=${startSeconds}s` : ''}`;
  const thumbnail = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
  return `
    <article class="video-card ${featured ? 'video-featured' : 'video-compact'}">
      ${featured ? `
        <div class="featured-video" data-video-id="${escape(video.id)}" data-video-title="${escape(video.title)}" data-start-seconds="${startSeconds}">
          <img src="${escape(thumbnail)}" alt="" width="480" height="360" loading="lazy" referrerpolicy="no-referrer">
        </div>` : `
        <a class="video-poster" href="${escape(url)}" aria-label="Watch ${escape(video.title)} on YouTube">
          <img src="${escape(thumbnail)}" alt="" width="480" height="360" loading="lazy" referrerpolicy="no-referrer">
          <span class="play-button" aria-hidden="true">&#9654;</span><span class="video-number" aria-hidden="true">${number}</span>
        </a>`}
      <div class="video-copy">
        <p class="eyebrow">${featured ? `<span class="featured-number" aria-hidden="true">${number}</span>` : ''}${escape(video.label)}</p>
        <h3>${featured ? escape(video.title) : link(url, video.title)}</h3>
        ${featured ? `<p>${escape(video.description)}</p>` : ''}
        <span class="video-credit">Video: Generative Bionics &middot; ${link(url, 'Watch on YouTube\u00a0\u2197')}</span>
        ${featured ? `<p class="featured-status" role="status" hidden></p><p class="featured-error" role="alert" hidden></p><noscript><p class="video-credit">JavaScript is required for the inline player. Use the YouTube link above to watch the video.</p></noscript>` : ''}
      </div>
    </article>`;
}

function siteHeader(currentPage) {
  const homeUrl = currentPage === '/' ? '#top' : '/';
  const navigation = [
    { page: '/', url: homeUrl, label: 'Home' },
    { page: '/curriculum/', url: '/curriculum/', label: 'Experience' },
    { page: '/publications/', url: '/publications/', label: 'Publications' },
  ];
  return `
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="container header-inner">
      <a class="wordmark" href="${homeUrl}" aria-label="${escape(p.name)}, home"><span class="monogram" aria-hidden="true">AP</span><span class="wordmark-name">${escape(p.name)}</span></a>
      <button class="menu-toggle" type="button" aria-label="Open navigation" aria-expanded="false" aria-controls="header-menu" hidden><span class="menu-toggle-icon" aria-hidden="true"></span></button>
      <div class="header-menu" id="header-menu">
        <nav aria-label="Main navigation">
          ${navigation.map((item) => `<a href="${item.url}"${item.page === currentPage ? ' aria-current="page"' : ''}>${item.label}</a>`).join('')}
        </nav>
        <div class="header-socials" role="group" aria-label="Profile links">
          ${p.links.filter((item) => Object.hasOwn(profileIcons, item.label)).map((item) => `<a href="${escape(item.url)}" aria-label="${escape(item.label)}" title="${escape(item.label)}"><img src="/assets/icons/${profileIcons[item.label]}" alt="" width="20" height="20"></a>`).join('')}
        </div>
      </div>
    </div>
  </header>`;
}

function siteFooter() {
  return `
  <footer id="contact" class="site-footer">
    <div class="container">
      <div class="footer-main"><div><p class="eyebrow">Get in touch</p><h2>Let's talk robotics.</h2><p>Humanoid locomotion, simulation, and learning.</p>${link(`mailto:${p.email}`, p.email, 'contact-email')}</div><div class="footer-links">${p.links.map((item) => link(item.url, `${item.label} \u2197`)).join('')}${link('/cv/', 'Curriculum vitae \u2197')}</div></div>
      <div class="footer-bottom"><span>&copy; ${p.updated.slice(0, 4)} ${escape(p.name)}</span><span>${escape(p.location)}</span><a href="#main">Back to top &uarr;</a></div>
    </div>
  </footer>`;
}

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: p.name,
  url: p.url,
  image: `${p.url}/assets/portrait.jpg`,
  jobTitle: p.role,
  worksFor: { '@type': 'Organization', name: p.organization, url: p.organizationUrl },
  alumniOf: { '@type': 'CollegeOrUniversity', name: p.education[0].institution },
  sameAs: p.links.map((item) => item.url),
};

const home = `${head(`${p.name} | Humanoid Locomotion & Robotics`, '/', 'site.css')}
<body id="top">
  ${siteHeader('/')}
  <main id="main">
    <section class="hero container" aria-labelledby="hero-title">
      <div class="hero-copy">
        <p class="eyebrow"><span class="status-dot" aria-hidden="true"></span> Research engineer &middot; Robotics</p>
        <h1 id="hero-title">Learning to move.<br><span>Grounded in physics.</span></h1>
        <p class="hero-description">${escape(p.intro)}</p>
        <p class="affiliation">${escape(p.role)} at ${link(p.organizationUrl, p.organization)}<br>Locomotion Team &middot; ${escape(p.location)}</p>
        <div class="actions">${link('#work', 'Explore my work \u2193', 'button')}${link(pdfPath, 'Download CV \u2197', 'button button-secondary')}</div>
        <div class="social-links" aria-label="Academic and developer profiles">${p.links.map((item) => link(item.url, `${item.label} \u2197`)).join('')}</div>
      </div>
      <figure class="portrait">
        <div class="portrait-frame"><img src="/assets/portrait.jpg" alt="Antonello Paolino" width="376" height="445" fetchpriority="high"></div>
        <figcaption>From aerial humanoids<br>to learning-based locomotion.</figcaption>
      </figure>
    </section>
    <section id="work" class="section container" aria-labelledby="work-title">
      ${sectionHeading('CURRENT WORK / HUMANOID LOCOMOTION', '<span id="work-title">Learning in simulation.<br>Moving in the real world.</span>')}
      <div class="work-intro"><p>I contribute to the motion-transfer algorithms, AMP walking policies, and simulation tools behind our robots. The results we achieved have been disclosed with public demos on the humanoid robot GENE.01</p></div>
      <div class="video-grid">
        ${videoCard(p.videos[0], 0)}
        <div class="video-side-list">${p.videos.slice(1).map((video, index) => videoCard(video, index + 1)).join('')}</div>
      </div>
    </section>
    <section id="research" class="research-section" aria-labelledby="research-title">
      <div class="container research-grid">
        <div class="research-copy">
          <p class="eyebrow">DOCTORAL RESEARCH / AERIAL HUMANOID ROBOTICS</p>
          <h2 id="research-title">Before the first step,<br>there was flight.</h2>
          <p>${escape(p.thesis.description)}</p>
          <p>At Stanford, with Prof. Gianluca Iaccarino, I investigated MLP, CNN, and graph neural network models for surface aerodynamic prediction on iRonCub3, including structured surface mappings for CNNs.</p>
          ${tags(p.thesis.topics)}
          <div class="actions">${link(p.thesis.pdf, 'Read the thesis \u2197', 'button button-light')}${link(p.thesis.url, 'Explore the source \u2197', 'light-link')}</div>
        </div>
        <div class="research-gallery" role="region" aria-label="Thesis figure gallery">
          <div class="research-track" id="research-figures" tabindex="0" role="group" aria-label="Thesis figures" aria-describedby="research-gallery-help">
            ${p.thesis.figures.map((figure) => `
              <figure class="research-figure">
                <a class="research-image-link" href="${escape(figure.animation || figure.image)}" aria-label="Open Figure ${escape(figure.number)} at full size">
                  <img src="${escape(figure.image)}" alt="${escape(figure.alt)}" width="${figure.width}" height="${figure.height}" loading="lazy"${figure.animation ? ` data-animation="${escape(figure.animation)}" data-duration="${figure.animationDuration * 1000}"` : ''}>
                </a>
                <figcaption>
                  <p>${escape(figure.caption)}</p>
                  ${figure.animation ? '<p class="animation-error" role="alert" hidden>Animation could not be loaded. Revisit this figure to retry or select the image to open it directly.</p>' : ''}
                </figcaption>
              </figure>`).join('')}
          </div>
          <div class="gallery-dots" role="group" aria-label="Choose a research figure" hidden>
            ${p.thesis.figures.map((figure, index) => `<button type="button" class="gallery-dot" aria-label="Show Figure ${escape(figure.number)}" aria-controls="research-figures" aria-current="${index === 0 ? 'true' : 'false'}"><span aria-hidden="true"></span></button>`).join('')}
          </div>
          <p class="gallery-status visually-hidden" aria-live="off" aria-atomic="true" hidden>1 of ${p.thesis.figures.length}</p>
          <p class="gallery-help" id="research-gallery-help">Swipe or use the arrow keys to browse. Select an image to open the full-size figure or animation.</p>
        </div>
      </div>
    </section>
    <section id="experience" class="section container" aria-labelledby="experience-title">
      ${sectionHeading('EXPERIENCE & EDUCATION', '<span id="experience-title">A journey through aerospace and robotics.</span>', link('/curriculum/', 'Full experience \u2197', 'text-link'))}
      <div class="experience-layout">
        <div class="timeline">${p.experience.map((item) => `
          <article class="timeline-entry">
            <p class="timeline-date">${escape(item.dates)}</p>
            <div><h3>${escape(item.role)}</h3><p class="organization">${link(item.url, item.organization)}</p><p>${escape(item.summary)}</p></div>
          </article>`).join('')}
        </div>
        <aside class="education-panel" aria-label="Education">
          <p class="eyebrow">Education</p>
          ${p.education.map((item) => `<article><p class="education-date">${escape(item.dates)}</p><h3>${escape(item.degree)}</h3><p>${escape(item.institution)}</p><p class="education-detail">${escape(item.detail)}</p></article>`).join('')}
        </aside>
      </div>
    </section>
    <section id="publications" class="publications-section" aria-labelledby="publications-title">
      <div class="container section">
        ${sectionHeading('PUBLICATIONS', '<span id="publications-title">Research, in writing.</span>', link('/publications/', 'All publications \u2197', 'text-link'))}
        <p class="section-intro">Selected journal and conference publications, plus the iRonCub 3 preprint.</p>
        ${publicationList()}
      </div>
    </section>
    <section class="section container skills-section" aria-labelledby="skills-title">
      <div><p class="eyebrow">MY TOOLKIT</p><h2 id="skills-title">Across learning,<br>physics, and code.</h2></div>
      <dl class="skills">${p.skills.map((item) => `<div><dt>${escape(item.category)}</dt><dd>${escape(item.items)}</dd></div>`).join('')}</dl>
    </section>
  </main>
  ${siteFooter()}
  <script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>
</body>
</html>`;

const curriculum = `${head(`${p.name} | Experience & Education`, '/curriculum/', 'site.css', `Research and engineering experience, education, recognition, and technical skills of ${p.name}.`)}
<body id="top">
  ${siteHeader('/curriculum/')}
  <main id="main">
    <section class="page-hero container" aria-labelledby="curriculum-title">
      <p class="eyebrow">Curriculum</p>
      <h1 id="curriculum-title">Experience &amp; education.</h1>
      <p class="page-lead">${escape(p.name)}, PhD &middot; ${escape(p.role)} at ${link(p.organizationUrl, p.organization)}.</p>
      <p class="page-meta">${escape(p.team)} &middot; ${escape(p.location)}</p>
      <div class="actions">${link(pdfPath, 'Download CV \u2197', 'button')}${link('/cv/', 'Print-friendly CV \u2197', 'button button-secondary')}</div>
      <div class="page-index" role="group" aria-label="Curriculum sections">${link('#career', 'Experience')}${link('#education', 'Education')}${link('#recognition', 'Recognition')}${link('#skills', 'Skills & languages')}</div>
    </section>
    <div class="container page-content">
      <section class="detail-section" aria-labelledby="profile-title">
        <h2 id="profile-title">Professional summary</h2>
        <p class="profile-summary">${escape(p.summary)}</p>
      </section>
      <section id="career" class="detail-section" aria-labelledby="career-title">
        <h2 id="career-title">Research &amp; engineering</h2>
        <div class="career-timeline">${p.experience.map((item) => `
          <article class="timeline-entry">
            <p class="timeline-date">${escape(item.dates)}</p>
            <div><h3>${escape(item.role)}</h3><p class="organization">${link(item.url, item.organization)}</p><p class="career-location">${escape(item.location)}</p><ul class="career-bullets">${item.bullets.map((bullet) => `<li>${escape(bullet)}</li>`).join('')}</ul></div>
          </article>`).join('')}
        </div>
      </section>
      <section id="education" class="detail-section" aria-labelledby="education-title">
        <h2 id="education-title">Education</h2>
        <div class="education-records">${p.education.map((item) => `
          <article class="education-record">
            <div class="record-heading"><h3>${escape(item.degree)}</h3><p class="timeline-date">${escape(item.dates)}</p></div>
            <p class="record-institution">${escape(item.institution)}</p><p>${escape(item.detail)}</p>
            <p><strong>Thesis:</strong> ${item.url ? link(item.url, item.thesis) : escape(item.thesis)}</p>
            ${item.supervisors ? `<p><strong>Supervisors:</strong> ${escape(item.supervisors)}.</p>` : ''}
          </article>`).join('')}
        </div>
      </section>
      <section id="recognition" class="detail-section" aria-labelledby="recognition-title">
        <h2 id="recognition-title">Recognition</h2>
        ${p.recognition.map((item) => `
          <article class="recognition-card">
            <p class="eyebrow">${escape(item.date)} &middot; ${escape(item.event)}</p><h3>${escape(item.title)}</h3>
            ${item.paper ? `<p>Recognition for the co-authored paper ${link(item.paperUrl, item.paper)}.</p>` : ''}
            ${item.source ? link(item.source, `${item.sourceLabel ?? 'Award details'} \u2197`, 'text-link') : ''}
          </article>`).join('')}
      </section>
      <section id="skills" class="detail-section" aria-labelledby="toolkit-title">
        <h2 id="toolkit-title">Technical skills &amp; languages</h2>
        <div class="curriculum-skills">
          <dl class="skills">${p.skills.map((item) => `<div><dt>${escape(item.category)}</dt><dd>${escape(item.items)}</dd></div>`).join('')}</dl>
          <aside class="language-panel" aria-label="Languages"><h3>Languages</h3><p>${escape(p.languages)}</p></aside>
        </div>
        <div class="actions">${link('/publications/', 'Explore my publications \u2197', 'text-link')}</div>
      </section>
    </div>
  </main>
  ${siteFooter()}
</body>
</html>`;

const publicationGroups = [
  { id: 'journal-articles', title: 'Journal articles', types: ['Journal article'] },
  { id: 'conference-papers', title: 'Conference papers', types: ['Conference paper'] },
  { id: 'preprints', title: 'Preprints', types: ['Preprint'] },
  { id: 'posters-abstracts', title: 'Posters & conference abstracts', types: ['Poster', 'Conference abstract'] },
];

const publicationsPage = `${head(`${p.name} | Publications`, '/publications/', 'site.css', `Journal articles, conference papers, preprints, posters, and abstracts co-authored by ${p.name}.`)}
<body id="top">
  ${siteHeader('/publications/')}
  <main id="main">
    <section class="page-hero container" aria-labelledby="publications-page-title">
      <p class="eyebrow">Research output</p>
      <h1 id="publications-page-title">Publications.</h1>
      <p class="page-lead">Research in aerial humanoid robotics, aerodynamic modelling, learning, and co-design.</p>
      <p class="page-meta">Journal and conference papers are listed separately from preprints, posters, and abstracts.</p>
      <div class="actions">${link(p.links[1].url, 'Google Scholar \u2197', 'button')}${link(p.links[2].url, 'ORCID \u2197', 'button button-secondary')}</div>
      <div class="page-index" role="group" aria-label="Publication sections">${publicationGroups.map((group) => link(`#${group.id}`, group.title)).join('')}${link('#doctoral-thesis', 'Doctoral thesis')}</div>
    </section>
    <div class="container page-content">
      ${publicationGroups.map((group) => `
        <section id="${group.id}" class="detail-section publication-group" aria-labelledby="${group.id}-title">
          <h2 id="${group.id}-title">${escape(group.title)}</h2>
          ${publicationList(false, p.publications.filter((item) => group.types.includes(item.type)).sort((a, b) => b.year - a.year))}
        </section>`).join('')}
      <section id="doctoral-thesis" class="detail-section" aria-labelledby="doctoral-thesis-title">
        <h2 id="doctoral-thesis-title">Doctoral thesis</h2>
        <article class="thesis-card">
          <h3>${escape(p.thesis.title)}</h3>
          <p class="record-institution">${escape(p.education[0].degree)} &middot; ${escape(p.education[0].institution)}</p>
          <p>${escape(p.education[0].detail)}</p><p>${escape(p.thesis.description)}</p>
          ${tags(p.thesis.topics)}
          <div class="actions">${link(p.thesis.pdf, 'Read the thesis \u2197', 'button')}${link(p.thesis.url, 'Thesis source \u2197', 'text-link')}</div>
        </article>
      </section>
    </div>
  </main>
  ${siteFooter()}
</body>
</html>`;

const cv = `${head(`${p.name} | Curriculum Vitae`, '/cv/', 'cv.css')}
<body class="cv-body">
  <a class="skip-link" href="#cv">Skip to CV</a>
  <nav class="cv-toolbar" aria-label="CV actions">${link('/', '\u2190 Back to website')}<div>${link(pdfPath, 'Download PDF', 'cv-download')}<button type="button" id="print-cv" hidden>Print / save PDF</button></div></nav>
  <main id="cv" class="cv-document">
    <section class="cv-page" aria-label="Experience and education">
      <header class="cv-header"><p class="cv-kicker">Curriculum vitae</p><h1>${escape(p.name)}</h1><p class="cv-role">${escape(p.role)} &middot; Humanoid Locomotion &amp; Reinforcement Learning</p><p class="cv-contact">${escape(p.location)} &middot; ${link(`mailto:${p.email}`, p.email)}<br>${link(p.url, 'antonellopaolino.github.io')} &middot; ${link(p.links[0].url, 'github.com/antonellopaolino')}</p></header>
      <section class="cv-section"><h2>Profile</h2><p>${escape(p.cvSummary ?? p.summary)}</p></section>
      <section class="cv-section"><h2>Research &amp; engineering experience</h2>
        ${p.experience.map((item) => `<article class="cv-entry"><div class="cv-entry-heading"><h3>${escape(item.role)}</h3><span>${escape(item.dates)}</span></div><p class="cv-organization">${escape(item.organization)} &middot; ${escape(item.location)}</p><ul>${(item.cvBullets ?? item.bullets).map((bullet) => `<li>${escape(bullet)}</li>`).join('')}</ul></article>`).join('')}
      </section>
      <section class="cv-section"><h2>Education</h2>
        ${p.education.map((item) => `<article class="cv-entry cv-education"><div class="cv-entry-heading"><h3>${escape(item.degree)}</h3><span>${escape(item.dates)}</span></div><p class="cv-organization">${escape(item.institution)} &middot; ${escape(item.detail)}</p><p><span class="cv-label">Thesis:</span> ${item.url ? link(item.url, item.thesis) : escape(item.thesis)}</p>${item.supervisors ? `<p><span class="cv-label">Supervisors:</span> ${escape(item.supervisors)}.</p>` : ''}</article>`).join('')}
      </section>
      <footer class="cv-page-footer"><span>Antonello Paolino &middot; Curriculum vitae</span><span>1 / 2</span></footer>
    </section>
    <section class="cv-page" aria-label="Publications, skills, and recognition">
      <header class="cv-running-header"><span>Antonello Paolino</span><span>Research Engineer &middot; Robotics</span></header>
      <section class="cv-section"><h2>Selected publications</h2>${publicationList(true)}</section>
      <section class="cv-section"><h2>Technical skills</h2><dl class="cv-skills">${p.skills.map((item) => `<div><dt>${escape(item.category)}</dt><dd>${escape(item.items)}</dd></div>`).join('')}</dl></section>
      <section class="cv-section"><h2>Recognition</h2>
        ${p.recognition.map((item) => `
          <article class="cv-entry cv-recognition">
            <div class="cv-entry-heading"><h3>${escape(item.title)}</h3><span>${escape(item.date)}</span></div>
            <p class="cv-organization">${escape(item.event)}</p>
            ${item.paper ? `<p class="cv-recognition-paper">Co-author of ${link(item.paperUrl, item.paper)}.</p>` : ''}
          </article>`).join('')}
      </section>
      <section class="cv-section"><h2>Languages &amp; research profiles</h2><p>${escape(p.languages)}</p><p>${link(p.links[1].url, 'Google Scholar')} &middot; ${link(p.links[2].url, 'ORCID: 0000-0003-4077-6420')}</p></section>
      <footer class="cv-page-footer"><span>Updated ${escape(p.updated)}</span><span>2 / 2</span></footer>
    </section>
  </main>
</body>
</html>`;

const pages = [
  { directory: '', url: '/', html: home },
  { directory: 'curriculum', url: '/curriculum/', html: curriculum },
  { directory: 'publications', url: '/publications/', html: publicationsPage },
  { directory: 'cv', url: '/cv/', html: cv },
];
for (const page of pages) {
  await mkdir(path.join(output, page.directory), { recursive: true });
  await writeFile(path.join(output, page.directory, 'index.html'), page.html);
}
await cp(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true });
await writeFile(path.join(output, '.nojekyll'), '');
await writeFile(path.join(output, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${p.url}/sitemap.xml\n`);
await writeFile(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((page) => `  <url><loc>${p.url}${page.url}</loc><lastmod>${p.updated}</lastmod></url>`).join('\n')}
</urlset>\n`);
await writeFile(path.join(output, '404.html'), `${head('Page not found | Antonello Paolino', '/404.html', 'site.css')}
<body><main class="container section"><p class="eyebrow">404 / Page not found</p><h1>This path ends here.</h1><p>The page may have moved, or the address may be incorrect.</p>${link('/', 'Return to the website', 'button')}</main></body></html>`);
console.log('Built website and editable CV in dist.');
