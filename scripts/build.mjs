import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = path.join(root, 'dist');
const p = JSON.parse(await readFile(path.join(root, 'data', 'profile.json'), 'utf8'));
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const link = (url, label, className = '') =>
  `<a href="${escape(url)}"${className ? ` class="${escape(className)}"` : ''}>${escape(label)}</a>`;
const authors = (publication) => publication.authors.map((name) =>
  name === p.name ? `<strong>${escape(name)}</strong>` : escape(name)).join(', ');
const tags = (items) => `<ul class="tags">${items.map((item) => `<li>${escape(item)}</li>`).join('')}</ul>`;
const pdfPath = '/assets/Antonello_Paolino_CV.pdf';
const sectionHeading = (number, label, title, aside = '') => `
  <div class="section-heading">
    <div><p class="eyebrow">${number} / ${label}</p><h2>${title}</h2></div>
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
  <meta name="theme-color" content="#174f46">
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

function publicationList(cv = false) {
  return `<ol class="${cv ? 'cv-publications' : 'publications'}">${p.publications.map((item) => `
    <li>
      ${cv ? '' : `<div class="publication-year">${item.year}<span>${escape(item.type)}</span></div>`}
      <div>
        <h3>${link(item.url, item.title)}</h3>
        <p class="authors">${authors(item)}</p>
        <p class="venue">${escape(item.venue)} &middot; ${item.year} &middot; ${escape(item.detail)}${cv && item.type === 'Preprint' ? ' &middot; Preprint' : ''}</p>
        ${cv ? `<p class="doi">${link(item.url, `DOI: ${item.doi}`)}</p>` : link(item.url, item.type === 'Preprint' ? 'Read preprint \u2197' : 'Read paper \u2197', 'text-link')}
      </div>
    </li>`).join('')}</ol>`;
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
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="container header-inner">
      <a class="wordmark" href="/" aria-label="Antonello Paolino, home"><span class="monogram" aria-hidden="true">ap.</span> Antonello Paolino</a>
      <nav aria-label="Main navigation">
        <a href="#work">Work</a><a href="#research">Research</a><a href="#experience">Experience</a><a href="#publications">Publications</a><a href="/cv/" class="nav-cv">CV <span aria-hidden="true">&nearr;</span></a>
      </nav>
    </div>
  </header>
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
        <figcaption><span>From aerial humanoids<br>to learning-based locomotion.</span><span class="portrait-mark" aria-hidden="true">AP / 01</span></figcaption>
      </figure>
    </section>
    <section class="focus-strip" aria-label="Research and engineering focus">
      <div class="container focus-grid">${p.focus.map((item) => `
        <article><span class="index">${item.number}</span><h2>${escape(item.title)}</h2><p>${escape(item.text)}</p>${tags(item.tags)}</article>`).join('')}
      </div>
    </section>
    <section id="work" class="section container" aria-labelledby="work-title">
      ${sectionHeading('01', 'Selected work', '<span id="work-title">Learning in simulation.<br>Moving in the real world.</span>')}
      <div class="work-intro"><p>Since January 2026, I have been part of the locomotion team at ${link(p.organizationUrl, p.organization)}, led by ${link('https://giulioromualdi.github.io/', 'Giulio Romualdi')}. I contribute to the motion-transfer algorithms, AMP walking policies, and simulation tools behind our robots.</p><p class="attribution">These are team demonstrations. My direct contribution was developing locomotion policies; the results reflect the work of the wider Generative Bionics team.</p></div>
      <div class="video-grid">${p.videos.map((video, index) => `
        <article class="video-card">
          <a class="video-poster" href="https://www.youtube.com/watch?v=${escape(video.id)}" aria-label="Watch ${escape(video.title)} on YouTube">
            <img src="https://i.ytimg.com/vi/${escape(video.id)}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" referrerpolicy="no-referrer">
            <span class="play-button" aria-hidden="true">&#9654;</span><span class="video-number" aria-hidden="true">0${index + 1}</span>
          </a>
          <div class="video-copy"><p class="eyebrow">${escape(video.label)}</p><h3>${link(`https://www.youtube.com/watch?v=${video.id}`, video.title)}</h3><p>${escape(video.description)}</p><span class="video-credit">Video: Generative Bionics &middot; Watch on YouTube &nearr;</span></div>
        </article>`).join('')}
      </div>
    </section>
    <section id="research" class="research-section" aria-labelledby="research-title">
      <div class="container research-grid">
        <div class="research-copy">
          <p class="eyebrow">02 / Doctoral research</p>
          <h2 id="research-title">Before the first step,<br>there was flight.</h2>
          <p>${escape(p.thesis.description)}</p>
          <p>At Stanford, with Prof. Gianluca Iaccarino, I investigated MLP, CNN, and graph neural network models for surface aerodynamic prediction on iRonCub3, including structured surface mappings for CNNs.</p>
          ${tags(p.thesis.topics)}
          <div class="actions">${link(p.thesis.pdf, 'Read the thesis \u2197', 'button button-light')}${link(p.thesis.url, 'Explore the source \u2197', 'light-link')}</div>
        </div>
        <figure class="research-figure">
          <img src="/assets/aerodynamics.png" alt="CFD surface-pressure visualization of the iRonCub humanoid robot" width="900" height="700" loading="lazy">
          <figcaption>iRonCub aerodynamic analysis &middot; Figure from my doctoral thesis.</figcaption>
        </figure>
      </div>
    </section>
    <section id="experience" class="section container" aria-labelledby="experience-title">
      ${sectionHeading('03', 'Experience & education', '<span id="experience-title">A path through robotics.</span>', link('/cv/', 'Full curriculum vitae \u2197', 'text-link'))}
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
        ${sectionHeading('04', 'Publications', '<span id="publications-title">Research, in writing.</span>', link(p.links[1].url, 'Google Scholar \u2197', 'text-link'))}
        <p class="section-intro">Selected journal and conference publications, plus the iRonCub 3 preprint.</p>
        ${publicationList()}
      </div>
    </section>
    <section class="section container skills-section" aria-labelledby="skills-title">
      <div><p class="eyebrow">05 / Toolkit</p><h2 id="skills-title">Across learning,<br>physics, and code.</h2></div>
      <dl class="skills">${p.skills.map((item) => `<div><dt>${escape(item.category)}</dt><dd>${escape(item.items)}</dd></div>`).join('')}</dl>
    </section>
  </main>
  <footer id="contact" class="site-footer">
    <div class="container">
      <div class="footer-main"><div><p class="eyebrow">Get in touch</p><h2>Let's talk robotics.</h2><p>Humanoid locomotion, simulation, and learning.</p>${link(`mailto:${p.email}`, p.email, 'contact-email')}</div><div class="footer-links">${p.links.map((item) => link(item.url, `${item.label} \u2197`)).join('')}${link('/cv/', 'Curriculum vitae \u2197')}</div></div>
      <div class="footer-bottom"><span>&copy; ${p.updated.slice(0, 4)} ${escape(p.name)}</span><span>${escape(p.location)}</span><a href="#main">Back to top &uarr;</a></div>
    </div>
  </footer>
  <script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>
</body>
</html>`;

const cv = `${head(`${p.name} | Curriculum Vitae`, '/cv/', 'cv.css')}
<body class="cv-body">
  <a class="skip-link" href="#cv">Skip to CV</a>
  <nav class="cv-toolbar" aria-label="CV actions">${link('/', '\u2190 Back to website')}<div>${link(pdfPath, 'Download PDF', 'cv-download')}<button type="button" id="print-cv" hidden>Print / save PDF</button></div></nav>
  <main id="cv" class="cv-document">
    <section class="cv-page" aria-label="Experience and education">
      <header class="cv-header"><p class="cv-kicker">Curriculum vitae</p><h1>${escape(p.name)}</h1><p class="cv-role">${escape(p.role)} &middot; Humanoid Locomotion &amp; Reinforcement Learning</p><p class="cv-contact">${escape(p.location)} &middot; ${link(`mailto:${p.email}`, p.email)}<br>${link(p.url, 'antonellopaolino.github.io')} &middot; ${link(p.links[0].url, 'github.com/antonellopaolino')}</p></header>
      <section class="cv-section"><h2>Profile</h2><p>${escape(p.summary)}</p></section>
      <section class="cv-section"><h2>Research &amp; engineering experience</h2>
        ${p.experience.map((item) => `<article class="cv-entry"><div class="cv-entry-heading"><h3>${escape(item.role)}</h3><span>${escape(item.dates)}</span></div><p class="cv-organization">${escape(item.organization)} &middot; ${escape(item.location)}</p><ul>${item.bullets.map((bullet) => `<li>${escape(bullet)}</li>`).join('')}</ul></article>`).join('')}
      </section>
      <section class="cv-section"><h2>Education</h2>
        ${p.education.map((item) => `<article class="cv-entry cv-education"><div class="cv-entry-heading"><h3>${escape(item.degree)}</h3><span>${escape(item.dates)}</span></div><p class="cv-organization">${escape(item.institution)} &middot; ${escape(item.detail)}</p><p><span class="cv-label">Thesis:</span> ${item.url ? link(item.url, item.thesis) : escape(item.thesis)}</p>${item.supervisors ? `<p><span class="cv-label">Supervisors:</span> ${escape(item.supervisors)}.</p>` : ''}</article>`).join('')}
      </section>
      <footer class="cv-page-footer"><span>Antonello Paolino &middot; Curriculum vitae</span><span>1 / 2</span></footer>
    </section>
    <section class="cv-page" aria-label="Publications and technical skills">
      <header class="cv-running-header"><span>Antonello Paolino</span><span>Research Engineer &middot; Robotics</span></header>
      <section class="cv-section"><h2>Selected publications</h2>${publicationList(true)}</section>
      <section class="cv-section"><h2>Technical skills</h2><dl class="cv-skills">${p.skills.map((item) => `<div><dt>${escape(item.category)}</dt><dd>${escape(item.items)}</dd></div>`).join('')}</dl></section>
      <section class="cv-section"><h2>Doctoral research</h2><p><strong>${escape(p.thesis.title)}</strong></p><p>${escape(p.thesis.description)}</p><p>${link(p.thesis.url, 'Thesis source and research materials')} &middot; ${link(p.thesis.pdf, 'Full thesis PDF')}</p></section>
      <section class="cv-section"><h2>Languages &amp; research profiles</h2><p>${escape(p.languages)}</p><p>${link(p.links[1].url, 'Google Scholar')} &middot; ${link(p.links[2].url, 'ORCID: 0000-0003-4077-6420')}</p></section>
      <footer class="cv-page-footer"><span>Updated ${escape(p.updated)}</span><span>2 / 2</span></footer>
    </section>
  </main>
</body>
</html>`;

await mkdir(path.join(output, 'cv'), { recursive: true });
await cp(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true });
await writeFile(path.join(output, 'index.html'), home);
await writeFile(path.join(output, 'cv', 'index.html'), cv);
await writeFile(path.join(output, '.nojekyll'), '');
await writeFile(path.join(output, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${p.url}/sitemap.xml\n`);
await writeFile(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${p.url}/</loc><lastmod>${p.updated}</lastmod></url>
  <url><loc>${p.url}/cv/</loc><lastmod>${p.updated}</lastmod></url>
</urlset>\n`);
await writeFile(path.join(output, '404.html'), `${head('Page not found | Antonello Paolino', '/404.html', 'site.css')}
<body><main class="container section"><p class="eyebrow">404 / Page not found</p><h1>This path ends here.</h1><p>The page may have moved, or the address may be incorrect.</p>${link('/', 'Return to the website', 'button')}</main></body></html>`);
console.log('Built website and editable CV in dist.');
