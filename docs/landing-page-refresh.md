Previous blue-background audit: GATE: OPEN 25 — broader layout recommendations remain.

# E-invoice landing-page refresh

Software — Addissystems e-invoicing for Ethiopian businesses.

The supplied blue e-invoice reference guides the hero: an italic serif headline at the left, a laptop and flowing invoice at the right, a pale circular backdrop and restrained vertical accents. The existing Addissystems logo, navigation, contact routes and published help content stay connected to the same application.

The headline and both hero actions remain live HTML. The hero image has descriptive alternative text, explicit dimensions, high fetch priority and asynchronous decoding. Feature cards, plan cards, product-tour frames and the support panel use a shared shadow token, including a dark-theme variant. The help-center action uses the same primary blue class as the other main actions.

## Illustration

- Workspace asset: [e-invoice-hero.webp](../apps/front-end/support/src/assets/addissystems/e-invoice-hero.webp).
- Size: 1536 × 1024, approximately 159 KiB, with the generated transparency preserved.
- Tool: built-in `image_gen.imagegen`, generation mode. WebP conversion changes the format only.
- This is a promotional illustration. The product tour continues to show the original application screenshots.

Final generation prompt:

> Use case: stylized-concept. Asset type: transparent cutout illustration for the RIGHT half of an Ethiopian e-invoicing software landing-page hero; the surrounding website and all page headline copy will be implemented separately in HTML. Primary request: a polished 3D silver laptop, open and viewed from a gentle front-left three-quarter angle, screen facing the viewer, with a broad continuous white paper invoice gracefully flowing out of its screen and curling toward the upper right and then forward. It should communicate electronic invoicing instantly. Laptop screen: a clean abstract finance interface in deep blue, bright blue and cyan, with simple charts and tidy rows, no real product logo. Invoice: bold small heading 'E-Invoice', restrained blue table rules, a few subtle gray placeholder lines, no readable customer details, no prices, no tax IDs. Materials: satin aluminum laptop, crisp white paper with subtle thickness, blue reflected light along the edges. Color palette: silver, white, cobalt blue #235ce8, pale cyan. Composition: whole laptop and flowing invoice visible, centered in the asset, laptop base across bottom third, paper sweeping into upper right; balanced commercial software illustration rather than a busy dashboard. Soft studio lighting, believable dimensionality, crisp forms, sophisticated and friendly. Output: isolated object on a genuinely transparent background, soft contact shadow beneath the laptop, generous transparent margin for responsive layout. No website mockup, no blue background, no large page text, no surrounding circle, no decorative floating icons, no extra objects, no watermark.


## Validation and previews

- Frontend lint, type checking, production client/server builds and all five web tests passed.
- Visually reviewed 1440 × 900, 1024 × 768, 768 × 1024 and 390 × 844. The automated audit also checked narrow-screen overflow at 320 px.
- The hero keeps its blue background (`#2e5b81`). The closing “Let’s talk” section uses the page paper color (white in light mode), and the footer shares `--marketing-hero-bg` (`#2e5b81`) with the hero, with light text and links. Focus rings on the hero and footer are white.
- The footer again includes `0970555354` beside `8731`, as in the source e-invoice project. Both numbers are also available as telephone links on the contact page.
- [Desktop hero](previews/landing-page-desktop.jpg), [mobile hero](previews/landing-page-mobile.jpg), [light closing callout](previews/landing-page-callout.jpg) and [earlier navy footer](previews/landing-page-footer.jpg) previews. The footer background has since been matched to the hero blue.
- The sharing image at `/brand/social-preview.jpg` uses the refreshed desktop hero.
- Backend services were not started for the visual checks; the optional home FAQ request returned 502 and that section stayed hidden. The existing web HTTP tests separately verify published FAQ/article rendering with a stub API. No database, email or deployment validation was performed for this visual change.
- No separate performance benchmark was run; the new hero asset size and responsive rendering were checked.

## Taste review

The three review/fix rounds addressed the new hero's focus rings, body contrast, container alignment and decorative overflow. The first audit ran at the monorepo root. Because its source fingerprint missed files under `apps`, the two remaining audit rounds ran from `apps/front-end/support` so source changes were detected. The final result is `GATE: OPEN 25`; it is not a whole-page design pass. Remaining recommendations include existing section-height, section-spacing, copy/visual balance and toolkit-specific DOM structure rules. The centered hero illustration follows the supplied reference.

No company facts or product copy were invented to satisfy the checker. Original company details, existing contact destinations and plan copy remain. Existing copy-related warnings were kept within this visual-only scope.

### Waivers

- `copy-fact` — `h1#marketing-title "E-invoicing for Ethiopian businesses."`: The hero visibly states Based in Addis Ababa, Ethiopia directly above the headline; the checker misses this location fact.

- `effect-kind` — `section#product`: The pinned chapter moment runs through the Vite source-vendor adapter. Desktop screenshots show its active chapter states; importing its former public loader breaks Vite.

### Remaining findings

1. `no-visual` — `section#solutions "Your daily work, in one place."`. no picture, effect or mock in this section; a feature section needs a visual

2. `no-visual` — `section#company "Local expertise for your business."`. no picture, effect or mock in this section; a feature section needs a visual

3. `text-only` — `section#plans "A plan that fits your business."`. the section is only text: no picture, icon, mock or effect in it (2 sections like it at this width)

4. `text-only` — `main#main > section.marketing-close "Let’s talk about your invoicing."`. the closing section is only text: no picture, icon, mock or effect in it (2 sections like it at this width)

5. `section-gaps` — `main#main > section.marketing-hero / section#product`. 433px between these sections, +81% against the median 239px of gaps at a change of ground

6. `section-height` — `div#root > footer.unified-footer "AddissystemsBusiness tools that work tog"`. the section is 407px tall (0.5 screens), 493px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

7. `section-height` — `main#main > section.marketing-close "Your next stepLet’s talk about your invo"`. the section is 435px tall (0.5 screens), 465px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

8. `section-height` — `section#plans "Room for your next chapterA plan that fi"`. the section is 1205px tall (1.3 screens), 305px over one screen (900px): every section after the hero is one screen or two, 2px either way (and 2 more like it: "Based in Addis AbabaLoca", "Built around your dayYou") (SR-2)

9. `section-height` — `section#company "Based in Addis AbabaLocal expertise for "`. the section starts at 4663px, 163px below the screen grid (5 x 900px): sections start on whole screens (SR-2)

10. `one-section` — `div#root > footer.unified-footer "AddissystemsBusiness tools that work tog"`. the screen at scroll 5293px (the top of section 6) shows 407px of section 7 and the content of 2 sections, over 24px each beside section 6: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

11. `one-section` — `h2#close-title "Let’s talk about your invoicing."`. the screen at scroll 4663px (the top of section 5) shows 212px of section 6 and the heading of section 6 whole and the content of 2 sections, over 24px each beside section 5: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

12. `one-section` — `section#plans "Room for your next chapterA plan that fi"`. the screen at scroll 2700px (stride 3) shows 142px of section 4 beside section 3: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

13. `container-edges` — `div#root ":root, :host { --background: oklch(1 0 0"`. a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)

14. `container-edges` — `main#main > section.marketing-hero > div.wrap.marketing-hero-grid "Based in Addis Ababa, EthiopiaE-invoicin"`. the hero's .wrap holds 2 children, 0 of them .hero-text: one .hero-text and at most one strip (SR-6)

15. `container-edges` — `section#plans > div.wrap > p.marketing-plan-note "Need help choosing? Contact our team"`. 1 text block starts on a left line at x 583, 503px from the container's left: text starts on the container's left, or on one split line (x 623, 732, 841) (SR-6)

16. `split-pair` — `main#main > section.marketing-hero > div.wrap.marketing-hero-grid "Based in Addis Ababa, EthiopiaE-invoicin"`. the two columns of the split start 28px apart at the top (centred on each other): a split's columns are top-aligned, 8px either way (SR-8)

17. `split-pair` — `section#company > div.wrap.marketing-about-grid "Based in Addis AbabaLocal expertise for "`. the split's columns are off the page's one pair of lines: its right column starts at x 776, the first split's at 732; its right column starts at x 776, on none of the split lines 623 (k=5), 732 (k=6), 841 (k=7) (SR-8)

18. `split-pair` — `section#solutions > div.wrap > div.marketing-heading.marketing-heading-split "Built around your dayYour daily work, in"`. the split's columns are off the page's one pair of lines: its right column starts at x 760, the first split's at 732; its right column starts at x 760, on none of the split lines 623 (k=5), 732 (k=6), 841 (k=7) (SR-8)

19. `edge-left` — `#solutions p "Keep the work that belongs toget"`. starts at x 760; the lines are 80 and the column starts

20. `edge-left` — `#company div.marketing-support-panel "A little guidance goes a long wa"`. starts at x 776; the lines are 80 and the column starts

21. `screen-short` — `#solutions section.marketing-section.marketing-solutions "Built around your dayYour daily "`. 758px tall; one screen under the nav is 900px

22. `neighbour` — `#solutions section.marketing-section.marketing-solutions "Built around your dayYour daily "`. framed, 24px of #plans section.marketing-section.marketing-plans "Room for your next chapterA plan" shows

23. `neighbour` — `#company section.marketing-section.marketing-about "Based in Addis AbabaLocal expert"`. framed, 139px of #plans section.marketing-section.marketing-plans "Room for your next chapterA plan" shows

24. `screen-short` — `section.marketing-close section.marketing-close "Your next stepLet’s talk about y"`. 435px tall; one screen under the nav is 900px

25. `screen-height` — `section.marketing-close section.marketing-close "Your next stepLet’s talk about y"`. 435px, 0.48 screens; a section is exactly one or two (--h)

### Nonblocking warnings

1. `assets` — `(the page)`. the data file api/public/faqs?limit=5 did not load (502)

2. `pinned` — `section#product > div.wrap.mo-pc__grid "Your work, connected From your counter t"`. held on screen for 1 screen of scroll (position: sticky) while the page moves on (inside a dealt moment's section, [data-moment]: expected on every kind, two moments at most, house rule; its still is judged under reduced motion)

3. `card-visual` — `section#plans > div.wrap > div.marketing-plan-grid "Small businesses & retail Starter The es"`. 4 cards hold only text: no picture, icon, UI fragment or effect in any of them

4. `cta` — `section#product "From your counter to your finance team."`. a section over 1.5 screens long with no link or button in it

5. `copy-headings` — `h2#solutions-title "Your daily work, in one place."`. "Your daily work, in one place." names no product, part, place or section (the one brand line a page may have)

6. `copy-headings` — `div.wrap > div.marketing-capability-grid > article.marketing-capability:nth-of-type(1) > h3 "Create and track invoices"`. the card title "Create and track invoices" names no product, part, place or section (4 card titles like it) (and 3 more like it: "Understand your transact", "Connect your existing sy", "A little guidance goes a")

7. `col-edge` — `main#main > section.marketing-hero > div.wrap.marketing-hero-grid > div.marketing-hero-visual`. the second column starts at 4 places: 732px (section.marketing-hero), 752px (section#product), 760px (section#solutions), 776px (section#company)

8. `section-gaps` — `section#product / section#solutions`. uneven space at the edge of a band: 115px outside its edge, 182px inside it (the space on either side of a change of ground reads as one gap only when the two match)

9. `photo-set` — `section.marketing-hero > div.wrap.marketing-hero-grid > div.marketing-hero-visual > img "e-invoice-hero.webp"`. 3 photographs in more than one look: lightness from 0.51 to 0.94; the odd one out is e-invoice-hero.webp

10. `copy-length` — `section#plans "A plan that fits your business."`. 2 sections over 90 words a screen outside the UI mocks ("A plan that fits your bu" 171, "Your daily work, in one " 103); 69 words a screen across the page (502 words in 7.3 screens): a tech page says it in about 80 or fewer

11. `grounds` — `main#main > section.marketing-hero "Based in Addis Ababa, Ethiopia E-invoici"`. 4 flat grounds across the page (#2e5b81 section, #f3f6fb section x2, #ffffff section x2, #071a36 section): three at most (the base, a surface, an inverse)

12. `split-align` — `main#main > section.marketing-hero > div.wrap.marketing-hero-grid "Based in Addis Ababa, Ethiopia E-invoici"`. the splits sit two ways: 1 to the middle of the taller side ("Based in Addis Ababa, "); 1 to the top of the taller side ("From your counter to y")

13. `share-meta` — `head`. the head lacks og:image: a shared link shows no picture or title of its own

14. `container-edges` — `div.wrap.mo-pc__grid > div.mo-pc__text > ol.mo-pc__steps > li.mo-pc__step:nth-of-type(1) "01 Keep your products in viewFind items,"`. 2 text blocks start on a left line at x 106, 26px from the container's left: text starts on the container's left, or on one split line (x 623, 732, 841) (also "02 Know the buyer behind the inv") (it is in a scroll scene: told as a WARN) (SR-6)

15. `split-pair` — `section#product > div.wrap.mo-pc__grid "Your work, connectedFrom your counter to"`. the split's columns are off the page's one pair of lines: its right column starts at x 752, the first split's at 732; its right column starts at x 752, on none of the split lines 623 (k=5), 732 (k=6), 841 (k=7) (it is in a scroll scene: told as a WARN) (SR-8)

16. `nav` — `header.unified-header > div.wrap.unified-header-inner > div.unified-header-actions > button.cn-button.inline-flex:nth-of-type(2)`. the nav is lopsided: its last item ends 14px inside the content's edge (366px), while its first starts on the other edge

17. `tap-size` — `div#root > header.unified-header > div.wrap.unified-header-inner > a.unified-brand.active "Addissystems"`. a 170x33px tap target: under the 44px a phone needs

18. `tap-size` — `div.wrap > div.unified-footer-grid > div.unified-footer-brand > a.unified-brand.active "Addissystems"`. a 170x33px tap target: under the 44px a phone needs

19. `button-styles` — `section#company > div.wrap.marketing-about-grid > div:nth-of-type(1) > a.marketing-button.marketing-button-primary "Visit the help center"`. on the phone 7 buttons run the full width of their column, but  "Visit the help center" is 208px of 342px: one action in two sizes

20. `heading-scale` — `section#company > div.wrap.marketing-about-grid > div.marketing-support-panel > h3 "A little guidance goes a long way."`. h3 headings in 3 sizes, 21px ("Create and track invoice") to 26px (x1.24)

21. `heading-scale` — `div.wrap > div.marketing-capability-grid > article.marketing-capability:nth-of-type(1) > h3 "Create and track invoices"`. the h3s (25px) are only 1.28x smaller than the h2s (32px): one level a clear step (1.3x or more) below the other

22. `photo-weight` — `section.marketing-hero > div.wrap.marketing-hero-grid > div.marketing-hero-visual > img "e-invoice-hero.webp"`. a photograph is 3x or more wider than drawn on the phone, with no srcset: e-invoice-hero.webp is 1536px (159 KB) for a 342px frame; on a phone it arrives late and its frame shows only its ground until then

23. `copy-numbered` — `(the copy)`. 6 step numbers

24. `copy-footer-signoff` — `copy x1: "Built for business in..."`. a sign-off line in the footer


## Closing-section/footer swap and phone follow-up

The hero retains its previous blue (`#2e5b81`). The closing “Let’s talk” section is light, and the footer now matches the hero blue (`#2e5b81`) through the shared `--marketing-hero-bg` token. Footer text, links and keyboard focus rings use light colors for contrast. The footer's missing `0970555354` link was restored from the original e-invoice project, and the contact page now offers both the mobile number and `8731`. Frontend lint, type checks and the production build passed. Server-rendered homepage/contact checks confirmed both telephone destinations. Desktop and phone previews, including the footer, were reviewed against the running local site; no contact form was submitted and no records were changed. The broad Taste audit above was not rerun for these small follow-up edits.
