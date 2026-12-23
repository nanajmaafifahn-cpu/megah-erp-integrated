# SOM ↔ MM integration

## Rule

No feature of either module is removed or added. The MM pages are the teammate's code, unchanged. SOM is the original application (`megah-erp`), with all its pages, documents, roles and checks.

The teammate's partial port of SOM (`frontend/src/modules/sales`, `backend/controllers/salesController.js`) is replaced by the original SOM.

Two things leave SOM in this version, because they belong to modules owned by teammates:

- the old MM pages of `megah-erp` (stock report, serial trace, products, locations, procurement);
- the PP pages (stock replenishment, work orders).

## What changed to connect the modules

| Area | Original SOM (`megah-erp`) | Integrated |
|---|---|---|
| Data storage | browser localStorage | shared backend `/api/som`, same database as MM |
| FG products | SOM product master | MM material master, category FG (`material_code`, name, karat, making fee, minimum stock) |
| FG stock | SOM serials | MM lots. Every pcs of an FG lot is one SOM serial `LOT/nn`, with the lot's average weight per pcs |
| Stock locations | warehouse + one display per branch | MM locations: `GUDANG_UTAMA` → WFG, `CABANG_MARKETING` → MKT (all branches' POS), `PRODUKSI_SPK` → PRD (not for sale) |
| Reservation (SO confirmed) | serial Reserved | serial Reserved; the lot gets `reserved_pcs` |
| Goods issue (DO picking → PGI, or POS) | serial Sold | serial Sold; MM lot −1 pcs and its grams, movement **SALES_OUT** (shown in MB51 as "Terjual") |
| Return on credit memo | serial back in stock | lot +1 pcs, movement **SALES_RETURN** |
| Replenishment below minimum | PP production request | PP module: MRP plans below-minimum and forecast requirements (see `docs/production-planning.md`) |
| Login | SOM login page | ERP shell login (React). The shell passes the SOM role |

`sales-deduct` from the teammate's API is not called. SOM books the same movement type (`SALES_OUT`) at goods issue, so the delivery, picking and goods issue steps stay in place.

## Files

- `frontend/public/som/js/integration/mm-bridge.js` — SOM side:
  - load/save through the API;
  - embedded mode;
  - stock helpers;
  - placeholder for PP.
- `backend/controllers/somController.js` — server side:
  - mirrors the MM FG lots into SOM serials;
  - books SALES_OUT / SALES_RETURN;
  - flags reservations;
  - rejects stale saves (HTTP 409).
- `database/store.js`:
  - PostgreSQL storage (`DATABASE_URL`), with the JSON file as fallback;
  - SOM product range added as MM FG materials with opening lots;
  - SOM users (`supervisor`, `finance`).
  - Demo accounts, one per module: `gudang` (MM, all MM menus), `sales` (SOM), `produksi` (PP: the original Production Planning pages plus an MM view), `finance` (FI), `supervisor` (sees every module and approves). The MM `admin` account still signs in when typed, but has no demo button.
- `frontend/src/modules/som/SomFrame.jsx`, `frontend/src/App.jsx` — SOM and FI menus in the shell. Each item opens the matching SOM page.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/som/state` | SOM data with the FG serials re-synced from MM (`som: null` before the first run) |
| POST | `/api/som/init` | first run: store the SOM starting data |
| PUT | `/api/som/state` | save `{rev, som}`. Goods issues and returns are booked on the MM lots in the same transaction |
| POST | `/api/som/reset` | reset the shared database (MM seed). SOM then rebuilds its starting data |

## Next: FI from a teammate

- **PP:** done, see the Production Planning section below.
- **FI:** the FI pages here (incoming payments, journal, trial balance, AR aging) come from the SOM application. When the teammate's FI module arrives, move the menu items in `FI_ITEMS` (`App.jsx`) to their pages. SOM's invoices, payments and journals are in `state.som` (`invoices`, `payments`, `journals`).

## Production Planning

The PP module runs inside the SOM application (`frontend/public/som/js/modules/pp`), like FI, and stores its data in `state.som.pp`. It is connected to MM in both directions:

- **PP → MM:** releasing a production order creates its SPK in MM (`mock_spk_orders`, status OPEN), so the warehouse issues raw materials to it in MIGO. A purchase requisition from MRP that PPIC sends to MM becomes an open MM purchase order (goods receipt in MIGO).
- **MM → PP:** MRP and the missing-parts check read the MM raw-material stock and open purchase orders; the production order shows the goods issues (GI_SPK) booked on its SPK.
- **PP → MM → SOM:** the goods receipt of a production order is booked as a new FG lot in GUDANG_UTAMA (movement GR_FG, with the weighed output and the shrinkage), the SPK is set to COMPLETED, and the pcs become sellable serials in SOM.

Details: [production-planning.md](production-planning.md).

## Procurement module (added next to the other modules; Financial Accounting stays)

- Source: the teammate's `erp-procurement` app (repo `megah-erp-procurement`), kept feature-for-feature.
- Backend: `procurement/app` (FastAPI, unchanged) runs as the Vercel Python function `api/proc.py`, under `/api/proc/...`
  (mapped back to the module's own `/api/...` paths). Its tables live in the Postgres schema `procurement`.
- Frontend: `frontend/src/modules/procurement` (the module's pages, drawn with the integrated design through the
  `.proc-module` classes in `index.css`); `ProcurementWorkspace.tsx` replaces the module's own header and sidebar.
- Sign-in: the integrated account `procurement` (and the supervisor) opens the Procurement menu; inside, the module's
  own users sign in (akbarfrimasr, lano, bagas, arindo, ...). Admin adds users and sets their access in USR01.
  The sidebar then lists only the pages that user may open.
- T-codes: the module's MD01 (Master Data) is `PMD01` in the sidebar, because MD01 is the PP MRP run;
  the launchpad is `PROC`. MR02/MR03, PR02/PR03 and PO02/PO03 still work in the search box.
- Local run: `uvicorn api.proc:app --port 8001` from the repo root (Vite proxies `/api/proc` there).
- Not yet linked: PP MRP shortages -> procurement PR, and procurement goods receipts -> MM stock.
