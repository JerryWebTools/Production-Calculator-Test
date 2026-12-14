# Production Calculator — Project Memory

## Current decision and verification status

GitHub Pages reports v2.5 TEST Build 59 deployed successfully from TEST `main` at `a3f3843a3afb8d45465eadad60e77295aadb900c`. The Pages artifact matches the approved files, including Build 59 metadata, the offline cache marker, and What's New in English and Spanish. The Cloud proxy blocked a direct HTTP check of the TEST hostname. Build 59 physical iPhone verification is pending. See the [Build 59 checkpoint](#build-59-iphone-follow-up-candidate) and [AGENTS.md](AGENTS.md).

The current local candidate is **v2.5 TEST Build 60**. The user approved the Line 3 audit, both operation designs and the shared Dates and Quick Notes corrections for implementation. TEST deployment and physical iPhone verification are pending. [Build 60 checkpoint](#build-60-line-3-candidate)

| Status | Build 54 decisions and longer-running items |
| --- | --- |
| Approved decisions | Quick Seed is the approved visual and functional reference. Build 35 records its visual checkpoint, and Build 38 records approval of seven accents in Light and Dark, including dark text on Yellow accent surfaces. Build 51 records approval of the shared Pack All formula for Line 1 and Quick Seed. The approval covers the formula. Line 1 visual and functional acceptance is pending. See the checkpoints below and the [design system](DESIGN_SYSTEM.md). |
| Provisional | Line 1 Peas/Beans regular sample defaults to 5 KG in the candidate. User confirmation remains open. |
| Open calculation decisions | Treated-material totals, input and sample basis, rounding, Pack All, and the Bulk discrepancies remain open. The historical operator formula and SAP label precision are under [pending investigation](#pending-operator-formula-and-sap-label-investigation). |
| Line 1 | Corrections 01 through 05 are implemented locally. User review is pending. The latest correction includes Line 1 bilingual copy and the six approved translations in the shared Formula Settings editor. [Bilingual verification](LINE_1_AUDIT.md#correction-05-status) · [Approved Formula Settings translations](LINE_1_AUDIT.md#approved-formula-settings-translations) |
| Correction 06 | The user accepted the shared Line 1 and Quick Seed Pack All boundary explanation for inclusion in the local Line 1 candidate. Final physical iPhone verification remains pending. [Approved wording and verification](LINE_1_AUDIT.md#correction-06--pack-all-display-precision) |
| Correction 07 | No scope, approval, or implementation record was found in the project documents or reviewed Git history. |
| Correction 08 | The user accepted the shared Formula Settings confirmations for the local Line 1 candidate. Physical iPhone verification remains pending. [Correction 08](LINE_1_AUDIT.md#correction-08--formula-settings-confirmation-dialogs) |
| Correction 09 | The local Line 1 candidate wraps long saved order names beside the existing actions and fits both Saved Orders placeholders at 320 CSS px. User review is pending. The candidate is approved for TEST deployment. [Correction 09 and pending findings](LINE_1_AUDIT.md#correction-09--saved-orders-mobile-overflow) |
| Correction 10 | Line 1 retains its fixed seed-type presets. A different valid rate is identified as custom and belongs to the current order. The Calculation Guide points to Order Details. The local implementation awaits review. [Correction 10](LINE_1_AUDIT.md#correction-10--line-1-per-order-custom-overpack) |
| Corrections 11–14 | The user accepted the local batch for Build 54, pending physical iPhone verification. It applies the approved dark input appearance to Line 1 Custom Samples, completes the documented Spanish gaps, and updates the shared Quick Calculator with a fixed keypad. Undo and History remain available. [Batch audit](LINE_1_AUDIT.md#corrections-1114--line-1-appearance-and-shared-quick-calculator) |
| Deferred Line 1 improvement | Retain Formula Settings Overpack temporarily for backward compatibility. A Line 1-only removal is a separate improvement that must preserve legacy Auto drafts, stored rates, and the shared editor. [Dependency audit](LINE_1_AUDIT.md#formula-settings-overpack-dependency) |
| Phase 2.3 | Regression and selected real-device checks have passed. Manual bag tare and Extra EA verification remain pending. Phase 2.3 approval remains pending. |
| Paused | Bulk Line development. The TEST screen remains accessible. Resuming work requires an explicit request. |
| Deferred | Order Summary and Production Report. |
| Superseded | The November 21 OLED appearance experiment was superseded by approved Light/Dark appearance and seven separate accents. Build 38 superseded the fixed black surfaces of Build 34 and the Build 36 dark-panel workaround. Build 48 Line 1 was visually rejected. The later corrective candidates have their own verification records below. |

### Development sequence and approval

Quick Seed Calculator is the approved design reference. Complete one calculator at a time in this order: **Line 1 → Line 3 → Line 4 → Leg → Standalone**. Line 3 is active by explicit user direction. Preserve PC as the official seed-count input and all 16 Phase 2.3 corrections. Bulk Line development is paused.

1. Review the previously approved requirements, compare the implementation with Quick Seed, identify gaps, and complete the approved design while preserving the calculator's functionality. Carry previous approvals forward and disclose unavoidable shared-component changes.
2. Run automated regression and browser checks. Obtain user approval before committing or deploying to TEST.
3. Verify the deployed TEST build and its design on the user's physical iPhone. Begin manual functional verification after that check. Provide tests individually, including complete inputs, crop selection where applicable, units, default values, instructions, and expected results.
4. Obtain final user approval for the current calculator before advancing. Keep LIVE untouched.

Phase 2.3 manual verification is suspended while the design-first workflow is in effect. The recorded regression and browser evidence remains available. [Design system](DESIGN_SYSTEM.md)

### Build 55 Line 1 candidate

- Saved Calculations restores the entered inputs and recalculates through the existing calculation path. Line 1 inherits Quick Seed’s approved case-insensitive Replace/Cancel pattern within each line. Auto-generated IDs skip occupied names. Existing records and storage keys remain compatible.
- Custom Samples uses a balanced Line 1 row with a single-line weight and the approved Add Sample and Agregar muestra labels. The approved Spanish terms are **Sobreempaque** and **Sobreempaque personalizado**. Formula Settings retains Overpack for compatibility.
- Shared navigation uses Refresh, Operations, and Settings on Home and Back, Home, and Settings in calculators. Operations is disabled. The shared SVG registry uses Lucide line icons, including Save and Trash 2. The active calculator remains Line 1.
- All 278 existing scenarios passed locally, including all 16 Phase 2.3 corrections. The two Pack All display checks, ten Overpack checks, nine syntax checks, and expanded Saved Orders browser checks passed. Chromium covered English and Spanish at desktop and mobile widths, including the 320 px Saved Orders cases and targeted navigation and Custom Samples checks at 320, 390, and 440 px. A loopback HTTPS check verified bilingual release notes, offline SVG and navigation, and the fixed Quick Calculator keypad in English Dark and Spanish Light.
- All seven accents passed in both appearances in Chromium. The checks covered navigation, SVGs, Settings, Saved Orders confirmation, and the custom Overpack label. A loopback HTTPS update from the deployed Build 54 commit to Build 55 passed at 390 px in English Dark and 440 px in Spanish Light. Both runs confirmed the update prompt, bilingual release notes, replacement of the Build 54 cache, offline launch and Pack All, and preservation of Line 1 and Quick Seed orders and drafts, formula settings, and preferences.
- Build 55 metadata, cache, and What's New are synchronized in both languages. The user approved the commit, pull request, merge after passing checks, and deployment to TEST. PR #17 and TEST main CI passed. GitHub Pages deployed the verified Build 55 artifact. Direct hosted and physical iPhone verification, and final Line 1 acceptance, remain pending. [Release PR](https://github.com/JerryWebTools/Production-Calculator-Test/pull/17) · [Main CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49058654838) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49058653690) PC remains the official seed-count input.

### Build 56 Line 1 candidate

- The Phase 3.1 scope is Line 1 Custom Samples and Production Details. Shared Quick Notes is available independently of a calculation. Later production lines and Operations Center features remain outside this build.
- Production Details is optional, collapsed on open, and sits above Pack All. Prep, Run, and Cleandown use elapsed local timestamps. Extra run periods exclude time between periods. Overlapping production periods require correction before a net result is shown. Downtime is valid only within the recorded Run intervals. Overlapping valid events are counted once. Operational downtime appears separately and stays included in Run Time and Total Process Time.
- The current assumption is a 30-minute lunch. The daily schedule is 8:00–8:15 AM, 10:30–11:00 AM, and 1:00–1:15 PM, with a normal shift of 6:00 AM–2:30 PM. Automatic deductions count only overlap with recorded Prep, Run, and Cleandown periods, once per time interval. The full shift yields 7.50 HR. Manual decimal hours are bounded by the elapsed process time and can be reset to automatic. Results use unrounded timestamps and display two decimal places.
- Time-only entry uses local dates, with overnight finishes inferred when the finish clock precedes the start. Dates can be corrected, including for additional periods. A Now capture stores the actual timestamp. An explicit finish before start and overlapping stage intervals are flagged. Same-clock manual times on the same date represent zero elapsed time.
- Production Details is stored inside the existing Line 1 draft and saved calculation. Older records open with empty Production Details. Confirmed Reset clears the draft entries. Quick Notes uses its own local storage and retains local date, time, and calculator context. Neither feature transmits its data or asks for confidential production identifiers. Respect the privacy prompt when entering notes or comments.
- Verification passed all 278 existing calculation scenarios, two Pack All checks, ten Overpack checks, 26 Production Details checks, and 12 JavaScript syntax checks. Chromium covered 14 accent/appearance combinations across English and Spanish at 320, 390, 440, and 1280 px. The existing Saved Orders suite, fixed Quick Calculator keypad, and loopback HTTPS offline reopen checks passed.
- The user approved release of `ae54eb050a74b40426f36e6c49ef43910879bcb8`. PR #18 passed all checks and merged as `45d57e81ab73fc56bfdeebecbbee94cbe3b6b129`. Post-merge CI and GitHub Pages deployment succeeded. The Pages artifact hash and released files match the approved Build 56. [PR #18](https://github.com/JerryWebTools/Production-Calculator-Test/pull/18) · [PR CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49085193739) · [Main CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49085250891) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49085249659) · [TEST](https://jerrywebtools.github.io/Production-Calculator-Test/)
- The Build 55-to-56 PWA update replaced the old cache, displayed bilingual release notes, preserved existing Line 1 and Quick Seed calculations, drafts, preferences, and formula settings, and reopened an older calculation offline with its original result and empty Production Details. After direct access to the TEST hostname was blocked by the Cloud proxy, GitHub Pages deployment status and the matching artifact were used to confirm publication.
- The user will perform physical iPhone verification separately. Safari PWA behavior, keyboard entry and dictation, and final Line 1 acceptance remain pending. LIVE was untouched. PC remains the official seed-count input.

### Build 57 Line 1 candidate

- Line 1 Custom Samples retains the outlined one-line weight, matches the adjacent fields' typography, and keeps KG for new entries. Production Details remains immediately above Pack All and starts collapsed. Seed arithmetic, sample weights, elapsed time, break deductions, and downtime overlap rules stay in place.
- Time inputs request the native numeric keyboard and show stage examples without setting a value. Completion formats resolved times as 12-hour AM/PM. Four-digit HHMM and explicit AM/PM resolve exceptional hours. The normal 6:00 AM–2:30 PM shift and recorded stages guide shorter input. When more than one interpretation remains plausible, enter four-digit time or supply a date.
- New times default to the local day unless the recorded stages or Run coverage identify another date. Cleandown follows the last recorded run; downtime checks the recorded runs for a unique match. An evening-to-early-morning sequence can cross midnight. Earlier times without reliable rollover evidence require an editable date. Explicit dates are preserved. Dates remain collapsed unless requested or needed.
- Quick Notes is an independent, full-screen local editor with a floating button and no dedicated bottom footer. It preserves legacy plain notes, saves an allowlisted markup representation, inserts pasted text as plain text, and stores checklist completion. New notes record creation time, calculator line and operation when available. Reset leaves notes intact. Native mobile keyboards and dictation are used through the writing area.
- Local verification passed all 278 existing calculation scenarios, the two Pack All and ten Overpack checks, 34 timing tests, 12 JavaScript syntax checks, and the Saved Orders browser suite. Chromium passed the 14 accent/appearance combinations across English and Spanish at 320, 390, 440, and 1280 px, along with Build 56-to-57 PWA upgrades in both languages, offline reopen, and save/edit/reset checks.
- The user approved TEST release of `e0229145eb44014874da302cd2f5d9bde8c8a9aa`. PR #19 passed all CI checks and merged as `73043e764e7291a75f533e9f892f5f12e0624213`. Post-merge CI and GitHub Pages deployment passed. The Pages artifact digest and released files matched the approved commit. [PR #19](https://github.com/JerryWebTools/Production-Calculator-Test/pull/19) · [PR CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49171872496) · [Main CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49171926813) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49171924758) · [TEST site](https://jerrywebtools.github.io/Production-Calculator-Test/)
- The user reported physical iPhone checklist failures in Build 57. Repeated Enter created blank checkbox rows, there was no reliable exit, empty items did not delete reliably, and two Backspaces could erase the note. Empty boxes could also be saved. LIVE was untouched. PC remains the official seed-count input.

### Build 58 Quick Notes candidate

- The Build 57 baseline is PR #19 at `73043e764e7291a75f533e9f892f5f12e0624213`. Its checklist put noneditable checkbox buttons inside the editable list and relied on native list splits and merges. Build 58 handles checklist boundaries in `beforeinput` and restores the pre-edit document before replaying a noncancelable boundary edit. Repeated Backspace at a protected boundary leaves neighboring content intact.
- Enter creates an unchecked item after a populated item. Enter on an empty item returns to a paragraph. Backspace removes the empty item, and the Checklist button converts selected checklist rows back to text. Bullet and numbered lists retain their native keyboard behavior. Formatting and history keep caret and selection information. Saving drops empty checklist rows while preserving checked states and formatted content.
- Local verification passed 278 existing calculation scenarios, 34 timing cases, two Pack All and ten Overpack checks, 12 JavaScript syntax checks, and both Chromium browser suites. Checklist coverage includes repeated Enter and Backspace, noncancelable edit rollback, list switching, history and save. The Build 57-to-58 upgrade passed in English and Spanish with matching storage and working offline reopen.
- Notes retain the existing storage format, metadata, offline behavior, appearance, and calculator position. Calculator logic and layouts are unchanged. At release, the Cloud proxy denied the Playwright WebKit downloads, so local verification used Chromium keyboard and noncancelable event simulations. The completed physical round is recorded in the Build 59 checkpoint.
- The user approved release of `bf7f64045c5c55c1e2dea3d56dfe1e0b7d4475ad` to TEST. PR #20 passed CI and merged as `132cd0b4b353ad5cc96450c9d25f5d360370bee9`. Post-merge CI and GitHub Pages deployment passed. The Pages artifact checksum and files matched the approved release. LIVE was untouched. [PR #20](https://github.com/JerryWebTools/Production-Calculator-Test/pull/20) · [PR CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49198605876) · [Main CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49198683012) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49198681914)

### Build 59 iPhone follow-up candidate

- The user reported that physical iPhone testing of Builds 57 and 58 confirmed successful PWA updates, removal of the Quick Notes footer, the native numeric keyboard, AM/PM interpretation, production time results, Custom Samples alignment and weight, full-screen Quick Notes, preservation of existing notes, checklist persistence and exit, the midnight date transition, and exclusion of downtime outside recorded run time.
- The six follow-ups address Backspace navigation from a blank paragraph, formatting-state synchronization, yellow highlight contrast, a local light/dark note appearance, formatting conversions across existing selections, and expanded date-field overflow. The note preference follows the application theme until explicitly set. It does not change the application theme or accent. Date inference, timing rules, seed calculations, and saved-calculation storage are unchanged.
- Local verification passed 278 calculation scenarios, 34 production-timing tests, two Pack All and ten Overpack checks, 12 JavaScript syntax checks, and both Chromium browser suites. New browser scenarios exercise keyboard boundaries, toolbar state, selection and Undo/Redo, conversion among list types, highlight contrast, independent note appearance, and the bilingual Build 58-to-59 PWA upgrade with offline data preservation. Date-width checks use 320, 375, 390, 414, and 440 CSS px in Chromium. The Cloud proxy again blocked the Playwright WebKit download. Physical iPhone coverage of calculator scroll-position restoration, all formatting edge cases, and additional multi-day production periods remains incomplete. Build 59 device validation remains pending.
- The user approved release of `f1de502c79654f5b7338df80b3597f671da16c96` to TEST. PR #21 passed CI and merged as `a3f3843a3afb8d45465eadad60e77295aadb900c`. Post-merge CI and GitHub Pages deployment passed. The Pages artifact checksum and release files match the approved build. LIVE was untouched. [PR #21](https://github.com/JerryWebTools/Production-Calculator-Test/pull/21) · [PR CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49206502673) · [Main CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49206558008) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/49206556793)

### Build 60 Line 3 candidate

- The starting point is Build 59, PR #21 at `a3f3843a3afb8d45465eadad60e77295aadb900c`. Treat Only and Treat & Pack use the approved UI patterns with their own inputs, defaults, sample units and outputs. PC remains the official seed-count input. All 16 Phase 2.3 corrected cases and the existing conversion, sample reservation, bag, ceiling and floor rules are preserved.
- Separate Line 3 operation drafts store inputs, custom samples, the tare unit, applicable saved rates and Production Details. Saving the same ID in both operations is allowed. Within an operation, matching ignores case and surrounding spaces and requires Replace or Cancel. Reset clears the active draft after confirmation and keeps saved calculations and the other draft.
- The existing saved-calculation key and records carry forward. Reopening uses saved overpack and chemical rates for the saved crop and seed type. New Formula Settings edits apply to the active Line 3 operation. Older shared Line 3 overrides serve as defaults until an operator sets or restores that operation's rates. A saved rate takes precedence while working from that record. Formula Settings edits affect ordinary drafts and future calculations while a saved calculation retains its historical rates.
- Legacy records can lack original rate fields, exact tare input and unit, the original sample selection, or a timing snapshot. The loader uses any available saved rates, flags missing rates and uses current settings only for missing applicable rates. Earlier records with only normalized tare reopen in KG, with the recorded normalized value. Records without Production Details open with empty timing. Missing historical information cannot be recovered exactly.
- Treat & Pack labels base seed, fill target and gross weight separately. Blank tare is explicit, with zero still accepted. Long calculation IDs wrap while actions remain reachable. Saved Calculations remain visible on Formula Settings return. Both operations have bilingual controls, validation, breakdowns and guides. Pack All uses the existing exact fraction for its explanation and shows only in Treat & Pack.
- Production Details starts collapsed and appears before Pack All. Treat Only Run Time ends when all seed is treated. Treat & Pack Run Time ends when the final bag is packed, with one timing record for the entire operation. The shared timing rules and deductions are reused. Shared UI changes place Dates on each applicable heading, align date entries below their corresponding times, and keep comments below dates. Unchecked Quick Notes boxes follow the note appearance in editors and saved notes.
- Local coverage includes 278 calculation scenarios, 34 timing tests, two Pack All display checks, ten Overpack checks, 12 JavaScript syntax checks, and the Saved Orders and Production Details browser suites. The Line 3 Chromium matrix covers both modes in 28 English/Spanish and accent/appearance configurations, with 320–440 CSS px portrait, 844 px landscape, and 1280 px desktop. Targeted browser checks cover operation and data isolation, legacy fallback, both confirmations, Notes contrast, and offline reopen. The Build 59-to-60 upgrade passed in English and Spanish from the actual merged Build 59 files. The worker replaced the old cache, and the upgraded app opened without the origin while preserving existing calculations, the Line 1 draft and timing, notes, settings and preferences.
- Deployment and final approval are pending. Physical iPhone review must verify the deployed TEST candidate before manual functional checks are supplied one at a time. LIVE and later calculators are outside the release scope.

### Pending verification

Phase 2.1 added the existing Line 1 regression script and syntax checks for `brain.js` and `sw.js` to the Node.js 22 CI job. All six commands passed locally on Build 51, including 29 reported regression scenarios. PR #13 merged at `d0e1a433facdcedf2b5a6a4fb32436306df1ec9f`, and the post-merge push run completed successfully. [Actions run #277](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48413121510)

Historical Chromium and iPhone evidence applies to the builds and flows recorded below. Use the [Line 1 acceptance checklist](LINE_1_AUDIT.md#acceptance-checklist) for the current section. The broader matrix records deferred or outstanding verification and does not authorize work on later sections.

| Area | Outstanding verification |
| --- | --- |
| Desktop browser | Verify the served build, screen and back navigation, production-line and Quick Seed input, calculation, Pack All, grouped disclosures, custom samples, and confirmation dialogs. Exercise Quick Calculator return navigation and representative PO Weight inputs and last-box allocation. |
| Mobile | Use narrow and wide iPhone layouts in Safari and Home Screen mode. Check portrait and landscape, keyboard and input zoom, long weight values, tap targets, and the PO Weight panel and breakdown. Chromium emulation can check responsive layout. Safari and standalone behavior need real iOS evidence. |
| English and Spanish | Verify static and dynamic labels, validation, samples, Pack All, guides, saved orders, confirmations, and release text on physical iPhone. The candidate's bilingual release dialog and identifier contrast passed local Chromium verification. |
| Theme and visual acceptance | Check all seven accents in Light and Dark, including Yellow foreground and Black/Gray contrast. Compare the affected screens with Quick Seed using the same settings, and obtain user approval for affected visual changes. See the [visual references](DESIGN_SYSTEM.md#visual-reference-evidence). |
| Persistence | Test draft preservation on navigation, reload, and full reopen. Verify saved-order save/open/delete, Quick Seed duplicate replacement, reset cancel/confirm, and separation of drafts and saved orders. Verify preferences persist. Record Safari and Home Screen results separately. |
| Offline and updates | On HTTPS, verify initial cache population, offline launch and calculation, reconnect and update detection, activation/reload to the expected build, and preservation of local data. Record browser, device, build, and whether the app was standalone. |
| Treated material | Verify the physical input and sample basis, fill and gross weights, total and rounding, and Pack All with representative treated and untreated orders after the open calculation decisions are reviewed. |

### Phase 2.2 Quick Seed regression

The TEST-only script executes Quick Seed's actual order calculation, Pack All, and shared formatting functions with mocked controls. It checks entered customary and custom percentages and sample masses, conversions at `2.2046226218487757` LB/KG, quantity and weight outputs, and input handling. Quick Seed shows example values for overpack and samples and takes a single manually entered sample mass for the order.

The original 36-case baseline passed 33 and failed three exact-boundary cases. The approved TEST working-tree correction uses exact rational arithmetic from validated decimal strings for the whole-KG ceiling, Pack All sample reservation and floor, and remaining seed. It keeps both conversion factors, rounding directions, display precision and safety limits. All 36 original scenarios and expectations were retained, with 15 boundary cases added.

| Scenario | Corrected TEST working-tree result | Result before correction |
| --- | --- | --- |
| One pack of 2,204.6226218487757 LB, with zero overpack and sample | 1,000 KG total | 1,001 KG total |
| 100 packs of 0.07 KG, with zero overpack and sample | 7 KG total | 8 KG total |
| Pack All with 0.3 KG available, 0.1 KG per pack, three ordered and zero sample or overpack | 3 EA, 0.000 KG remaining | 2 EA, 0.100 KG remaining, one bag short |

Node.js v22.23.5 passed all seven syntax checks and all 80 regression scenarios, including 51 Quick Seed cases. Headless Chromium 156.0.8078.79 verified BigInt arithmetic and formatting and passed all 51 Quick Seed cases through the actual local page. The shared formula's two-decimal quotient can display `≈ 3.00 EA` for a slight shortfall while its final line and result correctly report `2 EA`.

The decimal parser discards insignificant trailing zeros and retains significant digits. Local Chromium input-handler measurements had a median of about 2 ms for ordinary inputs, 4 ms for 10,000 decimal digits with a significant final digit, and 37 ms for 100,000. A 100,000-digit trailing-zero case took about 4 ms. These measurements include page rendering and are limited to this environment. No new input-length restriction was introduced.

Treated-material totals and labels, sample basis and rounding, and treated-material Pack All remain open. The treated Packing Only characterization records the current pre-chemical basis. [Calculation rules](SEED_CALCULATION_RULES.md#unresolved-calculation-baseline)

### Build 52 release candidate

The candidate uses build ID `v2.5-test-build-52`, release-notes key `production-calculator-whats-new-v2.5-test-build-52`, HTML asset revision `77-test-quick-seed-build52`, and service worker cache `production-calculator-v25-test-build-52-quick-seed-v1`. Existing preferences, drafts and saved-order keys and schemas are preserved.

Node.js v22.23.5 reran all 80 regression scenarios and seven JavaScript syntax checks successfully. Local headless Chromium 156.0.8078.79 verified the served Build 52 version, BigInt, all 51 Quick Seed scenarios, both languages of release notes, and a 390 px mobile viewport smoke check. A loopback offline reload and Quick Seed calculation passed after explicit service worker registration. That run covered the candidate cache and offline fallback.

PR #14 merged into `main` at `118b07af88ac36e01d4b1088e889c3774d716edb`. The post-merge TEST checks and GitHub Pages build and deployment succeeded for that commit. [TEST checks](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48450214508) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48450213134)

The user confirmed Build 52 on iPhone and manually passed all three corrected calculation scenarios in the table above. Spanish release notes rendered correctly except for the low-contrast build identifier above the title. The iPhone result covers those checks; the rest of the verification matrix remains open. [Pending verification](#pending-verification)

### Phase 2.3 Production Lines regression

The initial 109-case production-line suite ran the Build 52 handlers and reproduced 16 discrepancies in four patterns. The user authorized local corrections after reviewing the investigation. The original 189 scenarios retain their inputs. The 16 reproductions now assert the corrected results and report the original Build 52 outputs for comparison. [Before and after](SEED_CALCULATION_RULES.md#phase-23-discrepancies)

The local changes use exact fractions for the shared production-line whole-KG ceiling and Pack All comparisons, floor and remainder, synchronize the tare unit marker on shared reset, and clear displayed results on invalid Extra EA. The existing factors, per-line bases, saved record format, and shared formula renderer are retained. The correction was first verified using Build 52 identifiers. Bulk development remains paused. [Calculation rules](SEED_CALCULATION_RULES.md#phase-23-production-line-review)

Node.js v22.23.5 passed all eight syntax checks and all 278 scenarios. The production-line suite passed 198, including the 16 corrected expectations and 89 additional cases. The 80 pre-Phase-2.3 scenarios passed with their original expectations. Headless Chromium 156.0.8078.79 checked the actual local page at 1280 × 900 and in a touch-enabled 390 × 844 mobile viewport. All five lines passed the affected calculation and Pack All flows, all packing paths passed Reset and saved-load tare checks, and Lines 3 and 4 passed mode switching, stale-output clearing and recovery. Quick Seed and Bulk entry smoke checks passed in both viewports. Real iOS, full visual and persistence checks, and hosted offline/update verification remain open. A favorable preliminary review authorized local preparation of Build 53. [Test inventory](README.md#automated-checks)

### Build 53 release candidate

The local candidate uses build ID `v2.5-test-build-53`, HTML asset revision `78-test-production-lines-build53`, service worker cache `production-calculator-v25-test-build-53-production-lines-v1`, and release-notes key `production-calculator-whats-new-v2.5-test-build-53`. The release notes describe the four authorized Phase 2.3 corrections in English and Spanish. Independent review and explicit authorization are required before committing or opening a pull request. [Release history](CHANGELOG.md#v25-test-build-53-local-release-candidate)

Node.js v22.23.5 passed all 278 scenarios and eight JavaScript syntax checks. Chromium 156.0.8078.79 passed all five production-line smoke flows and Quick Seed and Bulk entry checks at desktop 1280 × 900 and touch mobile 390 × 844. At each size, both languages showed all four release notes and the synchronized build labels. On loopback HTTPS with a temporary certificate, the app registered and activated its service worker, replaced a seeded Build 52 cache, retained the older What's New key and language preference, and reloaded offline as Build 53. The Line 1 whole-KG total and Pack All check passed offline with no uncaught page errors. Hosted update and reconnect behavior, real iOS, broader visual and persistence checks, and treated-material verification remain pending. [Verification matrix](#pending-verification)

#### Build 53 user verification

PR #15 merged into TEST `main` at `2e91af6e165c6fed32db50ee559af40aa296a9c6`. The candidate preparation above is historical. The user confirmed the Build 53 update and Line 1 whole-KG rounding on a real iPhone, the original Pack All precision case on PC, and an additional near-boundary Pack All case on iPhone. Manual bag tare and Extra EA verification remain pending. Phase 2.3 and Line 1 both await full approval. [Line 1 findings and plan](LINE_1_AUDIT.md)

### Build 54 Line 1 release candidate

The local candidate contains Corrections 01–06 and 08–14. It uses build ID `v2.5-test-build-54`, release-notes key `production-calculator-whats-new-v2.5-test-build-54`, asset revision `79-test-line1-build54`, and service worker cache `production-calculator-v25-test-build-54-line1-v1`. The user approved Build 54 for TEST deployment through the release pull request. Line 1 remains the only active calculator.

Local loopback HTTPS Chromium verified the Build 53-to-54 update, bilingual notes, replacement of the old cache, preservation of storage, and an offline Line 1 Pack All calculation. Prior visual and interaction evidence was reused. The 278 existing scenarios, two Pack All display checks, ten Overpack checks, eight syntax checks, and Saved Orders browser suite passed. The user authorized TEST deployment and kept physical iPhone verification and final Line 1 acceptance as separate gates. Physical iPhone design and manual functional verification, hosted update behavior, and final Line 1 approval remain open. [Release readiness](LINE_1_AUDIT.md#build-54-release-readiness)

TEST release commit `cb5374a09e791d3cf6faf0aea0de067be1dacd26` passed pull request CI. After merging, TEST `main` passed CI and GitHub Pages reported a successful deployment of `f76811096e8767db13a4a73b27745e2dd50d5a26`. The deployed source revision matches the reviewed release tree. The cloud environment denied access to the TEST hostname, so direct hosted identifiers, cache replacement, bilingual What's New, and Line 1 browser checks remain unverified. [Release PR](https://github.com/JerryWebTools/Production-Calculator-Test/pull/16) · [Main CI](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48947979981) · [Pages deployment](https://github.com/JerryWebTools/Production-Calculator-Test/actions/runs/48947978342) · [TEST site](https://jerrywebtools.github.io/Production-Calculator-Test/)

### Pending operator formula and SAP label investigation

The user provided photographic evidence of the historical operator worksheet using **2.2046 LB/KG**. The recorded calculation divides seed quantity by Seeds per Pound and then by 2.2046, multiplies by order EA, and adds overpack, applicable PO-comment adjustments, and samples. Production Orders provide Seeds per Pound and Thousand Seed Weight. Seed labels show Seeds/LB, Seeds/KG, and net seed weight excluding chemical and overpack.

Preliminary comparisons suggest that printed net weight may come from Seeds/KG or higher-precision internal values. The user will provide a matching Production Order and seed label from the same batch to investigate. SAP's internal calculation basis, conversion factor, and label rounding remain unconfirmed. This is a pending investigation. Preserve **2.2046 LB/KG** for production lines and **2.2046226218487757 LB/KG** for Quick Seed. Standardizing factors or implementing Thousand Seed Weight calculations requires separate authorization. [Calculation reference](SEED_CALCULATION_RULES.md#pending-operator-formula-and-sap-label-investigation)

## Historical project record

Original baseline date: 2026-11-26
Status at that baseline: Implementation authorized in TEST ONLY. Production must remain unchanged until explicit approval.
Repositories: JerryWebTools/Production-Calculator-Test (TEST); JerryWebTools/Production-Calculator (PRODUCTION).
Current TEST app uses F=2.2046 LB/KG. Preserve working line-specific math.

## User-approved scope
- Quick Seed Calculator is the reference for appearance, terminology, Results, Pack All, Calculation Breakdown, and How Was This Calculated? across Line 1, 3, 4, Stand Alone, Bulk.
- Net Seed Weight / EA means before overpack and chemical; Fill Weight / EA includes applicable factors. Show Total Seed Required / Seed to Treat appropriately; KG and LB outputs.
- Commercial regular sample 5 KG; Parent/Basic default 1.5 KG (formerly 3); retain custom samples.
- Pack All collapsed until Available Seed entered; full units, extras/shortfall, remaining. Add Pack All to Line 1 Treat Only.
- Quick Calculator: remove Last Calculation; compact horizontal KG/LB converter above display, editable left, swap center, yellow result right, tap to use; toggle converter changes display height ONLY, keypad and toolbar stay fixed; responsive iPhone 17 and Pro Max. Unit Converter default LB -> KG. Maintain Use/Undo/History.
- Full EN/ES translation including Quick Seed. Games language independently persisted; expand trivia bank (300+ proposed, exact size not confirmed), randomize and avoid recent repeats.

## Bulk Line
- Bulk receives treated or untreated seed, no treater, no tote tare (variable by tote). Orders in KG/LB/KS/MS; PC required for KS/MS; EA quantity. Pack Exact, Pack All, uniform tote weights, optional partial.
- Commercial corn overpack 1%; legumes 0.5%; parent 0.5% or special 0%. Treated corn chemical normal 1%, shrunken 1.2% when applicable, modeling existing chemical weight; avoid double counting.
- Legumes Export generally 1000 KG NET per tote (1005 KG fill with 0.5% overpack). Domestic NET per tote may be KS, 2000 LB, 2500 LB, etc. Convert to KG for scale target; original order unit remains visible.
- Normal specified-order scale Fill Weight: round UP to whole KG, show unrounded math in breakdown. Pack All suggestion: round DOWN to whole KG.
- Pack All: begin with 700 KG as advisory initial corn fill reference (normal and shrunken). Suggest number of totes from available seed, allow +/- number and manual fill weight adjustments, recalc totals, uniform fill, minimize partial totes; first tote is physical capacity test. Clear 'suggested' vs 'operator adjusted' labels; warnings for capacity/insufficient seed. Prefer Quick Seed compact structure, not two separate auto/manual modes. Estimated capacity is not a hard maximum.
- Real corn tote fill observations: shrunken 807, 778, 773, 720, 640, 610, 666.5, 592, 665 KG; normal 780, 800.5, 531, 797 KG. Observed weights are not guaranteed max capacities.
- Commercial sample 5 KG taken from available seed during packing. Handle sample > available gracefully.
- PO1: untreated commercial export peas, 30000 KG net, 30 x 1000 net, 0.5% overpack -> 30 x 1005 fill +5 sample = 30155 KG required.
- PO2: untreated commercial export peas, 29741 KG net, 29 x 1005 fill plus partial 741 x 1.005=744.705 fill +5 sample = 29894.705 KG.
- PO3: treated commercial shrunken corn, 60 EA x 5MS, PC 3896, overpack 1%, chem 1.2%, sample 5KG. Use existing Stand Alone formula and F=2.2046. App currently rounds total up to 35706 KG.
- PO4: untreated commercial shrunken corn, order 3123.5 KG net, available 3120.5 KG, actual 4 x 778 KG fill, sample 5 KG, remaining 3.5 KG. Unresolved whether historical 778 included overpack; DO NOT assume.
- Check distinctions: user-entered fill weight is final scale target including overpack, vs net weight; avoid double counting. Preserve precision in breakdown.

## Release protocol
1. Inspect actual TEST source and compare with PRODUCTION as necessary.
2. Implement incrementally only in TEST; avoid clobbering existing TEST experimental features.
3. Run regression tests including above POs, unit conversions, samples, modes, iPhone responsive, offline.
4. Keep PROJECT_MEMORY.md updated as changes land.
5. Only promote to PRODUCTION after user tests and explicitly approves.

## Design governance — added 2026-11-20
- Mandatory reference: `DESIGN_SYSTEM.md`; assistant workflow: `AGENTS.md`; implementation history: `CHANGELOG.md`.
- Consistency is a hard requirement. Quick Seed Calculator's **entire accent-colored input and results panels** are the visual reference for new tools, not merely colored buttons or isolated result tiles.
- PO Weight Calculator is in TEST. Agreed: PO Required (KG), four starting Gross/Tare rows, calculated per-box Net, Add Box before Total Net, one displayed decimal, prominent KG and smaller LB, last-box PO/Return, reset confirmation.
- PO Weight Calculator's most recent full-panel accent styling is implemented but **not yet visually approved** by user. Avoid describing it as complete until checked.
- User requires one change at a time, checking existing code and approved demo first; no unrelated edits.
- Bulk Line is paused. No promotion to production without explicit user approval.
- This documentation update does not change app behavior, CSS, JS, or calculations.

## PO Weight Calculator progress — 2026-11-20
- User approved overall green accent full-panel design shown in screenshots.
- User approved Calculation Breakdown layout with KG primary and LB smaller beneath; implemented in TEST, pending visual verification on iPhone.
- Seven breakdown rows and one-decimal display retained; no formula change.

- 2026-11-20: Breakdown typography refinement in TEST only (labels 16–17px, KG 18–19px, LB 13px; improved spacing). Awaiting user visual approval; math unchanged.

- 2026-11-20: Implemented PO Weight Calculator EN/ES translation in TEST using existing Settings language; syntax checked, user mobile approval pending. No formula changes.

- 2026-11-20: Terminology rule for PO Weight Calculator: English `NET`, Spanish `Neto` (including totals, cards, breakdown and messages). Implemented in TEST; user verification pending.

- 2026-11-21: User authorized TEST-only Yellow accent `#FACC15` and a third `OLED Black` theme, retaining Dark and Light. Added OLED theme variables (`--bg:#000000`, near-black panels/inputs), Settings option, cache refresh. No formula changes. JS syntax verified; browser/mobile visual approval pending.

- 2026-11-21 approved Settings design: Appearance has Light/Dark only; Accent Color has seven visual swatches, including Yellow `#FACC15` and true Black `#000000`. The prior OLED Black third appearance was a misunderstanding and removed. TEST implementation pending user visual confirmation; preserve EN/ES and saved settings.

- 2026-11-21: Yellow `#FACC15` accent requires near-black text (`#111827`) on yellow surfaces; other accent colors keep white text. TEST-only CSS implementation; user visual approval pending.

- 2026-11-21: PO Weight Calculator TEST: user approved right-aligned Gross/Tare/Net weights and one-decimal auto-format for Gross/Tare on blur, with comma grouping. Implemented, pending user mobile verification; formulas unchanged.

- 2026-11-21: TEST What's New advanced to Build 17, bilingual announcement for PO weight alignment and automatic one-decimal formatting; pending user verification.

- 2026-11-21: Quick Seed label approved as TOTAL SEED REQUIRED / SEMILLA TOTAL REQUERIDA regardless of treatment status; TEST-only results/breakdown/guide and Build 18 announcement updated; user verification pending.

- 2026-11-21: User approved expanding Quick Seed Calculation Breakdown Order Details with Overpack, Chemical, Samples and optional Bag Tare; TEST Build 19 implemented, awaiting user visual verification. Formulas unchanged.

- 2026-11-21: Quick Seed breakdown headings increased 14→17px in TEST, Build 20 What's New; awaiting user approval.

## Quick Seed Calculator — checkpoint through TEST Build 35 (2026-11-26)
- Build 35 is the last user-approved visual checkpoint in the conversation. TEST only; no production promotion authorized. Archived chats are not a substitute for this repository record.
- Three operation modes: Treating Only, Treating & Packing (default), Packing Only. Treating Only disables chemical input and omits chemical/fill/tare details. Seed requirement always excludes chemical and bag tare. Packing Only supports untreated seed with chemical 0%.
- Quick Seed uses exact 2.2046226218487757 LB/KG internally; do not replace other lines' existing F=2.2046 without explicit review. Build 35 displays 2.20462 with approximate-equals symbol in conversion explanations only.
- KS/MS convert seeds via PC (seeds/LB); KG/LB direct. Base seed per EA + overpack = seed per EA; chemical percentage applies to seed plus overpack; fill includes chemical; gross adds tare. Total required seed = ceil(seed per EA × EA + samples), whole KG; show LB equivalent. Keep full precision internally.
- Pack All available seed is measured BEFORE chemical. Reserve samples, floor remaining available seed / seed per EA, compare full EA with order, show remaining seed, seed used and total fill. Chemical changes fill, not available seed requirement. If available < samples, warn and show zero available for packing; if insufficient for one bag after samples, zero bags without that warning.
- Regression case: 100 KS, PC 2500, 100 EA, overpack 1%, chemical 1%, samples 5 KG, tare .100 KG: net 18.144 KG/EA, seed+overpack 18.325, fill 18.508, gross 18.608, total seed required 1838 KG (raw 1837.513). Treating Only, Treating & Packing and Packing Only tested successfully.
- Pack All regression tests passed: 1838 KG -> 100 EA, remaining .487 KG; 1800 -> 97 EA, remaining 17.462; 1900 -> 103 EA, remaining 7.511; 1900 with chemical 0% -> 103 EA, fill 1887.489 KG; 3 KG with samples 5 -> zero EA and warning; 20 KG with samples 5 -> zero EA, 15 KG remaining, no warning.
- Auto Save draft key production-calculator-quick-seed-draft-v1. Home Screen iPhone PWA restored draft after full close; Safari opened separately and did not share that draft (Safari persistence itself not tested). Reset cancel preserves values; confirm clears draft and values, reopening does not restore old draft. Both tested and approved. Build 30 red warning dialog approved.
- Build 31 Pack All short bilingual instruction and dynamic gray Example/Ejemplo placeholder using calculated total KG; user verified.
- Build 32 Saved Orders separate from Line 3, operator-entered name or order number, open/delete, duplicate-name replacement confirmation, device-local storage key production-calculator-quick-seed-saved-orders-v1. Save fields, operation and unit; recalculate on open. Quick Calculator shortcut on right side of Results heading, where Reset previously was; Reset remains beside Enter Order Details. Back should return to Quick Seed without losing inputs. End-to-end save/open/delete and shortcut navigation not explicitly confirmed in conversation; test before promotion. Verify bilingual labels and theme behavior.
- Build 33 grouped Calculation Breakdown and How Was This Calculated? together before Saved Orders; expandable matching cards with icons/subtitles. Build 34 unified black section backgrounds, subtle blue borders, blue inner details. Build 35 compact mobile breakdown columns and shorter displayed conversion factor; user approved appearance. Preserve consistent visual language across sections and existing settings; verify other accent/light themes before promotion. Build 34 style changes isolated in CSS block, Build 33 recoverable from Git history.
- Spanish terminology: Net Seed = Semilla neta, Overpack = Sobrellenado, Fill Weight = Peso de llenado. Technical units KG/LB/KS/MS/PC/EA remain. Maintain complete EN/ES support; new saved-order and explanation labels still require explicit bilingual regression.
- Every TEST release increments LOCAL_TEST_BUILD, RELEASE_KEY, bilingual releaseNotes, index.html build labels and asset cache-busters, version.json and sw.js cache name. Verify actual deployed build rather than assuming GitHub Pages has refreshed.
- Next: continue user-directed incremental changes, verify pending functional and bilingual/theme tests, keep Bulk paused unless requested. Do not modify Production without explicit approval.

## TEST Build 38 — approved accent design (2026-11-26)
- Supersedes Build 34 fixed black panel backgrounds and Build 36 dark-panel workaround. Build 37 restores full accent-colored panels and shared foreground tokens; Build 38 extends contrast to Settings and other accent-backed screens.
- Mandatory design rule: full accent-backed panels follow selected Accent Color; Yellow uses dark ink (#111827), other accents use white. Neutral controls and Appearance/Accent Color previews use their own theme foreground. Never hard-code black panel surfaces in place of accent backgrounds. Preserve existing layout and formulas.
- User confirmed Settings works and all seven accent colors in both Light and Dark appearances look good (14 combinations). Visual color review approved by user; not an automated exhaustive regression test.
- Next: Saved Orders functional tests, Quick Calculator shortcut and bilingual regression. Production remains untouched. No application changes in this documentation commit.

## Build 47 — manual TEST candidate
Line 1 layout adapted from Quick Seed reference, existing F and sample math preserved; per-order auto/custom/zero overpack and restored line Pack All (duplicate function name corrected). Browser visual approval, real device and offline checks pending. Order Summary and Production Report deferred.

Build 48: use Quick Seed visual hierarchy; no machinery names in UI. Peas/Beans overpack 0.5%; regular sample 5 KG provisional.

## Build 49 corrective candidate
- Build 48 rejected visually. Use Quick Seed components directly, not separate lookalike CSS. Line 1 draft must survive navigation/reload independently of manually saved orders; reset requires confirmation and preserves saved orders. Pack All example follows current rounded total. No machinery names in UI. Overpack translation: Sobrellenado.
- Candidate code prepared locally; syntax and 11 Bulk integration scenarios pass. Browser navigation blocked; no visual approval or browser regression claimed. Peas/Beans sample 5 KG remains provisional. TEST only.

## Build 50 corrective candidate — 2026-12-05
- Build 49 user verified Line 1 navigation draft persistence, Commercial and 3 × 0.5 KG custom sample math, dynamic Pack All example and release header. Rejected native Reset prompt, custom sample layout, duplicate Pack All label, result title size and disclosure placement.
- Build 50 uses the actual Build 30 Quick Seed reset overlay for Line 1, with origin-specific reset actions; restores disclosures before Saved Orders; uses shared result heading style and full pack examples; removes duplicate label text nodes rather than blanking them (translation could restore blanked text). Custom sample panel has Size/Unit/EA/KG, row totals, group summary, Add Row, Done, 20-row cap. Peas/Beans regular 5 KG remains provisional. Preserve F=2.2046.
- New Line 1 mocked-DOM calculation regression script: 13 scenarios pass; existing Bulk 11 scenarios pass; syntax passes. Browser navigation and content injection blocked by environment policy; visual, actual DOM interaction, storage/reload, language/theme, mobile and offline tests not verified. Candidate only, TEST only; no production approval.

## Build 51 candidate
User approved shared Pack All Calculation Formula in Line 1 and Quick Seed. Reserve samples, divide by seed plus overpack per EA, floor to full EA; display rounded values but retain existing internal factors. Line 1 cards show reserved samples instead of fill weight. Use shared deletion confirmation, grouped breakdown, bilingual UI. Candidate has not been visually or browser tested; Saved Orders still separate legacy container, guide visual parity and full translation audit pending. No production promotion.
