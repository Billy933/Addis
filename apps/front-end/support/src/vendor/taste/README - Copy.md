# Taste vendor modules

`lib.js` and `pinned-chapters/moment.js` are unmodified JavaScript from the installed `design-taste-frontend` skill (2.5.1), licensed under the included MIT license. The adjacent TypeScript declarations describe the APIs used by the application.

The React product tour imports these through `features/marketing/product-tour-animation.ts`. Vite handles their development transforms and production bundling. The animation stylesheet stays at `public/design/moments/pinned-chapters/moment.css`, referenced by the HTML stylesheet link.

The vendor JavaScript is excluded from application formatting/linting to preserve the upstream files. Application adapters and the declarations remain covered by the normal checks.
