# StockSave AI (frontend prototype)

AI-powered inventory intelligence for FMCG distributors and retailers in Bangladesh. It finds stock that will expire before it can sell, estimates the loss in BDT, and recommends how to recover value.

Supports UN SDG 12.3 (reducing food loss along supply chains).

## Status
Round 1 prototype. Runs entirely in the browser on sample data. The Django REST + PostgreSQL backend is planned and not yet built.

## Features
- Prediction Center: 7/15/30-day demand forecasts with ranges, expiry-loss predictions (expected unsold units, chance, loss in BDT) and forecast accuracy measured on a 14-day holdout against a simple baseline
- Dashboard with exposure, expired loss and recovered value kept as separate numbers
- Batch-wise inventory with risk levels (sales velocity x days to expiry, FEFO allocation)
- Rule-based recommendations (discount, bundle, supplier return, prioritise), each with a reason
- What-If Simulator: compare discount levels and see the projected financial outcome
- Stock Redistribution: transfer plans from the warehouse to outlets with spare demand (sample outlet data)
- AI Assistant: English and Bangla questions answered from live inventory data (keyword-based, no LLM yet)
- CSV import with column mapping and row validation
- Loss Center: expiry, expired, slow-moving/dead stock, overstock, damaged stock and stock discrepancies, ranked by exposure weighted for urgency
- Action Center: assign, set deadlines, record outcomes (confirmation before writing to the ledger)
- Supplier claim documents (English and Bangla template, printable)
- Recovery Ledger: prevented losses, supplier credit, write-offs and unresolved risk kept separate
- Sales that deduct from the earliest-expiring batch first

## Run
```
npm install
npm run dev
```
Build: `npm run build`. Deploy: import the repo in Vercel (framework preset: Vite).

## AI disclosure
Claude (Anthropic) was used to help plan the architecture and generate code. The recommendation engine, simulator, redistribution planner and chat assistant are rule-based and make no external AI API calls. An LLM service layer is planned for a later version.

## License
MIT
