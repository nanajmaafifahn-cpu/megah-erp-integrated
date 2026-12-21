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
| Replenishment below minimum | PP production request | none until the teammate's PP module is connected (`reorderCheck` in `mm-bridge.js`) |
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

## Next: PP and FI from teammates

- **PP:** replace `reorderCheck` in `mm-bridge.js` with a call to the PP API. The SOM call sites already exist (sales order confirmation, POS).
- **FI:** the FI pages here (incoming payments, journal, trial balance, AR aging) come from the SOM application. When the teammate's FI module arrives, move the menu items in `FI_ITEMS` (`App.jsx`) to their pages. SOM's invoices, payments and journals are in `state.som` (`invoices`, `payments`, `journals`).

## Production Planning (temporary, until the teammate PP module arrives)

The original PP pages (Stock Replenishment, Work Orders/SPK) run inside the SOM application again, like FI. When PP completes a production request, the server receives it into MM as a new FG lot in GUDANG_UTAMA (movement GR_FG, MM SPK record COMPLETED), and its pcs become sellable serials in SOM. The supervisor sees the PP pages read-only. When the teammate PP module arrives, it replaces these pages.
