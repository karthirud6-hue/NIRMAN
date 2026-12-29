# NIRMAN — Construction Business Management System
### Enterprise Civil Engineering, Multi-Project Control & Financial Management Suite for Indian Construction Companies

NIRMAN is a full-stack, production-oriented Construction Business Management System engineered specifically for Indian builders, civil engineering contractors, project managers, and site supervisors.

Unlike static demo prototypes, NIRMAN is backed by a relational database schema, deterministic Indian Standard civil engineering calculations (IS 456, IS 1200, CPWD), biometric-grade duplicate attendance prevention, audited stock movements, and strict multi-project data isolation.

---

## 🏗️ 1. Architecture Overview

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS + Lucide Icons + Recharts
  - **Design System**: Deep navy (`#0B1120`, `#0F172A`), clean slate surfaces, vibrant construction amber/orange (`#F97316`, `#EA580C`), emerald accents for positive variance, and crisp typography with *Outfit* and *Plus Jakarta Sans*.
  - **Localization**: All currency formatted in Indian Lakhs/Crores (`₹ 12,50,000`), Indian dates (`DD/MM/YYYY`), and standard Indian civil units (Bags, Tonnes, Brass, Cft, Sq.Ft, Rft, Nos).
- **Backend**: Python 3.13+ FastAPI RESTful API with Pydantic v2 data validation schemas.
- **Database**: SQLite with foreign key enforcement and indexed queries (zero-config local persistence), seamlessly portable to PostgreSQL for production.
- **Document Engine**: Python ReportLab PDF generator rendering professional A4 print-ready civil quotations, work orders, payment vouchers, and inspection certificates with authorized signatory fields.
- **AI Civil Assistant**: Database-backed reasoning engine that queries live project transactions with zero hallucinations, paired with optional Google Gemini / OpenAI external integration.

---

## 👥 2. Role-Based Access Control (RBAC)

The backend enforces separation of duties across 4 key roles:
1. **Business Owner / CEO (`owner`)**:
   - Complete portfolio visibility, budget approvals, user management, and purchase authorization.
2. **Project Manager / Engineer (`engineer`)**:
   - Manage assigned construction sites, create estimates, verify site measurements, and prepare documents.
3. **Site Supervisor (`supervisor`)**:
   - Mobile-optimized daily site reporting screen (large touch buttons for weather, worker count, work done, equipment hours, material consumption, and safety observations).
4. **Accounts / Office Staff (`accounts`)**:
   - Supplier bills, direct expense vouchers, client tax invoicing, payment receipts, and outstanding ledgers.

---

## 🏢 3. Multi-Project Management & Strict Isolation

Each construction project functions as an independent workspace with its own:
- Material estimates and Bill of Quantities (BOQ).
- Inventory, Goods Receipt Notes (GRN), and site consumption issues.
- Labour attendance muster roll, overtime, advances, and wage settlements.
- Direct site expenses, client invoices, and payment receipts.
- Construction stages (Planning, Foundation, RCC Structural Framing, Masonry, Plastering, Finishing, Handover).
- Official documents and municipal statutory approval tracking (Commencement Certificates, Fire NOCs).

### Acceptance Criteria Passed:
- **Building A — Shivalik Heights** (G+2 Villa, Budget ₹65,00,000, Nerul, Navi Mumbai) and **Building B — Green Valley Villa** (Duplex, Budget ₹42,00,000, Kharghar) maintain completely isolated financial ledgers.
- The **Combined Business Portfolio** dashboard aggregates portfolio health without cross-contaminating transactions.

---

## 🧮 4. Civil Engineering Calculation Engine

Formulas adhere to Indian Standards:
1. **RCC Concrete Mix (IS 456)**:
   - Dry Volume Factor: $1.54 \times \text{Wet Volume}$
   - Mix Proportions: M15 (1:2:4), M20 (1:1.5:3), M25 (1:1:2), M30 (1:0.8:1.6)
   - Computes Cement in Bags (50kg @ 1440 kg/m³ density), Sand in Cft & Brass (1 Brass = 100 Cu.Ft), Coarse Aggregates (20mm/10mm), and Rebar Steel.
2. **Brickwork Masonry**:
   - Standard Modular Bricks: 500 bricks per Cum.
   - Mortar 1:4 and 1:6 ratios with opening deductions.
3. **Plastering**:
   - 12mm internal / 20mm external two-coat plaster with dry volume joint-filling factor.
4. **Bar Bending Schedule (BBS)**:
   - Weight formula: $W = \frac{D^2}{162.2} \times L$ (kg/meter where $D$ is rebar diameter in mm).
5. **Labour Net Wage Formula**:
   $$\text{Net Payable} = \text{Regular Wages} + \text{Overtime} + \text{Allowances} - \text{Deductions} - \text{Advances}$$
6. **Audited Inventory Stock Formula**:
   $$\text{Closing Stock} = \text{Opening} + \text{GRN Receipts} + \text{Transfers In} - \text{Site Issues} - \text{Transfers Out} - \text{Losses} + \text{Returns}$$

---

## 🚀 5. Installation & Setup

### Prerequisites
- Python 3.11+ (Python 3.13 tested)
- Node.js 18+ and npm

### Step 1: Install Backend Dependencies
```bash
py -3.13 -m pip install -r backend/requirements.txt
```

### Step 2: Initialize Database and Sample Data
```bash
py -3.13 -m backend.seed.seed_data
```

### Step 3: Install Frontend Dependencies
```bash
cd frontend
npm install
```

### Step 4: Run the Application

**Start the Backend Server (Port 8000):**
```bash
py -3.13 -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

**Start the Frontend Dev Server (Port 5173):**
```bash
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173
```

Open your browser at `http://127.0.0.1:5173/`.

---

## 🔑 6. Default User Accounts (Development & Evaluation)

| Role | Email | Password |
|---|---|---|
| **Business Owner / CEO** | `owner@shreeramconstructions.in` | your `DEMO_USER_PASSWORD` |
| **Project Manager / Engineer** | `engineer@shreeramconstructions.in` | your `DEMO_USER_PASSWORD` |
| **Site Supervisor** | `supervisor@shreeramconstructions.in` | your `DEMO_USER_PASSWORD` |
| **Accounts / Office Staff** | `accounts@shreeramconstructions.in` | your `DEMO_USER_PASSWORD` |

*(Use the Quick RBAC Role switcher in the bottom of the sidebar to immediately test permissions for each persona).*

---

## 🧪 7. Running Automated Test Suite

```bash
py -3.13 -m unittest backend/tests/test_calculations_and_isolation.py
```

Test coverage includes:
- M20 RCC concrete quantity calculations
- 9-inch brickwork masonry calculations
- IS standard rebar weight formulas
- Labour payroll & overtime net pay calculations
- Multi-project strict data isolation between Building A and Building B

---

## 🛡️ 8. Production Deployment & Security

1. **Environment Variables**: Copy `.env.example` to `.env` and set a strong `SECRET_KEY` and your own `DEMO_USER_PASSWORD` (required before the first run, which creates the demo users). Never commit `.env`.
2. **PostgreSQL**: In production, change `DATABASE_URL` to point to a managed PostgreSQL cluster.
3. **Backup Instructions**:
   - For SQLite: Copy `backend/construction.db` to encrypted offsite backup daily.
   - For PostgreSQL: Execute `pg_dump -Fc -U nirman_user nirman_construction_db > backup_$(date +%F).dump`.
