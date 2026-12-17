# ahmednabiltoba.github.io

Personal portfolio of Ahmed Nabil Toba: a static site in English and Arabic (RTL), dark by default, with a light-mode toggle. It is plain HTML, CSS and JavaScript, hosted on GitHub Pages, with no backend and no runtime dependencies.

## How it works

You edit content in JSON files. A small build script (`build.mjs`, Node.js only, no npm packages) turns those files into finished HTML pages in `docs/`. GitHub Pages serves the `docs/` folder.

```
.
├── build.mjs              build script: content/ + src/ → docs/
├── content/
│   ├── shared.json        facts used by both languages: links, test numbers, image paths
│   ├── en.json            all English text
│   └── ar.json            all Arabic text (same structure as en.json)
├── src/assets/
│   ├── css/main.css       one stylesheet: themes, RTL, responsive layout
│   ├── js/main.js         theme toggle, mobile menu, project filter, lightbox, back-to-top
│   ├── fonts/             self-hosted Inter, JetBrains Mono, IBM Plex Sans Arabic (SIL OFL)
│   ├── img/               screenshots, certificates, favicon, social card
│   └── cv/                put Ahmed-Nabil-Toba-CV.pdf here
└── docs/                  generated site (commit it; this is what GitHub Pages serves)
```

Pages generated: `/`, `/projects/nileforge/`, `/projects/autopentest/`, `/projects/soc-lab/`, the same four under `/ar/`, plus `404.html`, `sitemap.xml`, `robots.txt` and `.nojekyll`.

## Automatic build on GitHub

`.github/workflows/build.yml` runs `node build.mjs` on every push to `main` that touches `content/`, `src/` or `build.mjs`, commits the regenerated `docs/`, and asks GitHub Pages to publish. It checks the JSON files first, so a broken edit stops the build and the live site keeps the previous version. You can edit `content/*.json` directly in the GitHub web editor. A step-by-step guide in Arabic is in `EDITING-AR.md`.

If the Actions tab shows a prompt to enable workflows, enable it once.

## Build and preview

Requires Node.js 18 or newer.

```bash
node build.mjs                          # writes docs/
python3 -m http.server 8000 -d docs     # then open http://localhost:8000
```

The build prints a warning while the CV or photo is missing. Until the CV is added, the CV buttons link to the contact section (email addresses with copy buttons) instead of a file that doesn't exist.

## Before launch

1. **CV:** apply the approved edits to your CV, export it as PDF, and save it as `src/assets/cv/Ahmed-Nabil-Toba-CV.pdf`. Rebuild.
2. **Photo:** add a square, professional photo as `src/assets/img/photo.webp` (or `.jpg`/`.png`, about 800×800). Rebuild. Until then a monogram is shown.
3. **NileForge repo:** fix the README image paths (the files are named `screenshots01-….png.png` at the repo root), and either upload the `.pkt`, `configs/` and `LICENSE` or remove them from the README. If you rename the repo to remove the trailing period, update `repo` in `content/shared.json`.
4. **AutoPenTest repo:** push the source code. The case study already shows screenshots taken from the TM471 report.

## Publish on GitHub Pages

1. On GitHub, create a **public** repository named exactly `ahmednabiltoba.github.io`.
2. From this folder:
   ```bash
   git init
   git add .
   git commit -m "Portfolio site"
   git branch -M main
   git remote add origin https://github.com/ahmednabiltoba/ahmednabiltoba.github.io.git
   git push -u origin main
   ```
3. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder: `/docs` → Save.**
4. After a minute or two the site is live at `https://ahmednabiltoba.github.io/`.
5. Optional: submit `https://ahmednabiltoba.github.io/sitemap.xml` in Google Search Console.

**Without the command line (GitHub Desktop):** install GitHub Desktop and sign in. Choose File → Add local repository, select this folder, and accept the offer to create a repository. Commit, then Publish repository with the name `ahmednabiltoba.github.io` and "Keep this code private" **unticked**. Then do step 3 above.

**Check after publishing:** open the site on your phone and a computer, switch to Arabic and back, toggle light mode, and click LinkedIn, GitHub and each "Verify" link once.

Every later change follows the same steps: edit, `node build.mjs`, commit, push.

**Using a different repository name** (for example `portfolio`): set `"basePath": "/portfolio/"` and `"url"` in `content/shared.json`, rebuild, and push. Page links are relative, so they keep working; the base path is used for the 404 page, canonical URLs and the sitemap.

**Custom domain** (optional): buy a domain, add it under Settings → Pages → Custom domain, create the DNS records GitHub lists there, tick "Enforce HTTPS", then set `"url"` in `content/shared.json` to the new domain and rebuild.

## Updating content

All wording lives in `content/en.json` and `content/ar.json`. Keep the two files in the same structure: same keys, same number of list items, same order. Inline formatting in any text field:

- `**bold**`
- `` `code` ``
- `[text](@nileforge)`: a link to another page (`@home`, `@nileforge`, `@autopentest`, `@soc`; add `#s4` for a section)
- `[text](https://…)`: an external link, which opens in a new tab

**Add a certificate:** save the image as WebP in `src/assets/img/certs/` as `name.webp` (about 1400 px wide) plus `name-sm.webp` (640 px wide). Add an entry under `certs` in `shared.json`, then an item under `home.credentials.groups` in both language files with `"cert": "name"`.

**Add a project:**
1. Add an entry to `projects` in `shared.json` (slug, category `network` / `pentest` / `soc`, tone `blue` / `red`, status, repo, image).
2. Add a page path for the slug in `PAGES` at the top of `build.mjs`.
3. Add `meta.<slug>`, `home.projects.cards.<slug>` and `cases.<slug>` to both language files.

Case-study sections are lists of blocks: `p`, `h`, `ul`, `ol`, `table`, `code`, `callout`, `tags`, `steps`, `cards`, `gallery`, `diagram`, `matrix`, `statusLegend`, `repo`. Copy an existing section as a template.

**Add AutoPenTest screenshots:** put WebP pairs in `src/assets/img/autopentest/`, then replace the callout in the "Screenshots and evidence" section of both language files with a `gallery` block (see the NileForge section for the format).

**Update the SOC lab:** replace the planned scope with what you have actually built, and add sections as each scenario is documented.

**Update NileForge test numbers:** change `nileforgeMatrix` in `shared.json`. The table, hero card and accessible labels follow from it; also update the sentences that quote the numbers in both language files.

## Security and privacy notes

- A strict Content-Security-Policy is set in every page. Only same-origin scripts, styles, fonts and images are allowed; the single inline theme script is permitted by its hash, which the build recalculates.
- No third-party requests: fonts are self-hosted, and there are no analytics or trackers.
- External links use `rel="noopener noreferrer"`.
- Your phone number is not on the site; keep it in the CV PDF only.
- Screenshots were cropped to remove window title bars (local file paths) and the Windows taskbar. The NTI certificate image is not published because it shows a student ID and score.
