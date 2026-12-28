# Production Calculator TEST — Change Log

For the active candidate and open verification, see [Project Memory](PROJECT_MEMORY.md#current-decision-and-verification-status). For repeatable checks, see the [project test inventory](README.md#automated-checks).

## v2.6 TEST Build 73 — Phase 1 and Phase 2 release candidate

- The internal TEST discovery ID remains compatible with installed Build 72 clients. The app and its English and Spanish release notes display v2.6.
- The direct Build 72 → 73 upgrade passed locally in both languages. It replaced the offline cache, retained saved orders, drafts, settings and notes, and reopened offline. [Verification record](PROJECT_MEMORY.md#build-73-direct-upgrade-compatibility)

## v2.5 TEST Build 72 — Quick Notes refinements

- Added a folder browser and folder creation in the editor, expanded accessible color palettes and improved note menu, tag and mobile keyboard handling.
- Approved for release preparation. Bilingual Build 71 upgrade and offline checks passed; native iPhone verification is pending.

## v2.5 TEST Build 71 — Quick Notes

- Added a separate notes list and editor, local autosave, tags, folders, colors and compact formatting tools.
- Final visual refinements render accessible color swatches, use a paint-bucket background icon and align the three notes-list toolbar controls to equal heights. Both palettes toggle closed, close after a selection or outside tap, and remain usable at mobile widths.
- Preserved historical notes and checklist states. Native iPhone verification is pending.

## v2.5 TEST Build 70 — Master plan Phase 1 (F01–F08)

- Standardized line names and added the compact Back, Home, Notes and Settings bar.
- Preserve one active order when switching operations on Lines 3 and 4. Retain historical saved orders and previous draft records.
- Unified Bulk packing displays. Pack All separates full-tote capacity, the required PO partial and the available inventory balance. Bulk uses exact tote weights and rounds up only the final KG requirement. Equal-weight plans remain in ascending tote-count order and show the recommended fill.
- Seed Converter uses 2.2046 LB/KG. General and SAP conversions retain their previous factors.
- Local visual approval and native iPhone checks are pending. See [the Phase 1 verification checkpoint](PROJECT_MEMORY.md#build-69--master-plan-phase-1-local-checkpoint).

## v2.5 TEST Build 69 — Bulk Line

- Standardized the existing Bulk packing screen with bilingual order inputs, samples, Production Details, disclosures and Saved Orders.
- Total PO weight allows a calculated partial. Specific tote counts and KS/MS orders use full totes. Corn equal-weight plans reserve samples and rank alternatives by proximity to 700 KG without exceeding stock.
- Added TL and operator-approved export/domestic defaults. Parent Overpack and additional Chemical Weight policy remain pending confirmation. Local review is pending.

## v2.5 TEST Build 68 — Standalone

- Standardized the manual Standalone packing workflow with Leg's shared order, timing, results, disclosure and saved-order components.
- Pack All labels the selected treated or untreated inventory basis. Tare defaults to LB and preserves physical weight when switched.
- Fixed chemical references remain visible where applicable while recommendations follow the crop. No pea- or bean-specific rate was added.

## v2.5 TEST Build 67 — C16–C18

- Additional sample buttons reflect the editor state in English and Spanish across calculators that share the editor.
- Lines 3 and 4 preserve manually entered samples when switching operations. Line 4 also carries editable overpack.
- Chemical examples follow Quick Seed references and the selected crop. No pea- or bean-specific reference rate was added.
- Approved for TEST deployment. Native iPhone verification is pending.

## v2.5 TEST Build 66 — Desktop review corrections

- Added pre-treatment Pack All to Line 3 and Line 4 Treating Only. Packing modes show total fill weight and combine equivalent weights into one card when appropriate.
- Aligned secondary weight cards with the operation and corrected singular/plural wording. Line 3 retains a read-only Overpack field with the shared dark input treatment.
- Added crop and seed condition buttons where applicable. Placed the additional sample editor under its controls, paired chemical weight with bag tare, and moved Additional EA below the primary result on Lines 3 and 4.
- Line 3, Line 4 and Leg now show an editable chemical percentage when applicable, with the recommended rate, examples and a custom value notice. Bag tare starts and resets in LB. LB/KG buttons keep the physical weight when switching units. Saved orders retain both inputs.
- Quick Seed's packing modes also show chemical rate recommendations and custom-rate notices while keeping manual entry. Tare starts and resets in LB, switches between LB and KG without changing the calculation weight, and preserves the meaning of older saved KG entries.
- C07–C15 approved for TEST deployment. Native iPhone verification is pending.

## v2.5 TEST Build 65 — C01–C06

- Standardized the operational KG/LB factor to 2.2046 and preserved the SAP formulas.
- Aligned calculation guides and Pack All, made the Quick Seed explanations operation-specific, and added step-by-step custom sample conversions to Lines 1, 3, 4 and Leg.
- Aligned order inputs, sample controls and results. Updated the Spanish downtime wording to “Tiempo de línea detenida”.
- Local TEST candidate. Native iPhone validation and deployment are pending.

## Build 64 Phase 1 candidate — Quick Seed Calculator

- The user approved the local visual review on the Build 63 baseline. Treating Only hides chemical, tare and packing-only results and ignores stored chemical or tare. Weight-unit orders ignore stored PC. Returning to an applicable operation or unit restores the entered values.
- Restored the final total step in the Treating Only guide and aligned Quick Seed’s bilingual field names and pre-chemical results wording. Reused the existing layout, cards, navigation and manual sample entry. Formula, rounding, Pack All basis and storage behavior are preserved. [Project Memory](PROJECT_MEMORY.md#build-64-phase-1-quick-seed-candidate)

## Build 64 TEST — local candidate

- Standardized Quick Seed, Line 1, Line 3, Line 4, Leg, Quick Calculator and PO Weight Calculator through the seven approved phases.
- Build 63 upgrade smoke checks passed in English and Spanish with cache replacement, saved data and offline reopening. Native iPhone verification remains pending; the earlier Spanish offline timeout remains an observation with unconfirmed cause.

## Build 64 Phase 2 candidate — Line 1

- Line 1 uses one Saved Orders panel matching Quick Seed’s heading, count, label, device notice, and empty/list presentation. Save, open, duplicate confirmation, delete, and existing records use the original Line 1 paths.
- Line 1 keeps its approved input sequence and editable rates and samples. Pack unit and seed type groups have bilingual names, and the Breakdown includes PC only when the pack or custom samples require it. [Project Memory](PROJECT_MEMORY.md#build-64-phase-2-line-1-candidate)

## Build 64 Phase 3 candidate — Line 3

- Line 3 opens directly to one order screen with Treating Only and Treating & Packing buttons. Each operation keeps its own draft, available fields, Production Details and results. Conditional PC precedes Order EA, regular samples stay visible, and custom samples can be expanded separately.
- The primary Seed to Treat result precedes the packing targets. Saved Orders uses one panel with bilingual counts and an empty state. Existing records, recorded rates, operation-specific IDs, Pack All, and calculation disclosures retain their behavior. [Project Memory](PROJECT_MEMORY.md#build-64-phase-3-line-3-candidate)

## Build 64 Phase 4 candidate — Line 4

- Reused the approved Line 3 operation and order layout for Line 4, retaining USC-specific rates, drafts, calculations, saved records and production features.

## Build 64 Phase 5 candidate — Leg

- Applied the approved order, sample, results and Saved Orders layout to Leg while retaining its packing-specific behavior.

## Build 64 Phase 6 candidate — Quick Calculator

- Localized the converter toggle's active and inactive labels in Spanish.

## Build 64 Phase 7 candidate — PO Weight Calculator

- Localized box input, output and removal accessibility labels in Spanish.

## v2.5 TEST Build 63 — Calculation disclosures

- Kept Calculation Breakdown and How Was This Calculated? visible on Line 1, Line 3, Line 4 and Leg. Both show bilingual instructions until inputs are valid and use the current result after recovery or reopening a saved order.
- Added a required rendered Chromium regression for both disclosures. Standalone findings remain deferred.
- Verified English and Spanish offline upgrades to Build 63 from deployed Builds 61 and 62, including saved calculations and drafts. [Project Memory](PROJECT_MEMORY.md#build-63-calculation-disclosure-release)

## 2026-12-19 — v2.5 TEST Build 62 Leg release

- Integrated Leg Pack Only with the shared order, result, sample, confirmation, Pack All and saved-calculation panels. Preserved its treated and untreated packing basis, existing defaults and precision.
- Added per-order Custom Overpack, a Pack Only draft, historic input/rate restoration, and optional Production Details using the shared timing engine.
- Updated TEST version, offline cache and bilingual What’s New. [Leg audit and verification](PROJECT_MEMORY.md#build-62-leg-candidate)
- PR #24 merged at `d98520653b72b52ad8f2f9f57cc2ca5091956dbc`. CI and GitHub Pages deployment passed, and the artifact matched the approved runtime. Direct public access from Cloud and native iPhone checks remain outstanding. [PR #24](https://github.com/JerryWebTools/Production-Calculator-Test/pull/24) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/50592722697)

## 2026-12-19 — v2.5 TEST Build 61 Line 4 candidate

- Added approved USC Treat Only and Treat & Pack controls, per-order Custom Overpack, independent drafts, historical rates and timing restoration, and duplicate confirmations scoped to each operation.
- Reused the Production Details layout and timing model for both USC operations. Restored the compact secondary timing grid, corrected Spanish copy and counts, aligned the order controls, and made the shared Quick Notes launcher avoid visible controls.
- Synchronized TEST metadata, cache identifiers and bilingual What's New. [Build 61 checkpoint](PROJECT_MEMORY.md#build-61-line-4-candidate)

## 2026-12-13 — v2.5 TEST Build 60 Line 3 candidate

- Aligned Line 3 Treat Only and Treat & Pack with the approved design. Added separate drafts, operation-scoped duplicate IDs with confirmation, historical saved rates, clear weight labels and tare validation, and bilingual saved calculations and explanations. Calculation formulas, defaults, and PC basis were preserved.
- Added collapsed Production Details to both Line 3 operations using the existing timing engine. Shared Dates now expand beneath the corresponding times, and unchecked Quick Notes boxes follow the note background.
- Synchronized TEST metadata, cache markers and bilingual What's New. Local candidate pending TEST deployment approval and physical iPhone verification. [Build 60 checkpoint](PROJECT_MEMORY.md#build-60-line-3-candidate)

## 2026-12-13 — v2.5 TEST Build 59 iPhone follow-up candidate

- Backspace from a blank paragraph returns to the preceding list. Quick Notes follows the actual selection for toolbar state, supports multi-line formatting and list conversion, and keeps selections through Undo and Redo.
- Yellow highlighting uses dark text. An independent light/dark note appearance persists locally without changing the application theme or accent.
- Expanded Line 1 date fields constrain native input sizing while retaining the date picker. Updated bilingual What's New and offline cache markers. [Build 59 checkpoint](PROJECT_MEMORY.md#build-59-iphone-follow-up-candidate)

## 2026-12-13 — v2.5 TEST Build 58 Quick Notes candidate

- Fixed checklist Enter, Backspace, and toolbar exit behavior. Managed checklist boundary edits and kept caret and selection positions in Undo and Redo.
- Omitted unintended empty checklist items on save and preserved existing notes, formatting, checked states, and calculator data. Updated bilingual What’s New and cache markers.
- Existing regressions, Chromium checklist and offline checks, and the bilingual Build 57-to-58 upgrade passed locally. See reported Build 57 iPhone findings and pending device verification in the [Build 58 checkpoint](PROJECT_MEMORY.md#build-58-quick-notes-candidate).

## 2026-12-13 — v2.5 TEST Build 57 Line 1 candidate

- Matched the Custom Samples weight label and outlined value to the other fields, retaining KG as the default for new rows.
- Added compact, editable date controls and smart numeric time entry with stage placeholders, contextual AM/PM and date inference, and explicit handling for ambiguous entries. Existing elapsed-time, break, and downtime calculations are preserved.
- Updated shared Quick Notes to a full-screen local editor with formatting and persistent checklists. Preserved existing plain-text notes, the floating accent button, and calculator position.
- Updated offline cache and bilingual What's New markers. The 278 existing regression scenarios, 34 timing tests, both browser suites, and bilingual Build 56-to-57 upgrade passed locally. See the [Build 57 checkpoint](PROJECT_MEMORY.md#build-57-line-1-candidate).

## 2026-12-12 — v2.5 TEST Build 56 Line 1 candidate

- Outlined the Line 1 sample weight and set KG for new custom sample rows. Existing saved units and seed formulas are preserved.
- Added optional Line 1 Production Details with Prep, Run, Cleandown, Downtime, and Production Results. Scheduled break overlap uses unrounded timestamps, including a 30-minute lunch assumption. Added a reversible decimal-hour override and preserved Production Details with the existing draft and saved calculations.
- Added shared Quick Notes with local date and calculator context, edit and delete actions, and a privacy reminder. Notes remain independent of calculations and no data leaves the device.
- Synchronized Build 56 identifiers, offline assets, and bilingual release notes. The 278 existing calculations, 26 production timing tests, both browser suites, and the seven-accent matrix in both appearances passed locally. TEST merge and deployment require approval. See the [Build 56 checkpoint](PROJECT_MEMORY.md#build-56-line-1-candidate) and [automated checks](README.md#automated-checks).

## 2026-12-12 — v2.5 TEST Build 55 Line 1 candidate

- Saved Calculations retains complete inputs and recalculates on open. Duplicate IDs use the approved Quick Seed Replace/Cancel confirmation. Existing saved records, long IDs, and automatic names remain supported.
- Line 1 Custom Samples uses an aligned five-column row, single-line weights, and Add Sample and Agregar muestra. Spanish overpack copy uses Sobreempaque and Sobreempaque personalizado.
- Home and calculator navigation uses equal-width icon-and-label buttons. Operations is a disabled placeholder. Shared functional icons use Lucide SVGs, including the save and delete actions.
- Build markers, the offline cache, and bilingual What's New are synchronized. Local checks passed all 278 existing scenarios, two Pack All display checks, ten Overpack checks, nine syntax checks, and the expanded Saved Orders browser suite. All seven accents passed in Light and Dark, and the Build 54-to-55 PWA update preserved saved data in both languages. The user approved deployment to TEST. Build 55 physical iPhone verification remains pending.

## 2026-11-21 — Quick Seed breakdown heading visibility
- TEST-only: increased `.qsBreakHeading` font size from 14px to 17px, retaining weight, color, spacing, and formula layout. What's New Build 20 bilingual; awaiting visual approval.

## 2026-11-21 — Quick Seed breakdown Order Details expanded
- User-approved TEST-only change: Order Details in Quick Seed Calculation Breakdown now lists Overpack (%), Chemical (%), Samples (KG), and optional Bag Tare (KG), in addition to Pack Size, PC when applicable, and EA. Empty tare displays Not entered / No ingresada; explicitly entered zero remains zero. No math changes. What's New Build 19 bilingual; mobile/browser verification pending.

## 2026-11-21 — Quick Seed universal total seed label
- User approved TOTAL SEED REQUIRED / SEMILLA TOTAL REQUERIDA for Quick Seed regardless of chemical percentage (Stand Alone may pack previously treated seed). Updated Quick Seed results, breakdown and guide labels in TEST only; formulas unchanged. What's New Build 18 bilingual. Visual verification pending.

## 2026-11-21 — What's New Build 17
- TEST-only release notes updated in `app.js` to announce PO box alignment and one-decimal blur formatting, in EN/ES. New localStorage release key makes modal appear once per device for Build 17; index asset version refreshed. Browser verification pending.

## 2026-11-21 — PO box weight input alignment and formatting
- TEST only: Gross/Tare editable inputs and Net output right-aligned. Gross/Tare use text with decimal keyboard to support grouping commas, auto-format to one decimal on blur; calculation continues on input and parser accepts commas. No formula changes. Cache refreshed; mobile verification pending.

Created: 2026-11-20

## Logging rules
- Record each future code change with date, affected files, scope, reference component, tests performed, and approval status.
- Distinguish implemented, code-checked, browser-tested, and user-approved. Do not imply one means another.
- Record commits for traceability. Production promotion requires explicit user approval.




## 2026-11-21 — Quick Seed selected unit contrast
- User screenshot identified selected KS white-on-white text under Yellow accent. Added a specific yellow-only `.qsUnitButton.qsUnitActive` rule for black text on white background, leaving inactive buttons dark on gold. Refreshed CSS cache. TEST only; browser verification pending.

## 2026-11-21 — Quick Seed unit button text correction
- User screenshot confirmed Select Unit heading was already dark, but inactive MS/KG/LB buttons retained white text. Scoped dark text to yellow-accent inactive Quick Seed unit buttons; selected white button remains dark. Cache refreshed in `index.html`. TEST only; browser confirmation pending.

## 2026-11-21 — Quick Seed Yellow contrast follow-up
- Corrected remaining pale/white hard-coded Quick Seed text on yellow surfaces: Select Unit, result explanations (`qsMeaning`), optional labels, LB values, Reset, and Pack All notes/status. Kept dark input fields and non-yellow accents unchanged.
- Updated asset cache in `index.html`. CSS source reviewed; browser/mobile visual verification pending. TEST only.

## 2026-11-21 — Yellow accent foreground contrast
- User requested dark text on the brighter Yellow `#FACC15` accent because white was hard to read.
- Scoped CSS to `data-quick-accent="yellow"` for accent-filled buttons, Quick Seed, Bulk, PO Weight Calculator, and results; left dark input text and other accent colors unchanged. Updated `index.html` asset cache.
- CSS/source inspected; browser/iPhone contrast verification pending. TEST only, no formulas changed.

## 2026-11-21 — Approved Settings redesign (corrected interpretation)
- User approved visual Appearance (Light/Dark) and Accent Color swatches (seven colors), retaining existing EN/ES language and persisted selections.
- Removed mistakenly added OLED Black appearance; previously stored `oled` falls back to Dark. Changed Black **accent** from `#3f3f46` to true black `#000000`; kept Yellow `#FACC15`.
- Files: `index.html`, `styles.css`, `app.js`; no calculator formula changes. JS syntax checked; browser/mobile visual testing pending.

## 2026-11-21 — Yellow accent and OLED Black theme
- User-authorized TEST-only appearance change: Yellow accent `#b88a00` → `#FACC15` in `app.js`.
- Added `OLED Black` as a third Theme option in `index.html`, preserving existing Dark and Light; `styles.css` uses true-black `--bg:#000000` with near-black panels/inputs and neutral borders in OLED mode.
- Refreshed asset cache query. No changes to calculations or other app functionality.
- Verification: JavaScript syntax passed; source inspected for option and variables. Browser/iPhone visual and contrast testing pending user confirmation.

## 2026-11-20 — PO Spanish terminology consistency
- User requested consistent English NET / Spanish Neto throughout PO Weight Calculator.
- Corrected Spanish static labels, dynamic totals, cards, breakdown rows, messages, and screen-reader box labels in TEST. No formulas or styling changed.
- JS syntax verified; mobile visual confirmation pending.

## 2026-11-20 — PO Weight Calculator EN/ES
- Added PO-specific static labels to the existing translation dictionary, localized dynamic results, breakdown labels, box count, input placeholders and navigation title.
- Used Settings language; retained calculations and theme. Syntax checked; iPhone/browser behavior and all translation states still require user verification.
- Scope: TEST `app.js` and asset cache version in `index.html` only.

## 2026-11-20 — PO Breakdown typography refinement
- Adjusted only CSS for the seven breakdown rows: label 16–17px, KG 18–19px, LB 13px; rebalanced available horizontal space and row padding.
- Reference: user screenshot and approved Quick Seed result hierarchy. No changes to formulas, data or translations.
- Code change applied in TEST; visual verification on iPhone remains pending.

## 2026-11-20 — PO Calculation Breakdown hierarchy
- User approved design: KG prominent on each row, LB smaller underneath, seven existing breakdown concepts retained.
- Implemented in TEST in `app.js` and `styles.css`; asset version refreshed in `index.html`.
- Code structure reviewed; mobile visual confirmation still pending. No calculation formula changes.

## 2026-11-20 — Documentation baseline
- Added `DESIGN_SYSTEM.md`, `CHANGELOG.md`, `AGENTS.md` and updated `PROJECT_MEMORY.md`.
- Purpose: make existing Quick Seed Calculator visual patterns the required reference for new tools.
- Scope: documentation only. No runtime application, CSS, or formulas changed.
- Verification: compared reference selectors and Settings theme variables in current TEST source. Mobile visual approval not part of this documentation change.

## 2026-11-20 — PO Weight Calculator theme work (historical summary)
- TEST CSS updated to color the entire PO input and results panels, using Quick Seed Calculator as the reference; last style commit `43595b7`, cache-key commit `fa6e157`.
- User had repeatedly reported that earlier attempts colored only buttons or individual result elements. **Latest visual appearance remains unapproved.**
- Display rules currently implemented: one decimal, prominent KG and smaller LB, four initial rows, computed Net per box.
- Earlier PO changes include naming, PO Required label, per-box Net, layout and iOS zoom adjustments. Do not infer that all visual details were approved.
- Bulk Line remains paused; production repository unchanged by these TEST changes.

## Build 47 — TEST candidate
Line 1 only layout, overpack selection, Pack All function collision fix. Syntax and bulk regression checks passed; Chromium isolated DOM smoke test passed. Real deployment and mobile Safari not tested.

## Build 48 TEST
Compact Line 1 controls, bilingual formula, editable defaults and sample validation. Peas/Beans regular sample 5 KG provisional.

## Build 49 — corrective candidate (not approved)
- Line 1 now shares Quick Seed CSS selectors and component classes, with dedicated pack row and field labels, defaults, and disclosure markup. Local draft persistence, reset confirmation, dynamic Pack All example, version indicators and terminology corrected.
- Syntax and 11 existing Bulk integration scenarios pass. Chromium navigation blocked by environment policy; browser visual/functional validation, mobile, bilingual and offline regression remain unverified. Do not promote to production. Peas/Beans regular sample remains provisional.

## 2026-12-05 — TEST Build 50 corrective candidate
- Shared existing Quick Seed reset overlay (not browser confirm); fixed Line 1 Pack All label duplication, heading hierarchy, full pack examples, disclosure placement and custom sample panel. Preserved math and draft persistence implementation. Added Line 1 regression script.
- Validation: node syntax, 11 Bulk and 13 Line 1 mocked-DOM calculation scenarios passed. Browser blocked; no visual or end-to-end approval. Peas/Beans regular sample remains provisional. No production changes.

## TEST Build 51 candidate
- Pack All formula in Quick Seed and Line 1; Line 1 result cards and grouped breakdown.
- Line 1 saved order deletion uses shared confirmation; compact saved cards and selected translations.
- Syntax, 13 Line 1 and 11 Bulk mocked calculation scenarios pass. Browser and full visual/language regression pending.

## 2026-12-09 — Phase 2.1 automated testing infrastructure

- Extended the existing TEST workflow to run the Line 1 calculation regression and check `brain.js` and `sw.js` syntax alongside `app.js` syntax and both Bulk regressions. Build 51 and the existing test cases are preserved. Bulk development remains paused. [Workflow](.github/workflows/test-calculator.yml)
- All three syntax checks passed locally with Node.js v22.23.5. Bulk math passed 5 cases, Bulk app integration passed 11, and Line 1 passed 13, for 29 passed and 0 failed. [Test inventory](README.md#automated-checks)
- PR #13 merged at `d0e1a433facdcedf2b5a6a4fb32436306df1ec9f`. The post-merge push run passed application syntax, both Bulk scripts and the Line 1 script. Build 51 browser and device checks remain pending. [Actions run #277](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48413121510)

## 2026-12-09 — Phase 2.2 Quick Seed automated regression testing

- Added `tests/quick-seed-calculations.js` and wired it into the existing TEST workflow. It runs actual Quick Seed calculation and Pack All code with mocked controls, covering units, EA, weights, entered overpack and sample masses, results, precision, and validation. Updated the README test inventory and Project Memory. The application stays at v2.5 TEST Build 51, and Bulk development remains paused.
- In the initial local run, Node.js v22.23.5 passed all seven syntax checks. Existing regressions passed 29 scenarios. Quick Seed passed 33 of 36 and exposed three exact-boundary failures. [Calculation findings](PROJECT_MEMORY.md#phase-22-quick-seed-regression)

## 2026-12-10 — Phase 2.2 Quick Seed numerical precision correction

- Implemented the approved TEST working-tree correction in `app.js`. Quick Seed uses exact rational arithmetic from validated decimal strings for the whole-KG ceiling, Pack All sample reservation and floor, and remaining seed. Build 51 identifiers, the Quick Seed and legacy conversion factors, and the shared Pack All renderer are preserved. Bulk development remains paused.
- Preserved 36 Quick Seed scenarios and added 15 boundary cases in `tests/quick-seed-calculations.js`. Node.js v22.23.5 passed all seven syntax checks and all 80 regressions, including all 51 Quick Seed scenarios. Local headless Chromium passed those 51 scenarios against the actual page and verified BigInt support. [Test inventory](README.md#automated-checks)
- The shared formula's intermediate quotient can show `≈ 3.00 EA` immediately before the correct `2 EA` result for a very small shortfall. Local stress checks covered decimal inputs up to 100,000 digits. [Verification record](PROJECT_MEMORY.md#phase-22-quick-seed-regression)

## v2.5 TEST Build 52 release candidate

- Prepared locally on 2026-12-10 with aligned build identifiers, asset revision, service worker cache, and English and Spanish release notes for the Quick Seed precision correction.
- Corrected three boundary results. A single pack of 2,204.6226218487757 LB now requires 1,000 KG instead of 1,001 KG. A hundred packs of 0.07 KG require 7 KG instead of 8 KG. Pack All with 0.3 KG available and 0.1 KG per pack yields three full bags and zero remaining instead of two full bags and 0.100 KG remaining.
- Node.js v22.23.5 passed all 80 regressions and seven syntax checks. Local headless Chromium passed all 51 Quick Seed checks, both languages of release notes, a mobile viewport smoke check, and a loopback offline reload after explicit worker registration. The hosted update lifecycle and broader device, visual and persistence checks remain pending. [Verification record](PROJECT_MEMORY.md#build-52-release-candidate)
- Known limitation. For a slight shortfall, the shared Pack All explanation can show `≈ 3.00 EA` before the correct final `2 EA`. PR #14 merged at `118b07af88ac36e01d4b1088e889c3774d716edb`. Post-merge checks and Pages deployment passed. The user confirmed Build 52 and all three corrected scenarios on iPhone. Spanish release notes passed except for the low-contrast build identifier above the title. [Phase 2.2 checkpoint](PROJECT_MEMORY.md#build-52-release-candidate)

## 2026-12-09 — Phase 2.3 Production Lines regression testing

- Added 109 cases for Line 1, Line 3, Line 4, Legacy Line and Standalone to the existing Node.js 22 workflow, retaining the existing 80 scenarios and expectations. Cases use independently worked reference values and the actual order and Pack All code with mocked controls. [Test inventory](README.md#automated-checks)
- Node.js v22.23.5 passed eight syntax checks and all 80 existing scenarios. The new suite passed 7 approved-rule and 86 characterization checks and reproduced 16 known discrepancies in ceiling rounding, full-bag rounding, tare conversion after reset, and stale totals after invalid Extra EA. Zero unexpected failures. [Expected and actual values](SEED_CALCULATION_RULES.md#phase-23-discrepancies)
- Recorded the Phase 2.2 hosted and iPhone results. The initial Phase 2.3 change was limited to tests, workflow and documentation. The subsequent corrections were authorized after review. [Project Memory](PROJECT_MEMORY.md#phase-23-production-lines-regression)

## 2026-12-09 — Phase 2.3 production-line corrections

- Applied exact fraction arithmetic to the whole-KG ceiling and Pack All sample reservation, inventory comparison, full-bag count and remainder for Line 1, Line 3, Line 4, Legacy Line and Standalone. Preserved both conversion factors, existing line rules and Build 52 identifiers. [Before and after](SEED_CALCULATION_RULES.md#phase-23-discrepancies)
- Aligned the tare unit marker with the selector when resetting, switching modes, reopening a line or loading a saved calculation. Invalid Extra EA now clears the displayed result and Pack All while keeping the validation message. Blank Extra EA still means zero, and Line 1 still shows preliminary results for incomplete samples.
- Preserved all 189 prior scenario inputs, converted the 16 defect reproductions to corrected expectations, and added 89 scenarios. Node.js v22.23.5 passed all 278 scenarios and eight syntax checks. Chromium 156 passed checks on the local page at desktop and mobile viewport sizes. Bulk development remains paused. Independent review is pending before a new TEST release candidate. [Verification record](PROJECT_MEMORY.md#phase-23-production-lines-regression)

## v2.5 TEST Build 53 local release candidate

- Synchronized the Build 53 identifiers, HTML asset revision, service worker cache, and bilingual release notes for the four authorized production-line corrections. Preserved the 278 regression scenarios and their expectations. [Build 53 checkpoint](PROJECT_MEMORY.md#build-53-release-candidate)
- Recorded the historical operator formula and seed label evidence as a pending investigation. SAP calculation and label rounding are unconfirmed. [Calculation reference](SEED_CALCULATION_RULES.md#pending-operator-formula-and-sap-label-investigation)
- Node.js v22.23.5 passed all 278 scenarios and eight syntax checks. Chromium passed desktop and touch-mobile checks, both languages of release notes, and local HTTPS worker activation, cache replacement and offline reload and calculation. [Verification record](PROJECT_MEMORY.md#build-53-release-candidate)

## Build 53 development realignment

- Recorded TEST `main` at `2e91af6e165c6fed32db50ee559af40aa296a9c6`. The user confirmed the Build 53 iPhone update, Line 1 whole-KG rounding on iPhone, the original Pack All precision case on PC, and an additional near-boundary Pack All case on iPhone. Manual bag tare, Extra EA, and full Phase 2.3 and Line 1 approval remain pending. [Verification record](PROJECT_MEMORY.md#build-53-user-verification)
- Documented the Quick Seed reference, the section order, and the explicit visual and functional approval required before moving to the next section. Line 1 is first and Bulk remains paused. The audit identifies confirmed defects, recommendations, and decisions for user review before implementation. [Line 1 audit](LINE_1_AUDIT.md)

## Line 1 Correction 01 — Saved Orders deletion

- Moved the existing Quick Seed confirmation dialog outside the hidden Quick Seed section so Line 1 can display it. The shared dialog markup, appearance, wording, handlers, and storage remain intact.
- The new browser regression reproduced the issue before the move and passed afterwards for Line 1 and Quick Seed. Verified English and Spanish, desktop and mobile Chromium, Cancel, Escape, selected-order deletion, unrelated orders, draft and preference retention, and persistence after reload. All 278 existing scenarios and eight syntax checks passed. User review and real-device verification are pending. [Verification record](LINE_1_AUDIT.md#correction-01-status)

## Line 1 Correction 02 — Sample controls alignment

- Aligned the Overpack input, Regular Sample input, and Custom Samples button through shared grid rows. Label wrapping now leaves the controls aligned, and the button follows the reference input heights and corner radius. The existing three-column layout, editor behavior, values, defaults and calculation rules are preserved.
- Chromium passed the 1280, 390, and 440 CSS px matrix across both languages, both appearances, and all seven accents. Add/remove checks and Quick Seed comparison passed, along with all 278 regression scenarios, eight syntax checks, and the Correction 01 Saved Orders browser regression. Before-and-after screenshots were captured. Physical device and user review remain pending. [Verification record](LINE_1_AUDIT.md#correction-02-status)

## Line 1 Correction 03 — Calculation guide theme consistency

- Applied the shared Quick Seed disclosure colors and inset surface treatment to Line 1's How Was This Calculated? guide. Retained the dark formula blocks and existing typography, spacing, and behavior. The change reuses the accent and foreground tokens, including the Yellow dark foreground.
- Chromium passed collapsed and expanded checks at 1280, 390, and 440 CSS px in both languages, both appearances, and all seven accents. Quick Seed and Line 1 Calculation Breakdown matched their baselines. All 278 existing regression scenarios, eight JavaScript syntax checks, and the browser checks from Corrections 01 and 02 passed. Physical device and user review remain pending. [Verification record](LINE_1_AUDIT.md#correction-03-status)

## Correction 04 — What's New build identifier contrast

- Changed the shared dialog's build identifier to use the existing appearance foreground. Contrast measured 16.08:1 in Dark and 16.13:1 in Light for every accent. Identifier text, dialog layout, release notes, and Build 53 markers were preserved.
- Chromium passed 84 viewport, language, appearance, and accent combinations, including dismissal, reopening, and persistence after reload. All 278 existing regression scenarios, eight JavaScript syntax checks, and browser checks from Corrections 01 through 03 passed. User review and physical device verification remain pending. [Verification record](LINE_1_AUDIT.md#correction-04-status)
- Recorded the Spanish Line 1 name, overpack, and Formula Settings observations for Correction 05. [Translation observations](LINE_1_AUDIT.md#correction-05-spanish-translation-observations)

## Line 1 Correction 05 — Bilingual consistency

- Reused Quick Seed and existing app terminology for the Spanish Line 1 name, Reset, results, guide, and Saved Orders. Localized accessible input names and existing fallback messages. Language switching preserves the Line 1 mode title, order list, saved names, and calculation inputs.
- Reviewed both languages at 1280, 390, and 440 CSS px in Chromium. Quick Seed text matched the baseline. All 278 existing scenarios, eight JavaScript syntax checks, and the earlier correction browser checks passed. Recorded remaining shared Formula Settings wording proposals for user review. [Translation table and verification](LINE_1_AUDIT.md#correction-05-status)

### Correction 05 — Formula Settings translation completion

- Applied the six user-approved Spanish strings in the shared editor. English wording, dynamic values, and settings behavior were preserved. [Approved terminology](LINE_1_AUDIT.md#approved-formula-settings-translations)
- Chromium verified both languages, language switching, validation, Apply Changes and Restore Defaults, and the empty Line 1 Saved Orders placeholder. Review screenshots include both native confirmation messages. All 278 existing regression scenarios, eight JavaScript syntax checks, and browser checks from Corrections 01 through 04 passed.

### Correction 05 — Final Formula Settings terminology

- Applied the approved crop, seed type, chemical weight, and numbered line terminology to Spanish Formula Settings labels, editing status, and the Apply Changes confirmation. English text, selected values, internal keys, and settings behavior remain intact.
- All 278 regression scenarios, eight JavaScript syntax checks, and the browser checks from Corrections 01 through 05 passed.
- Recorded the native confirmations as a future design item using Reset and Saved Orders as the reference. [Formula Settings design follow-up](LINE_1_AUDIT.md#correction-08--formula-settings-confirmation-dialogs)

## 2026-12-11 — Line 1 Correction 06 Pack All display precision

- Updated the shared Pack All formatter in `app.js` and its wrapping in `styles.css`. Line 1 and Quick Seed show the approved bilingual shortfall wording using the exact weights already calculated. Bag counts, sample reservation, remaining seed, and Build 53 markers are preserved.
- Updated display coverage in `tests/line1-calculations.js` and `tests/quick-seed-calculations.js`. All 278 existing scenarios, two added display scenarios, eight syntax checks, and the Saved Orders browser regression passed. Chromium verified both calculators in both languages and appearance modes, including normal and boundary calculations and a 122-decimal-place input. Captured before-and-after screenshots. User review and physical iPhone verification are pending. [Approved wording and verification](LINE_1_AUDIT.md#correction-06--pack-all-display-precision)
- Recorded the design-first calculator workflow in `AGENTS.md` and `PROJECT_MEMORY.md`. The reviewed project records contain no scope, approval, or implementation record for Correction 07. [Correction 07 status](LINE_1_AUDIT.md#correction-07-status)

## Correction 08 — Formula Settings confirmation reference audit

- Recorded the user’s conditional design approval and audited Quick Seed Reset and Saved Orders deletion against the archived Build 30 and Build 39 implementations and merged Build 53. Chromium passed desktop and mobile English and Spanish Cancel and Confirm checks. The original approval screenshots were unavailable. Formula Settings continues to use native confirmations and implementation awaits user review. [Correction 08 audit](LINE_1_AUDIT.md#correction-08--formula-settings-confirmation-dialogs)

## 2026-12-11 — Line 1 Correction 08 Formula Settings confirmations

- Replaced the native Apply Changes and Restore Defaults prompts in the shared Formula Settings editor with a modal styled from the approved Quick Seed Reset dialog. Updated `app.js`, `index.html`, and `styles.css`. The action labels, bilingual messages, percentage validation, storage format, and calculation rules are preserved. The new modal also appears when opening the shared editor from Line 3, Line 4, Leg, or Standalone.
- Chromium verified 84 Line 1 viewport, language, appearance, and accent combinations, plus the other shared-editor entry points. Verified cancellation, exact override targeting, persistence, mobile layout, and the Quick Seed Reset baseline. All 278 existing scenarios, two Pack All display checks, eight syntax checks, and the Saved Orders browser regression passed.
- Recorded the acceptance of Correction 06 into the local Line 1 candidate, pending final physical iPhone verification. Correction 08 remains pending user review and physical iPhone verification. Build 53 identifiers are preserved. [Line 1 audit](LINE_1_AUDIT.md#correction-08--formula-settings-confirmation-dialogs)

## 2026-12-11 — Line 1 Correction 09 Saved Orders mobile overflow

- Scoped the saved-name wrapping and action widths to Line 1 in `styles.css`. Adjusted the placeholder presentation on narrow phones while retaining both strings, the 50-character limit, and the existing panel and row layout. The current Saved Orders behavior and storage are preserved. Added narrow viewport coverage to the Saved Orders browser regression.
- Chromium passed 140 configurations for placeholder fit, long-name wrapping, Open and Delete access, cancellation, and reload. All 278 existing scenarios, two Pack All display checks, eight syntax checks, and the Saved Orders browser regression passed. Captured before-and-after screenshots.
- Logged Corrections 10–14 as pending in the Line 1 audit. The previously approved Quick Seed Saved Orders design remains the reference, and the shared confirmation is unchanged. User review and physical iPhone verification remain pending. The local candidate remains unapproved for TEST deployment. [Line 1 audit](LINE_1_AUDIT.md#correction-09--saved-orders-mobile-overflow)

## 2026-12-11 — Line 1 Correction 10 per-order custom overpack

- Updated Line 1's existing Overpack message in `app.js` and scoped the warning colors in `styles.css`. The message identifies valid rates that differ from the seed preset in English and Spanish. Updated the Line 1 Calculation Guide to identify the current order's Overpack field. Defaults, Reset, saved orders, Formula Settings, calculations, and Build 53 identifiers are preserved.
- Added ten targeted message checks in `tests/line1-calculations.js`. The existing regressions, syntax checks, and Saved Orders browser suite passed. Verified warning contrast and layout in both languages, both appearances, and all seven accents, plus language switching, Reset, and order persistence. User review and physical iPhone verification remain pending. [Correction 10](LINE_1_AUDIT.md#correction-10--line-1-per-order-custom-overpack)

## 2026-12-11 — Line 1 Corrections 11–14

- Updated `styles.css` for Line 1 Custom Samples and the shared Quick Calculator. Updated `index.html` and `app.js` for shared Spanish copy, removal of Last Calculation, and the compact converter. The shared Quick Calculator keeps Undo and History and holds the keypad and toolbar fixed on converter toggle.
- Chromium checked the affected Line 1 controls and shared Quick Calculator from Line 1, Quick Seed, and Home in portrait, landscape, and desktop configurations. The shared Formula Settings dependencies are recorded and its Overpack field remains in place. Physical iPhone verification and user review remain pending. [Batch audit](LINE_1_AUDIT.md#corrections-1114--line-1-appearance-and-shared-quick-calculator)
- The complete post-batch regression run passed all 278 existing scenarios, ten overpack status checks, two Pack All display checks, eight syntax checks, and the Saved Orders browser suite.

## v2.5 TEST Build 54 local release candidate

- Prepared Line 1 Corrections 01–06 and 08–14 in the local working tree. The user accepted Corrections 11–14 into this candidate pending physical iPhone verification. Retained Formula Settings Overpack for legacy Line 1 Auto drafts and deferred a Line 1-only removal. [Release readiness](LINE_1_AUDIT.md#build-54-release-readiness)
- Synchronized the app and HTML build labels, English and Spanish release notes, version manifest, asset revision, and service worker cache. Local HTTPS Chromium passed the Build 53-to-54 update and offline Line 1 check in both languages, including cache replacement and storage preservation.
- All 278 existing regression scenarios, two Pack All display checks, ten Overpack checks, eight syntax checks, and the Saved Orders browser suite passed. The user authorized committing and deploying the candidate to TEST through the release pull request. Hosted and physical iPhone verification remain pending.
# Build 72 PR #34 CI correction

- Replaced the hardcoded Quick Notes screenshot path with the `QUICK_NOTES_SCREENSHOT_DIR` environment setting and a system temporary-directory default. This supports local review screenshots and GitHub Actions without changing application behavior or test assertions.
- Ran `tests/phase2-browser.py` locally with `/workspace/attachments/quick-notes-refinements` explicitly selected: all 12 English/Spanish, light/dark, mobile/desktop profiles passed. PR #34 hosted CI run 52158708569 passed, including the rendered Quick Notes check and cross-calculator comparison.
