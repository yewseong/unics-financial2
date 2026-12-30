# UNICSMED Viability Simulator

A financial viability simulation dashboard for UNICSMED's **Wound Care On Demand** clinical service platform.

---

## 1. Cost Model & Engine Features (Prompt 5 Specification)

- **Two Clinical Provider Types**:
  - **Full-time providers**: Handle daytime office-hours visits (e.g. 60% of volume). Supported as either revenue-share or salaried with travel pay and statutory on-costs (EPF, SOCSO, EIS).
  - **Part-time nurses**: Handle evening and weekend after-hours visits. Paid per visit.
- **Doctor Visits**:
  - Specific visit allocation for patients requiring attending doctor care after hours.
  - Dedicated doctor visit fee, platform commission, and minimum doctor pay threshold.
- **Bootstrap Core Team Costs**:
  - Stepped monthly pay for core founders/team in Years 1 through 5 (`teamY1` to `teamY5`), loaded with employer statutory contributions.
  - Extra operational staff hired incrementally as visit thresholds are crossed (`visitsPerHire`, `hirePay`, `firstHireMonth`).
  - Office costs deferred until physical expansion month (`officeStartMonth`).
- **Seven Viability Tests**:
  1. *Each visit makes money*: Kept per visit (`unit.contribution - payrollPerVisit > 0`).
  2. *Patient value ≥ 3× marketing*: Lifetime margin covers acquisition costs.
  3. *Monthly break-even within 36 months*: Sustained monthly operating profitability.
  4. *Funding covers deepest point*: Committed capital pool covers maximum cumulative cash deficit.
  5. *Beats required annual return*: Discounted 5-year cash flows yield NPV ≥ RM0.
  6. *Providers earn enough to stay*: Competitive take-home for nurses and doctors.
  7. *Full-time earnings realistic by Month 12*: Target income achieved or salaried.
- **Monte Carlo Risk Simulation**:
  - 2,000-run simulation with triangular parameter distributions and shared core-team pay scaling factor.
- **Interactive Waterfall & Workload Tables**:
  - One-visit cash waterfall reconciling patient billings to net platform contribution.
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
- **Exchange Rate**: Converted from USD to Malaysian Ringgit via `usdRate` (default 4.45 RM/USD).

---

## 3. Deploying the Simulator

### Option A: Deploy on Render

#### As a Static Site (Fastest & Simplest)
1. In the Render Dashboard, click **New +** > **Static Site**.
2. Connect your Git repository.
3. Configure settings:
   - **Build Command**: `npm run build`
   - **Publish Directory**: `dist`
4. Click **Create Static Site**.

#### As a Node.js Web Service (Full-Stack)
1. In the Render Dashboard, click **New +** > **Web Service**.
2. Connect your Git repository.
3. Configure settings:
   - **Runtime**: `Node`
   - **Build Command**: `npm run build`
   - **Start Command**: `npm run start` (or `node server.ts`)
   - **Environment Variables**: Add any secrets or port bindings (`PORT=3000`).
4. Click **Create Web Service**.

---

### Option B: Deploy on Cloudflare Pages

1. In the Cloudflare Dashboard, navigate to **Workers & Pages** > **Create application** > **Pages** > **Connect to Git**.
2. Select your repository.
3. Configure the build settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Build Output Directory**: `dist`
   - **Root Directory**: `/` (or leave blank)
4. Click **Save and Deploy**. Cloudflare edge nodes will build and distribute the app globally.

---

## 4. Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run automated engine verification tests
npx tsx test_engine.ts

# Production build
npm run build
```
