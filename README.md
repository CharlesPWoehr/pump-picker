# PumpPicker

**A source-traceable, two-tier centrifugal pump screening and comparison tool.** Define the required flow and head, or calculate the duty from reservoir pressures, elevations and pipe losses. Compare catalog configurations without treating missing data as proof of suitability.

Open `index.html` in a modern browser. The application is static, requires no account or paid service, and runs the hydraulic engine locally. The optional Cascade lookup uses its public documented API over HTTPS.

## Data coverage (December 31, 2026)

| Source | Coverage | What the tool can responsibly determine |
|---|---:|---|
| U.S. Department of Energy General Pumps CCMS export | 27,988 named records, across 73 brand labels | Preliminary BEP proximity search only |
| Pedrollo F4 60 Hz | 42 pump configurations | Published multi-point H–Q and motor nameplate; eight configurations also have approximate NPSH/shaft-power readings from published plots |
| EBARA CDX / 2CDX 60 Hz | 29 phase-specific configurations | Tabulated multi-point H–Q, motor rating, voltage and temperature limits; no invented efficiency or NPSH values |
| Cascade Pump documented public API | 177 catalog models observed during API checks | Live bowl-duty selection data; not full assembled performance |

The provided DOE export had 27,991 data rows; three with unnamed `/` brand labels were excluded. The remaining 27,988 normalized records are distinct under the retained fields. 18,793 have an optional manufacturer-reported pump efficiency at BEP. This field is displayed separately from the **Pump Energy Index (PEI)**. Neither is extrapolated into a duty-point efficiency or electricity estimate. These are certification records, not independently verified stock or quotations. The detailed catalog is limited to the supplied sources.

### Two-tier workflow

1. **Catalog discovery (Tier 1).** Search all valid DOE records by a configurable flow/head proximity window around each published best-efficiency point. The distance score is `hypot(log(Q_BEP/Q_required), log(H_BEP/H_required))`, not a prediction of performance. A close BEP is only a lead; the source records do not determine operating feasibility. An exclusion from this window does not prove unsuitability. Optional BEP efficiency, speed, impeller diameter, configuration and PEI are preserved, not used as duty-point performance. 
2. **Engineering screen (Tier 2).** Evaluate actual manufacturer H–Q points at required flow with bounded piecewise-linear interpolation; do not extrapolate. When a full system curve is available, estimate its stable intersection with the pump curve and show the difference from requested duty. Reject known head, fluid, pressure, electrical, temperature, AOR, NPSH and motor failures. Keep missing engineering checks visible and classify incomplete candidates as conditional. Rank known estimates by the selected objective; absent data is not a zero cost or an infinite margin.
3. **Optional live manufacturer screening.** For a documented large-flow vertical bowl application, enter column/head/elbow losses and bowl-specific NPSHa separately. Send only numeric duty data to Cascade. Echo validation, requested units, result-level flow, physical consistency, motor reserve and NPSH margin are checked. The response is never turned into a fabricated multi-point curve. Data remains in a dedicated bowl-results section because bowl power and head are not directly comparable to assembled pump duty. Vendor workbook downloads are linked.
4. **Procurement verification.** A result is a screening candidate, not a final purchase recommendation. Get the manufacturer's exact curve, actual installed system, regional motor and materials, pressure, temperature, transient and reliability limits, availability, price and guaranteed performance before ordering.

## Recommendation display

The main card shows eight design-duty metrics, with pump efficiency distinct from electricity cost. Values from approximate plots are labeled as estimates; purchase price is unknown unless source-listed. BEP proximity is shown only for an explicitly supplied, compatible manufacturer BEP flow, or the live vendor's bowl BEP data. It is never inferred from a DOE lead or the shape of a head curve. Official manufacturer series images are linked (not copied) beside the matching Pedrollo F4, EBARA CDX(L), and EBARA 2CDX(L) models. They are representative series imagery, not verified exact installed configurations. Clicking an image opens its manufacturer product page. Other configurations without corresponding verified imagery show no substitute image. The assessment explanation uses the existing ranking results and prioritization rules; the hydraulic and ranking engine is unchanged. The performance graph distinguishes required duty, pump head at design flow, and a predicted **unthrottled** operating point only when the existing engine finds a unique stable pump/system intersection. A single entered duty point or bowl API response is insufficient to calculate that operating point.

## Database filters

The main workspace filters the local catalog before hydraulic screening by multi-select source pump family and brand checkboxes, and optional maximum purchase price in USD. End-suction variants share one broad category; other supplier-defined families retain their source labels. Selections are OR within each checkbox group and AND across groups; leaving a group unchecked includes every value. Brand labels are matched case-insensitively rather than guessing parent companies. Filter counts are catalog records, not necessarily unique saleable pumps. Budget controls automatically appear only when the loaded catalog includes a verified eligible USD offer; clearing or resetting to an unpriced catalog hides and clears the controls. A selected budget is strict by default; records without a verified-match published new complete-pump USD offer are excluded. The built-in catalog contains separate source-listed pricing observations, but none is a verified exact hydraulic match eligible for the USD budget. See [DATA-SOURCES.md](DATA-SOURCES.md). Check **Include unpriced pumps when using a budget** to see those candidates with an explicit budget-unverified warning. No prices are inferred from efficiency, size, or operating cost. Imported manufacturer JSON may contain evidence-backed `offers` with exact manufacturer part identity; raw legacy `price` is unverified and cannot satisfy the strict budget. Confirm actual quotation, regional configuration, delivery and installation separately. The live Cascade lookup respects the selected brand and pump family and cannot verify a purchase budget without a manufacturer price.

## Engineering model

All internal quantities use SI (flow m³/h, length/head m, pressure kPa absolute, density kg/m³, dynamic viscosity cP, power kW). Duty-point input supports US gpm and feet. For two large liquid reservoirs:

- TDH = elevation rise + (destination absolute pressure − source absolute pressure)/(rho g) + suction and discharge pipe losses + entered additional loss at design flow.
- Darcy–Weisbach loss = (f L/D + sum K) v²/(2g); laminar f = 64/Re, turbulent Swamee–Jain approximation, transitional blend explicitly reported as uncertain. Extra entered losses vary with Q²; the actual process device may not follow that relationship.
- NPSHa = (source absolute pressure − vapor pressure)/(rho g) + source level above pump − suction loss. System fluid properties must be entered consistently; defaults describe approximately 20 °C water. Source pressure cannot be at or below vapor pressure.
- Required hydraulic power = rho g Q H. When a source provides fractional pump efficiency at the duty, shaft load = hydraulic power/efficiency. When source provides shaft load at a defined reference liquid density, scale power by the density ratio within the supported fluid scope; no viscosity or speed correction is invented.
- Motor reserve is an entered screening margin. Check duty-point shaft load and separately verify maximum load across the allowable range. NPSHa must exceed both the user-set multiplier of NPSHr and the additive margin. These are screening inputs, **not** universal Hydraulic Institute recommendations.
- Modeled electrical use = shaft power/motor efficiency; annual cost = kW × hours × electricity tariff. Throttled duty uses actual pump head, not minimum system head. Optional purchase/maintenance fields yield an undiscounted cost estimate, not a full installed life-cycle estimate.
- Maximum casing pressure is checked at duty and estimated at static shutoff only when all required data are supplied. Water hammer, abnormal conditions and mechanical limits require separate engineering.
- Curves are treated as fixed published configurations. The engine does not infer trim, affinity scaling, regulatory compliance, chemical compatibility, solids/multiphase behavior, transient operation, positive displacement operation, or parallel/series arrangements.

### Data sources

The December 31 expanded snapshot adds 123 numerical curves (194 detailed configurations total) and 33 separately stored distributor observations pending exact matches. Reproducible extraction scripts, source/reuse findings, pricing refresh instructions and limitations are in [DATA-SOURCES.md](DATA-SOURCES.md).

- [DOE CCMS General Pumps](https://www.regulations.doe.gov/certification-data/CCMS-4-Pumps_-_General_Pumps.html) — owner-supplied public CSV downloaded December 31, 2026. See `normalize-doe.mjs`. The website is normally updated periodically; refresh with a new export, not fabricated records.
- [Pedrollo F4 60 Hz datasheet](https://www.pedrollo.com/wp-content/uploads/schede-tecniche/EN/F4_EN-datasheet_60Hz.pdf) — numerical data tables on pages 3–12, units verified against primary l/min columns. Eight graph-based records use approximate readings of NPSH and P2 plots on pages 3 and 5 (clearly labeled). Conservative screening allowances of 0.4 m NPSH and 8% shaft load are not guaranteed graph error bounds. Remaining curves do not contain NPSHr or efficiency if not transcribed.
- [EBARA CDX/2CDX 60 Hz catalogue](https://www.ebara.com/content/dam/ebara/local-sites/ebco/common/product-detail/spanish/pdf/catalogo-comercial-2CDXL.pdf), pages 5 and 10; technical conditions pages 3 and 8. Older regional document is still linked by a manufacturer [CDX product page](https://www.ebara.com/ebco/co-es/productos/bomba-centrifuga-cdx/) and [2CDX product page](https://ebara.com/eusa/uy-es/productos/2cdxl/). Confirm model/voltage suitability in your location; these are not a claim of US in-stock inventory.
- [Cascade public API guide](https://cascadepump.app/llms.txt) and [models endpoint](https://cascadepump.app/api/public/models). Manufacturer explicitly offers unauthenticated read-only requests. On December 31, 2026, the catalog endpoint returned 177 models; selection requests for 11,500 gpm/45 ft and 10,000 gpm/30 ft returned different correct echoed duties and data. HTTP responses allowed cross-origin GET. The live action is user-initiated; no API key, bulk crawling or background polling. API terms describe preliminary bowl selection only. The fixture in tests is a recorded non-default API response, not used for live fallback.
- Further sources: [Flowserve Affinity](https://www.flowserve.com/support/tools/online-tools/affinity-pump-selection-tool/), [Sulzer Select](https://www.sulzer.com/en/shared/services/sulzer-select-online-pump-configuration-tool), [Grundfos Product Center guidance](https://www.grundfos.com/solutions/support/select-configure-tendering) and the [Grundfos API developer portal](https://apiexplorer.grundfos.com/apis). These offer selection tools/catalog documents; no equivalent publicly documented, unauthenticated hydraulic selection API with verified response and reuse terms was established for these providers in this investigation. No reverse-engineered endpoints used.
- [Hydraulic Institute NPSH/POR/AOR explanation](https://www.pumps.org/2022/03/21/reliability-basics-understanding-npsh-por-and-aor/), [U.S. DOE pumping system sourcebook](https://www.energy.gov/sites/prod/files/2014/05/f16/pump.pdf).

### Importing additional data

In **Catalog & sources**, import a DOE CSV or manufacturer JSON. For DOE, export the General Pumps table and convert an Excel export to CSV if needed; the importer checks the real field headings. To rebuild the bundled snapshot, run:

```bash
node normalize-doe.mjs path/to/DOE_General_Pumps.csv
npm run build
```

Normalize only public data you are authorized to use. The DOE file is user-supplied and the repository includes the selected normalized factual fields, not any credentials or private information. It is possible to import full curve records locally from your own authorized data, with source attribution. Imports remain in memory for the browser session.

JSON uses an array of records (or `{"pumps":[...]}`). Required for each curve configuration: `kind:"curve", manufacturer, model, source` (HTTP(S) URL), `curve` strictly increasing in `q`. Each point requires `q` (m³/h) and `h` (m); optional `npsh` (m), `shaftKw` (kW), `eff` (fraction 0–1). Use only points from the same exact speed/trim/test liquid. Missing values should be omitted or null, never filled from one BEP. Other fields used when available:

- `family, sourceDate, sourceNote, region, rpm, hz, phase, voltages` (array of nominal V)
- `fluid: "clean-water" | "custom"`, `fluidName` (exact custom liquid designation), `referenceDensity` (kg/m³), `referenceViscosity` (cP), `maxViscosityCP`, `maxSolidsMm`
- `minTempC, maxTempC, minAmbientC, maxAmbientC, casing, impeller, wettedMaterials` (semicolon/comma-separated declared materials), `maxGaugeBar, shutoffH`
- `motorKw, motorEfficiency` (fraction), `peakShaftKw` (true max within supplied allowable range at reference density), `bepQ, porMinQ, porMaxQ, aorMinQ, aorMaxQ`
- `partNumber, provenance, offers` (see [data update workflow](DATA-SOURCES.md)); legacy unverified `price` is not used for budget filtering; `annualMaintenance` (USD), `graphRead` boolean, `npshAllowanceM, powerAllowanceFraction` if applicable.

The template downloadable from the UI is a field guide with no sample fake real pump, not an importable populated catalog.

## Development and verification

```bash
npm test       # Node's built-in test runner
npm run build  # rebuild self-contained index.html
```

No installed dependencies. The test suite checks unit conversion, Darcy friction, hydraulic power, pressure and elevation head, NPSH margin, bounds, physical data handling, no extrapolation, BEP-vs-curve separation, catalog import, ranking, motor checks, stable intersection, and Cascade response validation. A synthetic fixture is used **only in an isolated unit test** and is never in the catalog. The recorded Cascade API fixture is for regression testing only, never used to substitute when the live service fails.

**Limitations:** PumpPicker is an engineering portfolio prototype and preliminary screening aid. It does not represent a validated commercial selection package or guarantee final equipment suitability. The result covers only loaded sources and the modeled operating conditions. The code, checks, and provenance are inspectable so a user can independently verify conclusions.

## Typography

The standalone interface embeds Barlow Condensed and Carlito WOFF fonts, distributed under the SIL Open Font License. The accompanying copyright notices and licenses are in `FONT-LICENSES.txt`.
