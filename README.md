# Antonello Paolino - personal website and CV

Canonical source for <https://antonellopaolino.github.io>. A lightweight,
accessible static website with an editable HTML CV and a generated, text-based,
two-page A4 PDF. No framework, external fonts, analytics, or video embeds.
The layout is original, inspired by the spacious, project-led structure of
[Giulio Romualdi's website](https://giulioromualdi.github.io/).

## Build and preview

Requires Node.js 22.13 or newer (CI uses Node.js 24).

```powershell
npm ci
npx playwright install chromium
npm run build
npm test
npm run preview
```

Open <http://127.0.0.1:4173>. The CV is at `/cv/`; its downloadable PDF is
`/assets/Antonello_Paolino_CV.pdf`. The source PDF supplied for this work is
not modified or copied into the site.

`npm run build:html` regenerates just the HTML/assets. Run the full build after
content edits to keep the downloadable PDF in sync. `dist/` is generated and
ignored by Git; do not hand-edit it. The PDF build temporarily binds an available
localhost port; tests use 4175.

## Editing

- [data/profile.json](data/profile.json): shared biography, roles, education,
  publications, links, and skills for the website and CV.
- [scripts/build.mjs](scripts/build.mjs): HTML templates, metadata, sitemap.
- [assets/site.css](assets/site.css): responsive website layout.
- [assets/cv.css](assets/cv.css): screen and A4 print layout.
- [scripts/pdf.mjs](scripts/pdf.mjs): reproducible Chromium PDF generation.

Update `updated` in the content file when making substantive content changes.
The CV intentionally separates experience/education from publications/skills.
If content grows, review page breaks and update the two-page assertion rather
than shrinking text indefinitely. Tests check PDF page count, searchable text,
key facts, contact privacy, internal links, no-JavaScript navigation, reduced
motion, and responsive overflow.

The CV is editable HTML generated from the shared content. To edit its layout,
change the template or print stylesheet and rebuild; to edit its wording,
change the JSON. Browser printing also works without build tooling once the
site is built.

## Deployment (requires owner approval)

Local implementation does **not** publish anything. To publish after review:

1. Set this repository's **Settings > Pages > Build and deployment > Source**
   to **GitHub Actions** (it was previously set to deploy `main` at `/`).
2. Commit and push the approved source changes to `main`.
3. Confirm the **Build and deploy personal website** workflow passes and verify
   the homepage, `/cv/`, and PDF on the public domain.

The workflow builds and tests pull requests without deploying them. On `main`,
it deploys only the generated `dist/` artifact, never source files or dependencies.
The separate `bright-ember-code` repository is an unused Hugo starter; it is
not part of this site's build or deployment.

## Content provenance and maintenance

Content reviewed with Antonello on 23 December 2026:

- The original CV supplied education, earlier roles, tools, and language levels.
  The owner confirmed the February 2026 PhD award, January 2026 start at Generative
  Bionics, current contributions, location, public email, and portrait.
- [Thesis title page](https://github.com/antonellopaolino/paolino-phd-thesis/blob/main/frontmatter/titlepage.tex)
  confirms the degree and supervisors: Renato Tognaccini, Daniele Pucci, and
  Gianluca Iaccarino. The October 2025 thesis date is not the award date.
  IIT doctoral research dates are kept separately from the degree award.
- [Thesis abstract](https://github.com/antonellopaolino/paolino-phd-thesis/blob/main/frontmatter/abstract.tex)
  supports the doctoral research summary.
- Publication titles, full author lists, and conference years were checked
  against Crossref DOI metadata and [arXiv](https://arxiv.org/abs/2506.01125).
  The incorrect "2022" in the original IROS 2024 citation is corrected.
  iRonCub 3 remains explicitly labelled a preprint.
- [Google Scholar](https://scholar.google.com/citations?user=VakvDe4AAAAJ) and
  [ORCID](https://orcid.org/0000-0003-4077-6420) identify the public research profiles.
- Four Generative Bionics YouTube videos were supplied by the owner. Thumbnails
  are loaded from YouTube's image CDN; playback opens YouTube only on click.
  No player, autoplay, tracking script, or external font is loaded on the site.
  Team demonstrations are attributed to Generative Bionics, not presented as
  individual achievements.
- The owner supplied the portrait. The local derivative is metadata-stripped.
  The CFD illustration is from the owner's
  [thesis research figure](https://github.com/antonellopaolino/paolino-phd-thesis/blob/main/chapters/contributions/cfd-sim-and-wind-tunnel-exp/images/robot-press-iso-crop.png).
  It is attributed on the page; no third-party website design assets are copied.
- Both video attachment URLs in the thesis README returned HTTP 404 during
  preparation. They are deliberately not embedded; the thesis and source are
  linked instead. Replace them with working, approved media before adding video.

No home address, telephone number, citation counts, inferred awards, or
unconfirmed employment achievements are published. The English level is retained
from the original CV and can be updated by the owner. The CV omits general
office software, travel lists, and sports to prioritize research-engineering work.
