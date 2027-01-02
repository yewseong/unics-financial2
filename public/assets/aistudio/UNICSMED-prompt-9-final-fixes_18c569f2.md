# UNICSMED viability simulator: final fixes

This continues the UNICSMED viability simulator already built in this project. Fix only the items below. Do not change `src/engine.ts`, the inputs, the scenarios or anything not mentioned. When finished, list each item number with what you changed and how you checked it.

## A. Must fix

1. **The PDF report prints a blank page.** In `DirectorReportModal.tsx`, the print rule `#root > *:not(#directors-report-modal) { display: none }` hides the whole app, including the report, because the report sits inside it. Apply this fix:
   - Import `createPortal` from `react-dom` and render the whole modal with `createPortal(..., document.body)`.
   - Change that print rule to `body > *:not(#directors-report-modal) { display: none !important; }`.
   - Add a print rule so the last page adds no empty page: `.page-break:last-child { page-break-after: auto; break-after: auto; }`.
   - Keep one set of print rules. Remove the duplicate ones from `src/index.css`.
   - Move the legal and operational points from page 3 to the empty lower part of page 2, so the report is exactly three A4 pages.
   - Check it by printing to PDF, counting three pages and confirming that all eight tests, both tables and the legal points are there.
2. **The report leaves out the two most important legal questions.** Add: whether UNICSMED needs a licence under Act 586 (Private Healthcare Facilities and Services Act 1998), and whether freelance nurses can hold a valid practising certificate or UNICSMED must employ them.
3. **Report wording.**
   - Remove "and clinical" from "clears all eight commercial and clinical viability tests". Nothing clinical is tested.
   - Show the odds of getting the money back beside the verdict on page 1. "Viable" must not appear without them.
   - Rename "Nurse recruitment & kit" to "Cost per new nurse", "Platform build & mobile apps" to "Build and integration", and "Cost per new patient (CAC)" to "Cost per new patient".
   - Show all three partner tiers and all five yearly patient budgets, not only the first of each.
4. **New actual months are filled with the plan's figures.** A month that nobody has entered looks like a real result that is exactly on plan. Start every box empty, show the plan beside it as a hint only, and leave empty boxes out of the chart, comparisons and warnings.
5. **Actual cost per nurse is wrong.** It divides all recruitment spending, including onboarding and doctors, by nurses recruited directly. A month exactly on plan shows RM823 against a plan of RM200. Record "Spend on finding nurses" separately from "Onboarding and doctor recruitment", and divide only the first by nurses recruited directly. A month exactly on plan must show RM200.
6. **Behind-plan warnings.** Warn for each metric separately when it is more than 20% worse than plan. For the monthly result, use 20% of the plan's absolute value, not 20% of income.

## B. Small fixes

7. **Assumptions count.** In a browser that used an earlier version, the total shows 94 instead of 90. When loading saved sources, keep only keys that exist in `DEFAULT_ASSUMPTIONS_METADATA`.
8. **Phone width.** At 360px the sticky bar is too wide and the page scrolls sideways. Shorten its button to "Edit" below 640px.
9. **Laptop width.** At 1280px the header is too wide and the dark mode button is cut off. Show the full menu only from 1400px, or tighten it.
10. **Text size.** Raise all text below 13px on screen to at least 13px. Printed tables may stay smaller.
11. **Plain words.** Replace "CAC", "acquisition cost", "Customer acquisition", "Unit economics" and "hurdle" on screen, in notes and in Excel. In the README, also replace "NPV" and "Monte Carlo".
12. **Starting speed.** Do not run the risk simulation on the main thread when the app opens. Let the Web Worker do it and show "Calculating" until it is ready.
13. **Real tests.** The tests for the Basic and Advanced shares and for negative monthly results check only their own sample values, not the app. Move that logic into small functions, use them in the components, and test those functions. Add tests for items 4, 5, 6 and 7.
14. Keep one lockfile: delete `bun.lock`. Delete the old `test_engine.ts`, which the Vitest tests replace.

Finish by running `npm install`, the type check, all tests and the production build, and show me the results.
