# Website design review

GATE: OPEN 47 (rounds used up)

## Validation

- TypeScript checks passed for contracts, Hono API, React frontend and root scripts/tests.
- Biome passed with zero errors and zero warnings.
- 32 unit/service tests and 2 frontend tests passed. The contact HTTP test additionally verifies public OpenAPI security and the 202 response.
- Production builds passed for all three packages.
- Production frontend HTTP checks returned 200 for the website, help center, contact form, FAQ, ticket submission, sign-in and backend readiness. Scripts, styles, images and vendor modules were checked.
- Desktop and mobile screenshots were inspected. SMTP was mocked in tests; no real message was sent. No production deployment or domain change was performed.

## Design decisions

- Software website. Centered product hero and a pinned product tour from the installed Taste skill; the tour becomes static on mobile and under reduced motion.
- The source website supplies the Addissystems logo, navy/blue palette, Manrope font, real product screenshots, plan information and contact details. Those facts take precedence over generated palette/type suggestions.
- UI UX Pro Max informed semantic navigation, 44px controls, visible field labels, error handling, responsive grids and reduced motion.
- Voice: direct business copy, focused on invoices, transactions and local support. No invented pricing, certifications, customer names or testimonials.
- Original assets only; no stock or AI stand-ins. The PNG compositions were converted to WebP.
- The shared app uses content-driven section heights and preserves the existing published FAQ accordion and Mesob controls. The Taste audit expects a strict full-screen template and uniform heading/card treatments.
- No checker waivers were added and no vendor kit files were edited. The runtime focus-visibility checks passed after the focus ring update; the static audit still flags two generated Tailwind outline utility rules. The complete open findings remain below.

## Remaining Taste findings

These are recorded exactly as returned by the audit. They have not been reported as passing.

### 1. no-visual

Target: `section#solutions "Your daily work, in one place."`

no picture, effect or mock in this section; a feature section needs a visual

Audit suggestion: give the section a visual: a UI fragment on a ground, real icons, or a photograph that fits

### 2. no-visual

Target: `section#company "Local expertise for your business."`

no picture, effect or mock in this section; a feature section needs a visual

Audit suggestion: give the section a visual: a UI fragment on a ground, real icons, or a photograph that fits

### 3. text-only

Target: `section#plans "A plan that fits your business."`

the section is only text: no picture, icon, mock or effect in it (3 sections like it at this width)

Audit suggestion: give the section a visual: a photograph that fits, the real icons, or a UI fragment on a ground

### 4. text-only

Target: `main#main > section.home-faq.wrap "Frequently asked questions"`

the section is only text: no picture, icon, mock or effect in it (3 sections like it at this width)

Audit suggestion: give the section a visual: a photograph that fits, the real icons, or a UI fragment on a ground

### 5. text-only

Target: `main#main > section.marketing-close "Let’s talk about your invoicing."`

the closing section is only text: no picture, icon, mock or effect in it (3 sections like it at this width)

Audit suggestion: give the section a visual: a photograph that fits, the real icons, or a UI fragment on a ground

### 6. button-styles

Target: `(the page)`

3 button styles on the page: soft, fill #235ce8, outline #235ce8 x3 ("Request a demo"); soft, outline #5a6c86 x1 ("See the platform"); soft, outline #dce3ee x5 ("Get a quote")

Audit suggestion: one primary and one secondary button: one shape, one height per size, one label size

### 7. copy-fact

Target: `h1#marketing-title "E-invoicing for Ethiopian businesses."`

the first screen holds no number, price, date, place, platform or genre

Audit suggestion: put one hard fact from the brief on the first screen: a number, a price, a date, the place, the platforms it runs on or a game's genre; take it from the brief or remove the claim

### 8. copy-headings

Target: `h2#solutions-title "Your daily work, in one place."`

"Your daily work, in one place." names no product, part, place or section (6 headings like it; at most one brand line per page) (and 5 more like it: "Create and track invoice", "Understand your transact", "Connect your existing sy", "What can I do in Hex?", ...)

Audit suggestion: name the thing in every heading: the product, a part, the place or a section noun

### 9. heading-scale

Target: `h2#solutions-title "Your daily work, in one place."`

h2 headings in 2 sizes, 32px ("Frequently asked questio") to 50px (x1.56)

Audit suggestion: size headings by level: the h1 largest, one size per level, each level below the one above

### 10. heading-scale

Target: `div.wrap > div.marketing-capability-grid > article.marketing-capability:nth-of-type(1) > h3 "Create and track invoices"`

h3 headings in 2 sizes, 14px ("A public invoice or rece") to 20px (x1.43)

Audit suggestion: size headings by level: the h1 largest, one size per level, each level below the one above

### 11. section-tile

Target: `section#solutions "Your daily work, in one place."`

the section is 766px tall (0.85 screens at 1440x900), shorter than the screen: its tile (the screen from its top) shows 766px of it and 134px of the next section ("A plan that fits your business"), its text "Room for your next chapter" on screen

Audit suggestion: set every section after the hero to one screen or two (height: calc(var(--h,1) * 100vh)) and fit its content above --padb

### 12. focus-ring

Target: `.focus\:outline-none:focus`

".focus\:outline-none:focus" in index-DH-8a9dx.css removes the focus outline and sets nothing in its place

Audit suggestion: keep the kit's :focus-visible ring, or put a change of the same strength (a 2px line in --action) in the rule that removes it

### 13. focus-ring

Target: `.focus-visible\:outline-none:focus-visible`

".focus-visible\:outline-none:focus-visible" in index-DH-8a9dx.css removes the focus outline and sets nothing in its place

Audit suggestion: keep the kit's :focus-visible ring, or put a change of the same strength (a 2px line in --action) in the rule that removes it

### 14. section-height

Target: `div#root > footer.unified-footer "AddissystemsBusiness tools that work tog"`

the section is 407px tall (0.5 screens), 493px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

Audit suggestion: set the section to one screen or two (height: calc(var(--h,1) * 100vh), --h 1 or 2) and cut or split its content to fit

### 15. section-height

Target: `main#main > section.marketing-close "Your next stepLet’s talk about your invo"`

the section is 435px tall (0.5 screens), 465px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

Audit suggestion: set the section to one screen or two (height: calc(var(--h,1) * 100vh), --h 1 or 2) and cut or split its content to fit

### 16. section-height

Target: `section#company "Based in Addis AbabaLocal expertise for "`

the section starts at 4671px, 171px below the screen grid (5 x 900px): sections start on whole screens (SR-2)

Audit suggestion: make every section above it exactly one or two screens tall, so this one starts on a whole screen

### 17. section-height

Target: `section#plans "Room for your next chapterA plan that fi"`

the section starts at 3466px, 134px above the screen grid (4 x 900px): sections start on whole screens (and 2 more like it: "AddissystemsBusiness too", "Frequently asked questio") (SR-2)

Audit suggestion: make every section above it exactly one or two screens tall, so this one starts on a whole screen

### 18. section-air

Target: `section#solutions > div.wrap > div.marketing-capability-grid "01Create and track invoicesFollow each i"`

a top border across 100% of the container, between the section's content: sections and their parts are told apart by air and ground, not lines (SR-3)

Audit suggestion: take the rule out: sections and their parts are parted by their ground and the air between them

### 19. one-section

Target: `div#root > footer.unified-footer "AddissystemsBusiness tools that work tog"`

the screen at scroll 5921px (the top of section 7) shows 407px of section 8 and the content of 2 sections, over 24px each beside section 7: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

Audit suggestion: make each section exactly one screen or two, so a screen shows one section and no neighbour peeks

### 20. one-section

Target: `h2#close-title "Let’s talk about your invoicing."`

the screen at scroll 5400px (stride 6) shows 321px of section 7 and the heading of section 7 whole and the content of 2 sections, over 24px each beside section 6: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

Audit suggestion: make each section exactly one screen or two, so a screen shows one section and no neighbour peeks

### 21. one-heading

Target: `h2#home-faq-title "Frequently asked questions"`

headings of two sections show whole on one screen at 5 of 119 scroll positions (4.2%; at scroll 4600, 4650, 4700, 4750px), here with "Local expertise for your busines": at most 3% on a desktop (SR-5)

Audit suggestion: make the sections one screen tall so their headings sit a screen apart and two never share one

### 22. container-edges

Target: `div#root ":root, :host { --background: oklch(1 0 0"`

a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)

Audit suggestion: build the page as header.nav, a main of sections (each one in-flow .wrap plus background layers) and footer.closing

### 23. container-edges

Target: `main#main > section.marketing-hero > div.wrap "Based in Addis Ababa, EthiopiaE-invoicin"`

the hero's .wrap holds 5 children, 0 of them .hero-text: one .hero-text and at most one strip (SR-6)

Audit suggestion: build the page as header.nav, a main of sections (each one in-flow .wrap plus background layers) and footer.closing

### 24. container-edges

Target: `main#main > section.home-faq.wrap "Frequently asked questionsQuick answers "`

the section needs exactly one in-flow child .wrap (it has 2 in-flow children, 0 .wrap) (SR-6)

Audit suggestion: build the page as header.nav, a main of sections (each one in-flow .wrap plus background layers) and footer.closing

### 25. container-edges

Target: `section#plans > div.wrap > p.marketing-plan-note "Need help choosing? Contact our team"`

1 text block starts on a left line at x 583, 503px from the container's left: text starts on the container's left, or on one split line (x 623, 732, 841) (SR-6)

Audit suggestion: start the text on the container's left, or on the one split line every split shares

### 26. container-edges

Target: `div.wrap > div.marketing-product-window > div.marketing-window-bar > span:nth-of-type(2) "Addissystems / Point of sale"`

1 text block starts on a left line at x 244, 164px from the container's left: text starts on the container's left, or on one split line (x 623, 732, 841) (SR-6)

Audit suggestion: start the text on the container's left, or on the one split line every split shares

### 27. container-edges

Target: `main#main > section.marketing-hero > div.wrap > div.marketing-product-window "Addissystems / Point of saleYour everyda"`

a box over half the container wide runs 180-1260px, not on the container's lines at 80-1360px (SR-6)

Audit suggestion: run the picture or box from the container's left line to its right line, or put it in a row or a split

### 28. split-pair

Target: `section#company > div.wrap.marketing-about-grid "Based in Addis AbabaLocal expertise for "`

the split's columns are off the page's one pair of lines: its right column starts at x 776, the first split's at 752; its right column starts at x 776, on none of the split lines 623 (k=5), 732 (k=6), 841 (k=7) (SR-8)

Audit suggestion: start every split's right column on one shared line (wrap.left + k x (width + 24) / 12, k 5, 6 or 7; 6 on a place page) and end the left one 24px before it

### 29. split-pair

Target: `section#solutions > div.wrap > div.marketing-heading.marketing-heading-split "Built around your dayYour daily work, in"`

the split's columns are off the page's one pair of lines: its right column starts at x 760, the first split's at 752; its right column starts at x 760, on none of the split lines 623 (k=5), 732 (k=6), 841 (k=7) (SR-8)

Audit suggestion: start every split's right column on one shared line (wrap.left + k x (width + 24) / 12, k 5, 6 or 7; 6 on a place page) and end the left one 24px before it

### 30. heading-scale

Target: `section#company > div.wrap.marketing-about-grid > div.marketing-support-panel > h3 "A little guidance goes a long way."`

h3 headings in 4 sizes, 14px ("A public invoice or rece") to 26px (x1.86)

Audit suggestion: size headings by level: the h1 largest, one size per level, each level below the one above

### 31. centre-axis

Target: `div.wrap > div.marketing-product-window > div.marketing-window-bar > span:nth-of-type(2) "Addissystems / Point of sale"`

centred text 64px left of the middle of its page (131px against 195px)

Audit suggestion: centre the block on its container (margin-inline: auto), or set it on the left grid

### 32. edge-left

Target: `#solutions p "Keep the work that belongs toget"`

starts at x 760; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 33. edge-left

Target: `#solutions h3 "Understand your transactions"`

starts at x 428; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 34. edge-left

Target: `#solutions p "Review activity, see trends and "`

starts at x 428; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 35. edge-left

Target: `#solutions h3 "Connect your existing systems"`

starts at x 748; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 36. edge-left

Target: `#solutions p "Bring ERP, POS and accounting wo"`

starts at x 748; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 37. edge-left

Target: `#solutions h3 "Manage your business access"`

starts at x 1068; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 38. edge-left

Target: `#solutions p "Organize authorized users and lo"`

starts at x 1068; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 39. edge-left

Target: `#company div.marketing-support-panel "A little guidance goes a long wa"`

starts at x 776; the lines are 80 and the column starts

Audit suggestion: start it on the .wrap left line

### 40. screen-short

Target: `#solutions section.marketing-section.marketing-solutions "Built around your dayYour daily "`

766px tall; one screen under the nav is 900px

Audit suggestion: make the section one full screen (--h: 1, layout-v4.md section 2)

### 41. neighbour

Target: `#solutions section.marketing-section.marketing-solutions "Built around your dayYour daily "`

framed, 22px of #plans section.marketing-section.marketing-plans "Room for your next chapterA plan" shows

Audit suggestion: keep the next section's heading and picture out of this screen

### 42. neighbour

Target: `#company section.marketing-section.marketing-about "Based in Addis AbabaLocal expert"`

framed, 139px of #plans section.marketing-section.marketing-plans "Room for your next chapterA plan" shows

Audit suggestion: keep the next section's heading and picture out of this screen

### 43. screen-short

Target: `section.home-faq.wrap section.home-faq.wrap "Frequently asked questionsQuick "`

574px tall; one screen under the nav is 900px

Audit suggestion: make the section one full screen (--h: 1, layout-v4.md section 2)

### 44. screen-height

Target: `section.home-faq.wrap section.home-faq.wrap "Frequently asked questionsQuick "`

574px, 0.64 screens; a section is exactly one or two (--h)

Audit suggestion: make the section exactly one or two screens (--h: 1 or 2)

### 45. neighbour

Target: `section.home-faq.wrap section.home-faq.wrap "Frequently asked questionsQuick "`

framed, 58px of section.marketing-close section.marketing-close "Your next stepLet’s talk about y" shows

Audit suggestion: keep the next section's heading and picture out of this screen

### 46. screen-short

Target: `section.marketing-close section.marketing-close "Your next stepLet’s talk about y"`

435px tall; one screen under the nav is 900px

Audit suggestion: make the section one full screen (--h: 1, layout-v4.md section 2)

### 47. screen-height

Target: `section.marketing-close section.marketing-close "Your next stepLet’s talk about y"`

435px, 0.48 screens; a section is exactly one or two (--h)

Audit suggestion: make the section exactly one or two screens (--h: 1 or 2)

## Contact-page browser check

The mobile contact page passed the browser audit's overflow, collision, visible labels, accessible control names, unclipped text and live focus checks. Its generic form bot fills every empty text input, including the visually hidden `website` honeypot. The shared contract correctly blocks that payload before a POST, so the bot reports `forms: FAIL`. The contact HTTP tests separately verify a normal empty-honeypot request succeeds with mocked SMTP and that a filled honeypot is rejected. No checker script or anti-spam behavior was changed to bypass this finding.

## Performance audit

The Taste performance audit reports six failures across desktop and mobile: JavaScript parse size, CSS size, and the anonymous `/api/session` 401 response at each width. The session response is the expected signed-out state. The bundles remain large and are not reported as a passing performance audit. On this local CPU run, desktop FCP/LCP were 452/504 ms and mobile FCP/LCP were 364/412 ms, with layout shift of 0.001/0.000. These local measurements do not establish real-network performance. Product image delivery totaled about 278 KB. A final contact-page screenshot was checked after using the existing hidden honeypot style.
