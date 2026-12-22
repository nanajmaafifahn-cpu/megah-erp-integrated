# Production Planning (PP)

Production Planning module for PT Megah Abadi, built on the business process blueprint (scope: Sales Order Integration, Material Requirements Planning, Capacity Planning, Production Scheduling, Production Order Management). Log in as `produksi` / `123` (role Production / PPIC). Other roles see the pages read-only.

## Pages

| T-code | Page | What it does |
|---|---|---|
| MD01 / MD04 | MRP Run & Results | Runs MRP: net requirement per FG = forecast (PIR) + minimum stock − available stock − open supply. Creates planned orders (backward scheduled from the requirement date) and, after BOM explosion with scrap %, purchase requisitions for components that MM stock and open POs do not cover. A requisition can be sent to MM, which creates an open MM purchase order. |
| MD61 | Demand Management | Forecast as planned independent requirements (per product and month) and a requirements overview per product: available, reserved by sales orders, open SO lines, forecast, minimum stock, open supply. |
| CS03 | Bill of Materials | Weight-based BOM per finished good: MM components (gold, silver, stones, clasps, rhodium) in the MM base unit, scrap % (planned shrinkage), status Final / Sample. Editable by PPIC. |
| CA03 / CR03 | Routings & Work Centers | Work centers (molding/wax, casting, finishing, stone setting, polishing/plating, QC) with hours, parallel units and weekly capacity; routing templates per product family with setup and run times. |
| CM01 | Capacity Planning | Load vs capacity per work center for the next 6 weeks, overload highlighted. "Level capacity" moves the lowest-priority planned / created orders out of overloaded weeks. |
| CM25 | Production Scheduling | Planned and open orders by priority with a 4-week Gantt per operation; change priority or start date to reschedule (working days Mon–Sat). |
| CO01 / CO02 / CO11N | Production Orders | Digital SPK. CRTD → release (missing-parts check against MM stock, SPK created in MM) → warehouse goods issue in MM MIGO → confirmation per operation (good qty, rework, weight in / out, shrinkage, time) → goods receipt FG into MM → TECO. Print SPK. |
| MD04 / CO03 | Stock Replenishment, Work Orders (SPK) | The original SOM replenishment pages, kept. |

## Data

Stored in the shared database with the SOM data (`state.som.pp`):

- master data: `wcs` (work centers), `routings`, `boms`;
- transactions: `pirs` (forecast), `plos` (planned orders), `preqs` (purchase requisitions), `orders` (production orders with operations, confirmations, components and goods receipt), `mrp` (last MRP run).

Sample values (standard times, capacities, BOM quantities, forecast) are assumptions for the prototype and should be confirmed with production.

## Integration with MM and SOM (server: `backend/controllers/somController.js`)

- `bookPlanning`: released production order → MM SPK (`mock_spk_orders`, OPEN); requisition sent to MM → MM purchase order (`mock_purchase_orders`, OPEN, vendor of the last PO for that material).
- `bookProduction`: goods receipt of a production order → new MM FG lot in GUDANG_UTAMA, movement GR_FG with the weighed grams and the shrinkage, SPK COMPLETED; the pcs become SOM serials.
- PP reads MM through the existing API: `/api/transactions/references` (stock, POs, SPKs) and `/api/movements?movement_type=GI_SPK` (materials issued to each SPK).

## Process rules (aligned with the group's To-Be SOM process)

- **Trigger from SOM:** when a confirmed sales order drops a product below its minimum stock, SOM creates a production request automatically (`reorderCheck`). Issuing the SPK for that request now creates a PP production order (routing, BOM, scheduling) linked to the request, and **Run MRP** turns every open request into a firm planned order with priority 1. The goods receipt of the order completes the same request, so SOM and MM see one document chain: request → planned order → production order (SPK) → GR_FG lot.
- **Shrinkage control:** each confirmation compares weight in and weight out. Above the tolerance per operation (default 1.5 %, editable on the Routings page; an assumption to be confirmed with the company) the order goes **on hold**: no further confirmation or goods receipt until a supervisor (`sup`) opens the order and clicks **Approve shrinkage**.
- **Final QC and rework:** at the Quality Control operation the operator enters the pcs that passed and the pcs that failed. Failed pcs, with their share of the weight, go to a rework order (`SPK-RW-…`, finishing → polishing → QC again, no new material); the passed pcs continue to the goods receipt.

## Demo flow

1. `produksi`: MRP Run & Results → **Run MRP** → planned orders (and requisitions when MM stock is short).
2. Convert a planned order → Production Orders → open it → **Release**: the SPK appears in MM.
3. `gudang`: MIGO → Goods Issue to SPK → choose the `SPK-PP-…` and scan the raw-material lot.
4. `produksi`: open the order → **Confirm** each operation (weights and shrinkage). If the shrinkage is above tolerance, sign in as the supervisor and **Approve shrinkage**. At QC enter passed and failed pcs (failed pcs get a rework order) → **Goods receipt FG into MM** → **TECO**.
5. The new FG lot is in MM (MMBE / LT01 / MB51 movement GR_FG) and the pcs can be sold in SOM.
