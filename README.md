# Antonello Paolino - personal website and CV

Canonical source for <https://antonellopaolino.github.io>. A lightweight,
accessible static website with an editable HTML CV and a generated, text-based,
two-page A4 PDF. No framework, external fonts, or site analytics. The featured
video uses an on-demand YouTube embed.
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

Open <http://127.0.0.1:4173>. The site includes:

- `/`: research and project highlights.
- `/curriculum/`: detailed experience, education, recognition, skills, and languages.
- `/publications/`: journal articles, conference papers, preprints, posters, abstracts, and thesis.
- `/cv/`: the print-friendly CV, with its PDF at `/assets/Antonello_Paolino_CV.pdf`.

The new page routes also resolve without the trailing slash; canonical URLs use
the directory form, as on GitHub Pages. The original PDF supplied for this work
is not modified or copied into the site.

`npm run build:html` regenerates just the HTML/assets. Run the full build after
content edits to keep the downloadable PDF in sync. `dist/` is generated and
ignored by Git; do not hand-edit it. The PDF build temporarily binds an available
localhost port; tests use 4175.

## Editing

- [data/profile.json](data/profile.json): shared biography, roles, education,
  recognition, publications, links, and skills for the website and CV.
- [scripts/build.mjs](scripts/build.mjs): shared header/footer, page templates,
  metadata, and sitemap.
- [assets/site.css](assets/site.css): responsive website layout.
- [assets/site.js](assets/site.js): mobile navigation, featured video playback,
  slideshow behavior, and CV printing.
- [assets/cv.css](assets/cv.css): screen and A4 print layout.
- [scripts/pdf.mjs](scripts/pdf.mjs): reproducible Chromium PDF generation.

Update `updated` in the content file when making substantive content changes.
The CV intentionally separates experience/education from publications/skills/recognition.
If content grows, review page breaks and update the two-page assertion rather
than shrinking text indefinitely. Tests check PDF page count, searchable text,
key facts, contact privacy, internal links, no-JavaScript navigation, reduced
motion, and responsive overflow.

The CV is editable HTML generated from the shared content. To edit its layout,
change the template or print stylesheet and rebuild; to edit its wording,
change the JSON. Browser printing also works without build tooling once the
site is built.

### Header navigation

The compact header contains only Home, Experience, and Publications, alongside
the AP monogram and profile icons. Experience opens `/curriculum/`; Publications
opens `/publications/`. Home returns to the homepage from other pages, or to its
top when already there. The current page is marked with `aria-current`.
Download and print-friendly CV links remain in the content and footer, not the
top menu. The GitHub, Google Scholar, and LinkedIn icons reuse the URLs in
`links` in [data/profile.json](data/profile.json). The LinkedIn URL was supplied
by the owner.

At widths of 1000 pixels or less, the menu collapses into a keyboard-accessible
toggle. It closes after selecting a link, clicking outside, or pressing Escape.
Without JavaScript, the menu remains visible and the mobile header is not sticky,
so it does not cover section destinations.

The three locally served SVG icons are unmodified
[Font Awesome Free 6.7.2](https://github.com/FortAwesome/Font-Awesome/tree/6.7.2)
icons by Fonticons, Inc., licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Attribution comments are retained; see [the included license](assets/icons/LICENSE.txt).
No icon font, external script, or additional package is required.

### Color palette

The blue theme uses `#0098E0` for the hero accent and decorative highlights.
`#006FA6` is the darker primary used for small links, white-text buttons, the
research section, and AP branding, preserving readable contrast. Cool blue-grey
surfaces replace the previous green tints. The favicon, browser theme color,
print-friendly CV, and generated PDF use matching blue accents; research images
and photographs retain their original colors.

### Curriculum and publications

The dedicated pages reuse the same profile data, header, and footer as the
homepage. Publication records require an explicit `selected` boolean: selected
entries appear on the homepage and in the concise CV, while the publications
page includes every record, grouped by type. The existing five-paper CV selection
is retained; the newer journal paper, poster, and abstract are on the full page.
Optional page/volume details and DOIs are omitted when unavailable rather than
invented. Posters and abstracts link to their Scholar records, not a purported
full paper. The list is maintained locally, not automatically synced from Scholar.

The curriculum contains the complete confirmed role descriptions, degrees,
thesis supervisors, recognitions, skills, and language proficiency.
It does not infer awards, service roles, or who presented a co-authored poster.
English proficiency is shared with the print-friendly CV and PDF.

`summary` and each role's `bullets` contain the full website detail.
Each role's own `summary` supplies the homepage timeline overview.
`cvSummary` and per-role `cvBullets` provide editorially condensed text for the
two-page CV without duplicating role titles, institutions, or dates. If a compact
variant is absent, the CV uses the corresponding full text. Update both text
variants when changing responsibilities, and check the generated PDF: expanded
text must not silently overflow the two-page layout.

Recognitions may be standalone competition awards or linked-paper distinctions.
`paper` and `paperUrl` must either both be provided or both be absent. A public
`source` URL and its `sourceLabel` are optional; private certificates do not
need to be uploaded. Both recognitions appear in the CV in place of the repeated
doctoral-research summary; the thesis and supervisors remain under Education.

### Current work videos

The first entry in `videos` is the featured video: a large inline player on the
left, with the remaining three videos as compact linked previews on the right.
Below 1000 pixels, the featured video sits above those previews. Player dimensions
remain at least 200 by 200 pixels, including on narrow screens.
The optional `startSeconds` value sets the initial offset and the external
YouTube link's timestamp. Video 01 starts at the walking section, 25 seconds in.
This is an initial cue, not a seek on every visibility change: pause/resume keeps
the viewer's current position.

The official [YouTube IFrame API](https://developers.google.com/youtube/iframe_api_reference)
loads only after at least half the featured player enters the viewport. Playback
starts muted and inline, pauses offscreen or in a hidden tab, and resumes on
return unless the viewer paused it or the video finished. The player keeps its
native sound, playback, fullscreen, and picture-in-picture controls. A viewer's
sound setting is not reset when the video resumes.

Reduced-motion preferences disable automatic playback, but the native Play
control still works. If the browser blocks autoplay, a visible message directs
the viewer to that control. Provider errors, script failures, and a 20-second
readiness timeout are reported visibly, with an optional YouTube link available.
Failed players are destroyed and their thumbnail is restored, so a blocked
iframe does not keep retrying in the background.
Without JavaScript, the thumbnail, title, and external viewing link remain.

The embed uses `youtube-nocookie.com`, an explicit current-page origin, and
`strict-origin-when-cross-origin` referrer policy. YouTube/Google code and media
are still requested: this is a privacy-enhanced embed, not a self-hosted or
tracking-free player. Automated tests stub the external API for deterministic
checks; verify actual provider playback in a live browser after embed changes.
If the editor's embedded browser cannot load the cross-origin player, open the
local preview in Chrome or Edge to check playback outside that preview environment.

### Research gallery

Edit `thesis.figures` in [data/profile.json](data/profile.json) to set the gallery
order, captions, accessible descriptions, source references, and image dimensions.
Captions show only descriptive text, without figure-number headings or separate
GIF links. Select an image to open its full-size still or animation; figure
numbers remain in accessible navigation labels and source metadata.
An optional `animation` points to a local GIF; `image` is its static first-frame
poster and `animationDuration` is the full GIF duration in seconds. The build
rejects animations without a positive duration. Put new media in
[assets/research](assets/research/).

The slideshow uses native horizontal scrolling and CSS scroll snapping, with
the scrollbar hidden. Click or drag across the dots to choose a figure, swipe
on mobile, or scroll vertically/horizontally over an image. Wheel gestures are
rate-limited; scrolling beyond the first/last image returns control to the page.
Arrow Left/Right and Home/End work when the image track has keyboard focus.
Without JavaScript, native swiping and full-size image/GIF links remain usable.

Still figures advance after 8 seconds (`stillInterval` in
[assets/site.js](assets/site.js)); animated figures get at least one full GIF
cycle after loading and settling into view. The sequence wraps back to the
first figure. Hovering, keyboard focus, dragging, or swiping suspends automatic
slide changes; resuming or manually navigating starts a fresh interval. Automatic
changes are not announced to screen readers.

Only the active GIF loads and loops automatically; there are no play/pause
buttons. Leaving its slide restores the poster. When less than half the image
track is visible or the browser tab is hidden, both slide rotation and GIF
playback stop. Reduced-motion preferences disable automatic rotation, GIF
playback, and smooth scrolling; dots, gestures, keyboard navigation, and linked
full-size images still work. A failed GIF shows a visible error and its poster; revisiting
the figure retries the animation.

## Deployment (requires owner approval)

Local implementation does **not** publish anything. To publish after review:

1. Set this repository's **Settings > Pages > Build and deployment > Source**
   to **GitHub Actions** (it was previously set to deploy `main` at `/`).
2. Commit and push the approved source changes to `main`.
3. Confirm the **Build and deploy personal website** workflow passes and verify
   the homepage, `/curriculum/`, `/publications/`, `/cv/`, and PDF on the public domain.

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
- The BSc and MSc thesis supervisors were supplied by the owner on 26 December
  2026 and appear in both the full curriculum and the concise CV.
- [Thesis abstract](https://github.com/antonellopaolino/paolino-phd-thesis/blob/main/frontmatter/abstract.tex)
  supports the doctoral research summary.
- Publication titles, full author lists, and conference years were checked
  against Crossref DOI metadata and [arXiv](https://arxiv.org/abs/2506.01125).
  The incorrect "2022" in the original IROS 2024 citation is corrected.
  iRonCub 3 remains explicitly labelled a preprint.
- On 25 December 2026, the full publications page was expanded using the owner's
  Scholar profile. The 2026 RA-L article *Robust by Co-Design: CAD-to-Control
  Evolutionary Optimization of Jet-Powered Humanoids* was verified against
  [publisher-deposited Crossref metadata](https://api.crossref.org/works/10.1109/LRA.2026.3692069):
  volume 11, issue 7, pages 7796-7803, with Antonello as a co-author.
- The owner confirmed that *AutoEncoders for the Aerodynamics of Flying Humanoid
  Robots* (TFSA 2025) is a poster and *Mapping CFD Simulations to ML Convolutions*
  (SIMAI 2025) is an abstract. Titles and author order come from Scholar.
  E. Saetta's published initial is retained as listed in the citation records.
  No claim is made that Antonello presented either contribution.
- The owner's ICRA 2024 UAV best-paper finalist recognition was independently
  verified against the [official IEEE awards archive](https://ewh.ieee.org/soc/ras/conf/fullysponsored/icra/icra%202024/awards-and-finalists/index.html).
  It is attributed to the co-authored winged-drone paper and identified as a
  finalist result, not an award win.
- On 26 December 2026, the owner supplied expanded role descriptions covering
  GENE.01 whole-body locomotion, simulation and deployment pipelines, Stanford
  surface-mapping and AESTAR work, and IIT aerodynamic and thrust-model research.
  Spelling, terminology, and tense were normalized without changing the technical
  scope. The owner approved preserving the full website text while using concise
  CV variants after the unabridged text overflowed to three physical PDF pages.
- An owner-provided certificate names Antonello Paolino as **Winner of the
  Exploration Robotic Competition at the 2023 ETH Robotics Summer School**.
  The award is listed separately from the ICRA finalist result. Only the year
  shown on the certificate is used; no exact date, location, or individual/team
  distinction is inferred. The certificate image and signatures are not copied
  into the site.
- [Google Scholar](https://scholar.google.com/citations?user=VakvDe4AAAAJ) and
  [ORCID](https://orcid.org/0000-0003-4077-6420) identify the public research profiles.
- Four Generative Bionics YouTube videos were supplied by the owner. Thumbnails
  are loaded from YouTube's image CDN. Video 01 (`PCnUUzM1OaU`) now plays inline
  with visibility-gated muted autoplay, as requested by the owner; the other
  three previews link to YouTube. No external font or site analytics is loaded.
  The videos retain their Generative Bionics credits.
- The owner supplied the portrait. The local derivative is metadata-stripped.
  The CFD illustration is from the owner's
  [thesis research figure](https://github.com/antonellopaolino/paolino-phd-thesis/blob/main/chapters/contributions/cfd-sim-and-wind-tunnel-exp/images/robot-press-iso-crop.png).
  It is attributed on the page; no third-party website design assets are copied.
- On 24 December 2026, the owner selected Figures 5.11(a), 5.12(a), 7.1, 8.3,
  and 8.17 for the research gallery. Captions and numbering were verified against
  thesis PDF pages 141, 142, 163, 185, and 205 respectively:
  - 5.11(a): the existing surface-pressure CFD illustration.
  - 5.12(a): `lbm-sim.mp4` from the thesis README, converted to a 600-pixel-wide,
    10 fps GIF (96-color palette), preserving its 21.1-second duration.
  - 7.1: `aero-flight-sim.mp4` from the README, converted to a 560-pixel-wide,
    8 fps GIF (64-color palette), then sped up 4x by retiming without re-encoding
    (`-itsscale 0.25 -c:v copy -loop 0 -final_delay 3` in FFmpeg). All 481 decoded
    frames are pixel-identical to the original GIF; its duration is now 15.03
    seconds instead of 60.13, within GIF's hundredth-of-a-second timing precision.
    The caption labels the speed-up and the slideshow interval matches it.
  - 8.3: the original `mk3-data-sample.png` from the thesis repository.
  - 8.17: a 3x raster crop of the GCN architecture diagram on PDF page 205
    (page coordinates x=52, y=450, width=352, height=99 points, measured from
    the top-left), matching the thesis's `gcn-arch.tikz`.
- Both README attachment links return 404 through an unauthenticated direct
  request. The source videos were retrieved using authorized GitHub access;
  the website serves local derivatives, not expiring signed URLs. Each GIF is
  under 10 MB and is only loaded when active and visible (or explicitly opened).
  Their static posters are first
  frames extracted from the converted GIFs. FFmpeg was used for this one-time
  conversion; it is not required to build or deploy the website.

No home address, telephone number, citation counts, inferred awards, or
unconfirmed employment achievements are published. English is listed as
professional working proficiency, as confirmed by the owner on 25 December 2026.
The CV omits general
office software, travel lists, and sports to prioritize research-engineering work.
