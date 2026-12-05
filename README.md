# StockSave AI (frontend prototype)

AI-powered inventory loss intelligence for FMCG distributors and retailers in Bangladesh. It finds stock that will not sell before it expires, estimates the loss in BDT, recommends corrective actions and records the real outcomes.

Supports UN SDG 12.3 (reducing food loss along supply chains).

## Status
Round 1 prototype. Everything runs in the browser on sample data and resets on refresh. The Django REST + PostgreSQL backend is planned and not yet built.

## Features
- Dashboard: exposure, expired loss, recovered value, demand forecast, priority actions, risk distribution, alerts
- Inventory with batches, editable rows and product photos; CSV import with column mapping and validation
- Loss Center: expiry, expired, slow-moving, dead stock, overstock, damaged stock and stock discrepancies
- Recommendations, What-If Simulator and Stock Redistribution, each showing the numbers behind the advice
- Action Center: suggested actions, assignees, deadlines and confirmed outcomes
- Supplier claim documents (English and Bangla template, printable)
- Recovery Ledger: prevented losses, supplier credit, write-offs and unresolved risk kept separate
- AI Assistant answering English and Bangla questions from live data
- Settings, light/dark theme

## How it works
Risk per batch uses FEFO allocation of expected demand (sales velocity x days to expiry). Exposure is the at-risk quantity at purchase cost. Estimated exposure, actual write-offs and recovered value are never mixed. The demand forecast is a weekly-pattern projection of sample sales, not a trained model.

## Run
```
npm install
npm run dev
```
Build: `npm run build`. Deploy: import the repo in Vercel (framework preset: Vite).

## AI disclosure
Claude (Anthropic) was used to help plan the architecture and generate code. The recommendation engine, simulator, redistribution planner, forecast and chat assistant are rule-based and make no external AI API calls. An LLM layer is planned.

## License
MIT
