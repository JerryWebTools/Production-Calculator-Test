# Production Calculator TEST

This repository is the TEST workspace for the browser-based seed production calculators. This revision is **v2.5 TEST Build 63**. The published version is identified by the TEST site’s version file. [Source version](version.json) · [Published version](https://jerrywebtools.github.io/Production-Calculator-Test/version.json) · [Build 63 checkpoint](PROJECT_MEMORY.md#build-63-calculation-disclosure-release)

## Documentation index

| Document | Use it for |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Development workflow, scope and approval gates, verification, and release controls |
| [PROJECT_MEMORY.md](PROJECT_MEMORY.md#current-decision-and-verification-status) | Current decision status, open work, and historical approvals |
| [SEED_CALCULATION_RULES.md](SEED_CALCULATION_RULES.md) | Operational quantities, calculation conventions, and unresolved discrepancies |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Approved Quick Seed visual reference, theme rules, and visual acceptance |
| [BUILD_61_PLAN.md](BUILD_61_PLAN.md) | Line 4 USC audit, approved decisions and Build 60 visual corrections |
| [LINE_1_AUDIT.md](LINE_1_AUDIT.md) | Line 1 findings, corrections, and Build 54 readiness |
| [CHANGELOG.md](CHANGELOG.md) | Dated implementation, verification, and approval records |

The static app starts in [index.html](index.html), with calculator logic in [app.js](app.js) and shared styling in [styles.css](styles.css). [sw.js](sw.js) and [manifest.webmanifest](manifest.webmanifest) support the offline and install flows.

## Development sequence

Use the centralized [UI standard](DESIGN_SYSTEM.md), including Quick Seed and the approved shared components. Complete Line 1, Line 3, Line 4, Leg, then Standalone, one calculator at a time. Obtain explicit user approval of appearance and behavior before advancing. Leg Pack Only is the current integration. Bulk Line remains paused. [Approval process](PROJECT_MEMORY.md#development-sequence-and-approval)

## Automated checks

Run these commands from the repository root with Node.js 22. GitHub Actions runs all listed checks on pushes to `main`, on pull requests, and when triggered manually. [Workflow](.github/workflows/test-calculator.yml)

| Check | Coverage | In CI |
| --- | --- | --- |
| `node --check app.js` | Application JavaScript syntax | Yes |
| `node --check brain.js` | Arcade JavaScript syntax | Yes |
| `node --check icons.js` | Shared Lucide SVG registry syntax | Yes |
| `node --check production-details.js` and `node --check quick-notes.js` | Build 56 feature script syntax | Yes |
| `node tests/production-details.js` | Line 1 production time, scheduled break overlap, downtime, and manual override rules | Yes |
| `node --check sw.js` | Service worker JavaScript syntax | Yes |
| `node tests/bulk-regression.js` | Five representative Bulk math cases in a standalone formula implementation | Yes |
| `node tests/bulk-app-integration.js` | Eleven Bulk scenarios using extracted app logic and mocked controls | Yes |
| `node tests/line1-calculations.js` | Thirteen calculation scenarios, two Pack All display checks, and ten Overpack status checks | Yes |
| `node tests/quick-seed-calculations.js` | Fifty-one Quick Seed scenarios using actual app calculation and formatting code with mocked controls | Yes |
| `node tests/production-line-calculations.js` | 198 production-line scenarios for Line 1, Line 3, Line 4, Legacy Line and Standalone using actual calculation and input handlers with mocked controls | Added for Phase 2.3 |
| `python tests/production-details-browser.py --only disclosures` | Rendered Calculation Breakdown and guide lifecycle on Line 1, Line 3, Line 4 and Leg in English and Spanish | Yes |
| `python tests/phase2-browser.py` | Rendered Quick Notes list/editor, legacy content, colors, toolbar sizing, folders, autosave and offline reopening in English and Spanish | Yes |

Run `python tests/saved-order-confirmation.py` for the local Saved Orders browser regression. It uses Python Playwright and Chromium, serves the checkout on loopback, and exercises both calculators in English and Spanish at desktop and mobile sizes. It also checks Line 1 input restoration, case-insensitive duplicate confirmation, legacy records, long identifiers, and automatic identifiers at 320 px. Use `--chromium` to supply a browser path and `--screenshots` to save optional review images. [Browser test](tests/saved-order-confirmation.py)

Run `python tests/production-details-browser.py --chromium /usr/bin/chromium` to check the layout matrix, persistent-profile offline reopen, saved records, numeric time entry, rich Quick Notes and checklist editing, and the bilingual offline upgrades to Build 63 from the deployed Build 61 and Build 62 revisions in Git. Use `--only line3` or `--only line4` for the operation-specific matrix and lifecycle checks, including drafts, saved records, timing, confirmations and offline behavior. Use `--only leg` for both Leg seed conditions and the corresponding layout and lifecycle checks. For the checklist regression alone, use `--only checklist` or `--webkit` with Playwright WebKit installed. Use `--only formatting` for toolbar, list conversion, note appearance and contrast coverage. This suite uses Playwright and OpenSSL for local HTTPS. Use `--screenshots PATH` for review captures.

Phase 2.1 passed all three application syntax checks and all 29 reported regression scenarios locally with Node.js 22. GitHub Actions also passed the post-merge push run for PR #13 at `d0e1a433facdcedf2b5a6a4fb32436306df1ec9f`. Scenario counts include overlapping Bulk cases. [Actions run #277](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48413121510)

Phase 2.2 covers KG/LB conversion, KS/MS and PC, EA, net and fill weights, whole-KG totals, overpack, samples, Pack All, and input validation. Quick Seed uses manually entered overpack and one combined sample weight, so the suite exercises customary and custom values through those fields. The script reports approved-rule and Build 51 characterization cases separately and exits with a failure when any case fails.

Quick Seed uses exact rational arithmetic from the entered decimals for the whole-KG total, Pack All sample reservation, full-bag count, and remaining seed. All 36 original scenarios were preserved and 15 boundary scenarios were added. With Node.js v22.23.5, Quick Seed passed 51, the existing suites passed 29, and all seven JavaScript files passed syntax checks. [Calculation findings](PROJECT_MEMORY.md#phase-22-quick-seed-regression)

Phase 2.3 preserves all 189 scenarios from the initial review. The 16 defect reproductions now assert the authorized corrected results using their original inputs. Another 89 cases cover exact ceiling and Pack All boundaries, legacy exponent inputs, sample reservation, tare reset and saved-load flows, and invalid Extra EA recovery. Node.js v22.23.5 passed all eight syntax checks and all 278 scenarios, including all 51 Quick Seed and 16 Bulk scenarios with their original expectations. [Corrections and coverage](SEED_CALCULATION_RULES.md#phase-23-discrepancies)

The Node calculation checks use mocked controls and provide no measured line or branch coverage. The Phase 2.2 checkpoint records the local Chromium checks, post-merge CI and Pages deployment, and the user's iPhone results. Broader visual and language coverage, persistence, the hosted offline/update lifecycle, and treated-material verification remain open. PO Weight and most converter behavior remain outside automated regression coverage. [Pending verification](PROJECT_MEMORY.md#pending-verification)

## Historical operator QA and release notes

### v2.5 TEST Build 10

TEST-only: display fixes following 7/9 Build 9 operator tests. Production v2.4 is untouched.

- White high-contrast active-panel border when Accent Color is Black or Gray.
- Responsive main display measures the actual rendered digits on the device, starting large and shrinking to fit.
- Both Converter ON (70% panel) and OFF (full-width panel) are supported.
- Quick Converter input/output sizing uses actual available space; remeasure on resize.
- No production formulas or percent calculation logic changed.

#### Operator QA
1. Choose Black, then Gray in Settings: selected panel must have a white border; other accent colors keep their original selection border.
2. Converter OFF: enter 1400 (large), then 123456789.12345 (progressively smaller; all digits visible).
3. Converter ON: enter 123456789.12345 in the main panel (all digits visible); also test left panel.
4. Switch ON/OFF and rotate phone; font should grow/shrink with available width.
5. Regression: 50 + 10% = 55; 1400 − (250 LB → KG) = 1286.60; Use Result, History and Undo still work.

### TEST Build 11 (development branch)
- Independent Quick Seed Calculator with editable Overpack, Chemical Weight, Samples, and Bag Tare.
- Seed to Treat excludes chemical weight and tare; chemical changes Fill Weight only; tare changes Gross Bag Weight only.
- Live Calculation Breakdown and How Was This Calculated? with KG 3 decimals and LB 2 decimals.
- Production line explanation weights use KG 3 decimals and LB 2 decimals; no changes to existing production calculations.
