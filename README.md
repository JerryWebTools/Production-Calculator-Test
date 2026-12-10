# Production Calculator TEST

This repository is the TEST workspace for the browser-based seed production calculators. The current candidate is **v2.5 TEST Build 52**, pending review and release authorization. The machine-readable build ID and local verification are recorded in [version.json](version.json) and the [release history](CHANGELOG.md#v25-test-build-52-release-candidate).

## Documentation index

| Document | Use it for |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Development workflow, scope and approval gates, verification, and release controls |
| [PROJECT_MEMORY.md](PROJECT_MEMORY.md#current-decision-and-verification-status) | Current decision status, open work, and historical approvals |
| [SEED_CALCULATION_RULES.md](SEED_CALCULATION_RULES.md) | Operational quantities, calculation conventions, and unresolved discrepancies |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Approved Quick Seed visual reference, theme rules, and visual acceptance |
| [CHANGELOG.md](CHANGELOG.md) | Dated implementation, verification, and approval records |

The static app starts in [index.html](index.html), with calculator logic in [app.js](app.js) and shared styling in [styles.css](styles.css). [sw.js](sw.js) and [manifest.webmanifest](manifest.webmanifest) support the offline and install flows.

## Automated checks

Run these commands from the repository root with Node.js 22. GitHub Actions runs all listed checks on pushes to `main`, on pull requests, and when triggered manually. [Workflow](.github/workflows/test-calculator.yml)

| Check | Coverage | In CI |
| --- | --- | --- |
| `node --check app.js` | Application JavaScript syntax | Yes |
| `node --check brain.js` | Arcade JavaScript syntax | Yes |
| `node --check sw.js` | Service worker JavaScript syntax | Yes |
| `node tests/bulk-regression.js` | Five representative Bulk math cases in a standalone formula implementation | Yes |
| `node tests/bulk-app-integration.js` | Eleven Bulk scenarios using extracted app logic and mocked controls | Yes |
| `node tests/line1-calculations.js` | Thirteen Line 1 scenarios covering units, samples, validation, Pack All, and a Spanish shortfall message using extracted app logic and mocked controls | Yes |
| `node tests/quick-seed-calculations.js` | Fifty-one Quick Seed scenarios using actual app calculation and formatting code with mocked controls | Yes |

Phase 2.1 passed all three application syntax checks and all 29 reported regression scenarios locally with Node.js 22. GitHub Actions also passed the post-merge push run for PR #13 at `d0e1a433facdcedf2b5a6a4fb32436306df1ec9f`. Scenario counts include overlapping Bulk cases. [Actions run #277](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48413121510)

Phase 2.2 covers KG/LB conversion, KS/MS and PC, EA, net and fill weights, whole-KG totals, overpack, samples, Pack All, and input validation. Quick Seed uses manually entered overpack and one combined sample weight, so the suite exercises customary and custom values through those fields. The script reports approved-rule and Build 51 characterization cases separately and exits with a failure when any case fails.

Quick Seed uses exact rational arithmetic from the entered decimals for the whole-KG total, Pack All sample reservation, full-bag count, and remaining seed. All 36 original scenarios were preserved and 15 boundary scenarios were added. With Node.js v22.23.5, Quick Seed passed 51, the existing suites passed 29, and all seven JavaScript files passed syntax checks. [Calculation findings](PROJECT_MEMORY.md#phase-22-quick-seed-regression)

The CI suite uses mocked controls and provides no measured line or branch coverage. On the Build 52 candidate, local headless Chromium passed all 51 Quick Seed scenarios against the actual page and verified BigInt, both languages of release notes, and a loopback offline reload after explicit service worker registration. The shared Pack All explanation can display an approximate `3.00 EA` before the correct final line of `2 EA` for a very small shortfall. Hosted verification, Safari and real-device testing, broader visual and language coverage, storage flows, and the hosted offline/update lifecycle remain pending. Other lines beyond those listed, PO Weight and most converter behavior remain outside the automated suite. [Pending verification](PROJECT_MEMORY.md#pending-verification)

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
