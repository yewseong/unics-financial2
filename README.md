# UNICSMED Viability Simulator

A financial viability simulation dashboard for UNICSMED's **Wound Care On Demand** clinical service platform.

---

## 1. Cost Model & Engine Features (Prompt 7 Specification)

- **Two Clinical Provider Types**:
  - **Full-time providers**: Handle daytime office-hours visits (e.g. 60% of volume). Supported as either revenue-share or salaried with travel pay and statutory on-costs (EPF, SOCSO, EIS).
  - **Part-time nurses & doctors**: Work after office hours only. Nurses handle wound visits; doctors take doctor visits.
- **Patient Acquisition & Marketing**:
  - Patient marketing budget divided by cost per conversion (`patientCost`) plus unpaid/organic word-of-mouth patients (`freePatientsPerMonth`) up to demand ceiling `maxPatients`.
- **Nurse Recruitment & Tiered Affiliate Partners**:
  - **Direct recruitment**: Budget divided by cost per recruited nurse (`nurseCost`) plus onboarding costs per recruit (`nurseOnboardingCost`).
  - **Tiered affiliate partner programme**:
    - Bronze tier (`tier1Pct`, default 10%) up to `tier2From` bookings.
    - Silver tier (`tier2Pct`, default 15%) from `tier2From` to `tier3From` bookings.
    - Gold tier (`tier3Pct`, default 20%) starting from `tier3From` bookings.
    - Commission applied to partner-sourced nurses' bookings, calculated on choice of:
      0 = Booking fee (`bookingFee`)
      1 = Visit fee (`visitFee`)
      2 = Admin charge (`bookingFee - paymentFee - travelPay`)
- **Bootstrap Core Team Costs (Years 1–2)**:
  - Stepped monthly pay for core founders/team in Years 1 through 5 (`teamY1` to `teamY5`), loaded with employer statutory contributions (`epfSocsoPct`).
  - Extra operational staff hired incrementally only starting from month 25 (`firstHireMonth = 25`, `visitsPerHire`, `hirePay`).
  - Office rental and utilities deferred until expansion in month 25 (`officeStartMonth = 25`).
- **Configurable Booking Fee**:
  - `bookingFee` (base RM50) is fully user-configurable, removing hardcoded calculations across the simulator.
- **Eight Viability Tests**:
  1. *Each visit makes money*: Kept per visit (`unit.contribution - payrollPerVisit - affiliatePerVisit > 0`).
  2. *Patient value ≥ 3× marketing*: Lifetime margin covers the cost to find each patient (`patientValue >= 3 * patientCost`).
  3. *Monthly break-even within 36 months*: Sustained monthly operating profitability.
  4. *Funding covers deepest point*: Committed capital pool covers maximum cumulative cash deficit.
  5. *Beats required annual return*: Discounted 5-year cash flows yield positive discounted value ≥ RM0.
  6. *Providers earn enough to stay*: Competitive take-home for nurses and doctors.
  7. *Full-time earnings realistic by Month 12*: Target income achieved or salaried.
  8. *Demand can be served*: Lost visits do not exceed 5% of cumulative demand (`lostPct <= 5%`).
- **Dedicated Recruitment Tab**:
  - Part 1: Patient spend sensitivity bars (0.5×, 1×, 1.5×, 2×, 3× marketing spend vs patient visits and net margin).
  - Part 2: Partner tier earnings table showing Bronze, Silver, and Gold rates, monthly bookings, and affiliate earnings.
  - Part 3: Partners vs direct recruitment comparison (onboarding vs commission cost per recruit).
  - Part 4: Monthly recruitment snapshot table across milestones (M3, 6, 12, 24, 36, 60).
- **Risk Simulation (2,000 runs)**:
  - 2,000-run simulation with triangular parameter distributions and shared core-team pay scaling factor.
- **Waterfall & Workload Tables**:
  - One-visit cash waterfall reconciling patient billings to net platform contribution after partner commission.
  - Provider capacity and booking utilization table (*"Is there enough work for each kind of provider?"*).
  - Multi-tab Excel workbook export and 3-page A4 Board Memorandum PDF export.

---

## 2. Infrastructure Hosting Cost Calculations

The simulation engine models monthly hosting bills based on published vendor pricing (30 Dec 2026):

### Cloudflare Architecture (`useCloudflare: true`)
- **Requests & CPU**: Assumes 500 requests of 10 ms CPU execution per patient visit.
- **Base Plan**: Workers Paid plan ($5/mo) including 10M requests and 30M CPU-ms.
- **Usage Overages**:
  - Over 10M requests: $0.30 per million requests.
  - Over 30M CPU-ms: $0.02 per million CPU-ms.
- **Photo Storage (R2)**: $0.0185/GB-month for storage exceeding the free 10 GB tier.
- **Additional Software**: Fixed allowance for clinical software tools (`otherSoftwareUsd`).

### Render Architecture (`useCloudflare: false`)
- **Tier 1 (< 500 visits/month)**:
  - Pro Workspace: $25/mo
  - 1 Web Service (1 vCPU, 2 GB RAM): $25/mo
  - Managed PostgreSQL (0.5 vCPU, 1 GB RAM): $19/mo
  - *Subtotal*: $69/mo
- **Tier 2 (500 – 1,999 visits/month)**:
  - Pro Workspace: $25/mo
  - 2 Web Services (redundant web nodes): $50/mo
  - Managed PostgreSQL (1 vCPU, 4 GB RAM): $55/mo
  - Redis Key-Value Store (256 MB): $10/mo
  - *Subtotal*: $140/mo
- **Tier 3 (≥ 2,000 visits/month)**:
  - Pro Workspace: $25/mo
  - 2 Web Services (2 vCPU, 4 GB RAM each): $170/mo
  - Managed PostgreSQL (2 vCPU, 8 GB RAM): $100/mo
  - Redis Key-Value Store (1 GB): $20/mo
  - *Subtotal*: $315/mo
- **Photo Storage**: Stored on Cloudflare R2 ($0.0185/GB over 10 GB).
- **Exchange Rate**: Converted from USD to Malaysian Ringgit via `usdRate` (default 4.16 RM/USD).

---

## 3. Deploying the Simulator

### Option A: Deploy on Render (Static Site)

1. In the **Render Dashboard**, click **New +** > **Static Site**.
2. Connect your Git repository.
3. Configure the build parameters:
   - **Name**: `unicsmed-simulator`
   - **Branch**: `main` (or default branch)
   - **Build Command**: `npm run build`
   - **Publish Directory**: `dist`
4. Configure SPA client routing:
   - Under **Redirects/Rewrites**, add a rewrite rule:
     - **Source**: `/*`
     - **Destination**: `/index.html`
     - **Action**: `Rewrite`
5. Click **Create Static Site**.

### Option B: Deploy on Cloudflare Pages

1. In the **Cloudflare Dashboard**, navigate to **Workers & Pages** > **Create application** > **Pages** > **Connect to Git**.
2. Select your repository.
3. Configure the build settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Build Output Directory**: `dist`
   - **Root Directory**: `/` (or leave blank)
4. Enable Single Page Application (SPA) routing:
   - Cloudflare Pages serves `dist/index.html` automatically for unmatched paths.
5. In your Firebase Console, navigate to **Authentication** > **Settings** > **Authorized domains** and add your Cloudflare custom domain (e.g., `simulator.unicsmed.com` or `*.pages.dev`).
6. Click **Save and Deploy**. Cloudflare edge nodes will distribute the app globally with ultra-low latency.

---

## 4. Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run automated tests
npm test

# Production build
npm run build
```
