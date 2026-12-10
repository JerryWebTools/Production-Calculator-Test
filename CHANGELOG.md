# Production Calculator TEST — Change Log

For the active candidate and open verification, see [Project Memory](PROJECT_MEMORY.md#current-decision-and-verification-status). For repeatable checks, see the [project test inventory](README.md#automated-checks).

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
