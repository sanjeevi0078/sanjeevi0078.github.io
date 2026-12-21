# sanjeevi0078.github.io

Personal website of Sanjeevi Uthchav S. Plain HTML, CSS and JavaScript: no build step, no libraries.

## Publish on GitHub Pages
1. Create a public repository named exactly `sanjeevi0078.github.io`.
2. Upload everything in this folder to the root of the repository (keep the folders as they are).
3. Settings → Pages → Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
4. After a minute the site is live at https://sanjeevi0078.github.io/

## Files
- `index.html` – all the text on the page. Edit wording here.
- `css/site.css` – colours, fonts and layout.
- `js/kolam.js` – draws kolams. Every pattern is checked to be one closed line.
- `js/stats.js` – the statistics behind the oncofind demo.
- `js/site.js` – the doorstep kolam, the demos and the kolam maker.
- `js/fx.js` – motion: stretchy headline, the flour trail, the marquee, the scroll-drawn kolam and reveals.
- `img/` – photos and certificates (WebP).
- `Sanjeevi_Uthchav_Sriram_CV.pdf` – the CV linked from the page.

## Add a certificate
1. Save the certificate image into `img/`, for example `img/cert-new.webp`.
2. In `index.html`, find `<div class="cert-list">` and copy one `<figure class="cert-item">…</figure>` block.
3. Change the image file name, the `data-cap` text, the `alt` text, the title, the date and the verify link.

## Update the date
The footer says "Updated December 2026". Change it in `index.html` when you edit the page, and `lastmod` in `sitemap.xml`.
