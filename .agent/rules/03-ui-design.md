# UI and design

- All visuals come from the tokens in `shared/styles/tokens.css`. No raw hex colors in code (the architecture test fails the build). Drawing code uses token names.
- Original, restrained and premium: no purple-blue gradients, oversized rounded cards, glassmorphism, emoji icons or lorem text. Real, concise microcopy.
- Mobile first (360px): 44px touch targets, safe-area insets, bottom sheets instead of centered dialogs on phones, bottom bar of four pages plus More. Test light and dark.
- WCAG 2.2 AA: keyboard operable, visible focus, correct roles, color never the only cue (markers differ by shape), reduced motion respected. `e2e/a11y.spec.ts` and Lighthouse budgets run in CI.
- User-facing text: add navigation and common words to `domain/i18n/catalogs.ts` and render with `useT()`. Dates and times render through `useFormats()`; never print raw ISO strings to users. Stored data stays ISO and local-day keys.
