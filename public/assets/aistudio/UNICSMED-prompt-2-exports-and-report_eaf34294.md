# UNICSMED viability simulator: add exports, client report and actual results

This continues the UNICSMED viability simulator already built in this project. Keep all existing features and design.

Add these to the simulator without changing `src/engine.ts` or any result:

- **Download Excel**: an .xlsx file with four sheets: Summary, Assumptions, Monthly figures and Five-year result.
- **Download PDF report**: two or three A4 pages for UNICSMED's directors, with the verdict, cash chart, six tests, top five profit drivers, funding needed, odds, key assumptions and the open legal questions. Date it and name the scenario.
- **Source of each assumption**: let the user mark every input as "Estimate", "Quote received" or "Pilot result" and add a short note. Show how many are still estimates beside the verdict, and include the marks in both exports.
- **Actual results**: let the user enter actual new patients, visits, active nurses and monthly result for each month since launch. Plot them against the plan and flag any metric more than 20% behind.

Run all the engine tests again and show me that they still pass.
