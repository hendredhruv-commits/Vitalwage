# VITALWAGE

**Save Businesses. Secure Salaries.**

AI-powered Business Recovery, Salary Protection, and Financial Forecasting Platform for Manufacturing Industries.

---

## Overview

VITALWAGE connects business financial recovery, manufacturing production planning, workforce simulations, and employee salary transparency inside one unified web application with three role-based portals:

1. **CEO / Top-Level Management Portal** — Company-wide cash flow, Smart Salary Protection calculator, 30/15/7-day Payroll Risk Alerts, AI Business Recovery Plan & Action Tracker, Production-Aware Salary Protection, Monthly Payroll Comparison, Workforce & Authorized Salary Revisions, Financial Future & What-If Simulator (6-month forecasting + AI Financial Consultant), Directives, Announcements, Grievances, and Audit Logs.
2. **Middle-Level Management Portal** — Department-scoped employees, payroll completion, production & inventory management, recovery action progress, CEO directives acknowledgement, proposals/reports, department announcements, and employee grievance response/escalation.
3. **Employee / Worker Portal** — Mobile-friendly, strictly self-scoped view of personal salary breakdown (paid, pending, arrears, verified expected date), salary revision history, payment history, official announcements, grievance submission & tracking, and an AI Salary Assistant.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (with Light / Dark ThemeProvider), React Router, Recharts, Lucide React.
- **Backend / API Layer**: Express (`server.ts`) hosting Vite dev middleware / production static assets and server-side Gemini AI proxy routes (`/api/ai/analyze`, `/api/health`).
- **AI**: Google Gemini API (`@google/genai`, `gemini-4-hydrogen`) executed strictly server-side over deterministic engine outputs.
- **Data Architecture**: Unified repository architecture with **Local Demo Mode** pre-seeded for **Shree Industries Pvt. Ltd.** (100 employees, ₹7,00,000 monthly payroll, 10,000 unit capacity, 6,000 confirmed demand, ₹5,00,000 cash, ₹3,00,000 open receivables), structured for Cloud Firestore + Firebase Auth persistence.

---

## Local Setup & Commands

```bash
npm install
npm run dev      # Starts Express + Vite server on port 3000
npm run build    # Production bundle
npm run lint     # TypeScript typecheck
npx tsx src/engines/__tests__/verifyEngines.ts  # Deterministic engine tests
```

### Environment Variables

Configure server-side secrets (never exposed to browser bundles):

- `GEMINI_API_KEY`: Google Gemini API key for live AI recovery plans, CEO Financial Consultant, alert explanations, and employee salary Q&A. If omitted, all deterministic financial modules remain fully functional with a clear notice.

---

## Demo Accounts (Shree Industries Pvt. Ltd.)

All demo accounts use clearly labelled sample data (no real credentials or personal information):

- **CEO**: `rajesh.kulkarni@shreeindustries.demo` — Rajesh Kulkarni (Managing Director & CEO)
- **Production Manager**: `vikram.deshmukh@shreeindustries.demo` — Vikram Deshmukh
- **Finance Manager**: `priya.nair@shreeindustries.demo` — Priya Nair
- **HR Manager**: `sandeep.joshi@shreeindustries.demo` — Sandeep Joshi
- **Employee (Partially Paid Example)**: `ramesh.patil@shreeindustries.demo` — Ramesh Patil (Senior CNC Operator, ₹20,000/mo · ₹12,000 Paid · ₹8,000 Pending)

---

## Decision-Support Disclaimer

VITALWAGE is an analytical decision-support platform. It cannot guarantee salary disbursements, prevent bankruptcy, or legally determine insolvency. All salary revisions and recovery actions require formal management approval and are recorded in audit logs.
