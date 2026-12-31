# Catalog expansion and data stewardship

Reviewed 2026-12-31. PumpPicker stores independent engineering facts, not copies of catalog PDFs or product photographs. Public accessibility does not establish permission to republish a manufacturer's document or extract an entire proprietary database. These observations are not legal advice; obtain written authorization for restricted sources and large-scale vendor catalog integrations.

## Included numerical performance tables

The new snapshot adds **123** configurations to the original 71 detailed curves (194 total), in addition to 27,988 DOE BEP-only records. All new head-flow values are extracted from manufacturer numerical tables; no new graph digitization or inferred curves.

| Source | Configurations | Location | Notes |
|---|---:|---|---|
| [Pedrollo F 60 Hz](https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/F_EN-datasheet_60Hz.pdf) | 69 | PDF pp. 3–14, independent cross-check p. 2 | 63 three-phase, 6 single-phase; 3450 rpm; material, motor, voltage, limits |
| [Pedrollo 2CP 60 Hz](https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/2CP_EN-datasheet_60Hz.pdf) | 9 | pp. 2–3 | Two impellers; motor, electrical, material, limits |
| [Pedrollo 2-5CR 60 Hz](https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/2-5CR_EN-datasheet_60Hz.pdf) | 14 | p. 2 | Seven hydraulic types, single/three-phase variants |
| [Pedrollo 6SR 60 Hz](https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/6SR_EN-datasheet_60Hz.pdf) | 31 | pp. 2–4 | Stage counts, motor, voltage, submersible only; verify immersion/cooling/fit |

Pedrollo's public product PDF paths were accessible by ordinary GET, and its main-site robots rules do not prohibit that path. No explicit open-data license was found for the public product tables; only independently structured factual numerical values and necessary identifiers are included, not PDF pages, plots, images or narrative content. Separate Spring of Data service terms restrict redistribution, so that service was not used. Graph-only efficiency, shaft load, NPSH and impeller trim stay unknown in the new records. The number in a family designation is not used as an actual trimmed diameter. Actual rpm stays unknown where not specified; frequency is not automatically converted to rpm. Shutoff is stored separately from the positive-flow interpolation range. Operating and preferred range limits remain unknown unless explicitly published.

## Restricted or unresolved sources

| Source investigated | Finding |
|---|---|
| Goulds/Xylem e-SH, e-SV, A-C1500 supplied brochures | [Xylem website terms](https://prod.xylem.com/en-us/support/terms-and-conditions/) restrict public redistribution; obtain written permission or authorized data exports. |
| EBARA Spain 3-series 60 Hz databook | PDF printed p. 204 offers 32 numerical hydraulic rows, but [Iberian legal notice](https://www.ebara.es/wp-content/uploads/2015/03/Aviso_legal_EPISA.pdf) restricts database/content reuse. EBARA Americas [terms](https://www.pumpsebara.com/terms/) also restrict republication/derivatives. Do not assume regional CDX and US 2CDXU are interchangeable. |
| Grundfos, Wilo, KSB, Flowserve, Sulzer | Selection and engineering export tools exist; unrestricted public hydraulic catalog API/reuse permission not established. [Flowserve terms](https://www.flowserve.com/terms-conditions/) restrict automated extraction and public posting. Do not probe undocumented endpoints. |
| [Cascade documented API](https://cascadepump.app/llms.txt) | Existing on-demand read-only selection preserved; per-result XLSX vendor performance sheets linked. Bowl-only, not bulk redistributable assembled-pump curves. |
| [TU Darmstadt pump test instances/catalogs, DOI 10.48328/tudatalib-833](https://doi.org/10.48328/tudatalib-833) | CC BY 4.0. Owner supplied the three CSVs, documentation and two example systems. Documentation confirms anonymous manufacturers; the three files list 63 chemical, 200 booster and 6 test-rig types. Chemical prices are 2019 German estimates, booster prices are 2018 German net prices, rig prices are 2018/2019 with additional scaled research costs. Regression power is electrical input, not shaft power. Not eligible for purchasable pump selection or current USD budgets; potentially useful for separate research benchmarks only. The dataset remains outside the live recommendation catalog. |

## Pricing

33 individually observed source listings are in `reviewed-offers.json`. This includes USD listings from US Pump Parts and National Supply Network, Colombian COP listings with EBARA order codes, one PEN retail listing and MXN quote-only list references. Prices are in original currencies, not FX-converted or presented as US landed costs. In-stock status is not presumed. These are **unmatched leads**, not confirmed prices for bundled hydraulic configurations. Exact manufacturer part/trim, electrical specification, motor inclusion, condition, region and availability must be reconciled; the existing strict USD budget therefore has zero eligible published exact-match offers in this snapshot. This is deliberate, not a missing-price bug. The budget controls are hidden until at least one eligible verified-match USD offer is in the loaded catalog, and are restored automatically on importing compatible priced records.

- US Pump Parts [terms](https://uspumpparts.com/terms-and-conditions/) and National Supply Network [sales terms](https://www.nationalsupplynetwork.com/terms-conditions-national-supply-network.aspx): no explicit ban found on an individual factual price citation, but no bulk extraction or replication authorized. Use source links, no product descriptions/images copied.
- [Grainger](https://www.grainger.com/content/mc/policies/terms-of-access), [SupplyHouse](https://www.supplyhouse.com/terms), [National Pump Supply](https://www.nationalpumpsupply.com/terms-of-agreement), Winschel and PumpCatalog terms restrict data extraction or public redistribution: excluded.
- AutoSolar Peru, Audocol Colombia and Bombas y Sistemas Vega Mexico: isolated factual price/reference observations with product links, not scraped inventories. Quotes and non-USD prices never enter the USD budget. Recheck source before use.

## Repeatable update workflow

1. Obtain a legally accessible numerical catalog or written permission; record source URL, page/table, retrieval date, method and reuse basis. Save PDF locally (do not commit source PDF).
2. Run the appropriate extractor. These scripts check row/column alignment, counts, published units and F summary ranges, and fail on unexpected PDF layout. Install PyMuPDF and Poppler's pdftotext. For other numerical tables, manually review exact configurations, then normalize a verified CSV using `normalize-performance.mjs`. It requires explicit units, rejects missing required cells/invalid quantities, preserves nulls and never synthesizes a curve.
3. Record each distributor offer separately with the exact manufacturer part number, source link, retrieval date, published/estimate/quote classification, price/currency (null price for quotation), condition, availability, scope, included equipment, configuration-match evidence and reuse status. Do not use scraped or access-restricted catalogs. Use `reviewed-offers.json` as a reference.
4. Run the following offline workflow (supply your locally obtained files, not a scraped or copyrighted document bundle):

```sh
python extract-pedrollo-f.py F.pdf f.json YYYY-MM-DD
python extract-pedrollo-multistage.py 2CP 2CP.pdf 2cp.json YYYY-MM-DD
python extract-pedrollo-multistage.py 2-5CR 2-5CR.pdf cr.json YYYY-MM-DD
python extract-pedrollo-multistage.py 6SR 6SR.pdf 6sr.json YYYY-MM-DD
node update-catalog.mjs generated-data.js f.json 2cp.json cr.json 6sr.json reviewed-offers.json
npm test
npm run build
```

The builder validates records, deduplicates same documented configuration (independent of source URL), keeps distinct trims/speeds/phases, preserves alternatives and detects conflicting common points rather than inventing a blended curve. Offers are identified per seller/product/condition/scope/currency; latest dated observation supersedes earlier one and different sellers remain separate. Attach only an unambiguous, evidence-reviewed exact part/configuration match; otherwise preserve the listing as an unmatched lead. Raw legacy `price` values and quote estimates never satisfy a budget; only verified-match, published, new complete-pump USD observations can be selected (not out-of-stock or discontinued). An offer is a dated public observation, not a guaranteed delivered quote or engineering approval. For local imports, use the same schema; an operator must independently verify evidence. Re-run before a purchase decision, not on an unattended scraping schedule.
