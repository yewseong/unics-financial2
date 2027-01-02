# UNICSMED viability simulator: change the theme colours

This continues the UNICSMED viability simulator already built in this project. Change colours only. Do not change `src/engine.ts`, any calculation, wording or layout.

## Palette

| Colour | Use in light mode |
|---|---|
| #112D4E navy | First screen background, headings, main text, selected tabs, main buttons, top three profit drivers, totals |
| #3F72AF blue | Bars, sliders, links, secondary buttons, "Pass" labels, keyboard focus |
| #DBE2EF pale blue | Alternate section backgrounds, sticky bar, selected scenario button, borders, chart area above zero |
| #F9F7F7 off-white | Page background, text on navy |

- Keep #FF6F59 for the chart area below zero, losses in the histogram and warnings, and #B3341F for negative numbers and "Fail". The palette has no warning colour, and losses must stand out.
- Dark mode: page #0B1A2E, alternate sections #112D4E, text #F9F7F7, bars #7FA8D9, negative numbers #FF8B78.

## Steps

1. Define the colours once as named theme colours in `src/index.css` and use those names everywhere.
2. Replace every old green (#00463C, #E6F5C8 and any Tailwind `emerald`, `green`, `teal` or `lime` class) in all components, charts, pop-ups, the PDF report and the Excel header rows.
3. Search the project again for the old colours and show me that none remain.
4. Check that text has a contrast of at least 4.5 to 1 in light and dark mode. Do not put #3F72AF text on #DBE2EF; use #112D4E there.

Finish by running the type check, all tests and the production build, and show me the results.
