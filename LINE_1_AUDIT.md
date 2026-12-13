# Line 1 audit and implementation plan

The audit covers v2.5 TEST Build 53 at `2e91af6e165c6fed32db50ee559af40aa296a9c6`. Quick Seed Calculator is the approved visual and functional reference. Line 1 is the current priority. The user authorized Corrections 01 through 06. Further corrections await explicit authorization. Explicit user visual and functional approval of Line 1 is required before development advances to Line 3. [Development sequence](PROJECT_MEMORY.md#development-sequence-and-approval)

## Verification status

- The user inspected Build 53 on PC, iPhone 17 Pro Max, and a regular iPhone. They confirmed the update and Line 1 whole-KG rounding on a real iPhone, the original Pack All precision case on PC, and an additional near-boundary Pack All case on iPhone. The user also requested a review of Pack Size and Select Unit alignment, responsive layout, typography, spacing, and English and Spanish copy.
- This audit inspected the HTML, CSS, and application handlers. Local Chromium 156 smoke checks reproduced the findings below and exercised Line 1 save/open, Reset cancel/confirm with saved orders preserved, and Quick Calculator open/close with the pack size retained. Viewport checks provide layout evidence. Full real-device, theme, language, and persistence acceptance remains pending.
- The unchanged Build 53 checkout passed all 278 existing regression scenarios and eight JavaScript syntax checks under Node.js 24.22.3. The prior Node.js 22 record remains in Project Memory. Manual bag tare and Extra EA verification, plus full Phase 2.3 and Line 1 approval, remain pending. Line 1 Treat Only hides both of those fields. Verify them separately through the appropriate packing flows when their manual verification is authorized. [Regression inventory](README.md#automated-checks) · [Build 53 user verification](PROJECT_MEMORY.md#build-53-user-verification)

## Correction 01 status

The Saved Orders deletion correction is implemented locally on Build 53 and awaits user review. The existing `#qsSavedConfirm` dialog now lives at page level beside the shared Reset dialog, outside the hidden Quick Seed section. Its markup, CSS, localized copy, handlers, and storage keys and formats are preserved.

The [browser regression](tests/saved-order-confirmation.py) reproduced the invisible Line 1 dialog before the change. With the correction, Line 1 and Quick Seed passed cancel, Escape, confirm, retention of unrelated orders, current inputs and preferences, and reload checks. Chromium 156 ran EN/ES at 1280 × 900 in Dark/Blue and 390 × 844 in Light/Yellow. All 278 existing scenarios and eight JavaScript syntax checks passed under Node.js 24.22.3. Real iOS review and the broader Line 1 acceptance checks remain pending.

## Correction 02 status

The three Line 1 sample controls now share CSS grid rows for labels, controls, and helper text. Wrapped labels determine the height of the shared label row. The three-column arrangement and Quick Seed field styling remain the reference. The Custom Samples button uses the same 10 px radius and 52 px desktop and 50 px mobile heights as the inputs at the verified widths. [Line 1 CSS](styles.css#L989)

Chromium 156 verified alignment, equal heights, and no clipping or horizontal overflow in 84 combinations of 1280, 390, and 440 CSS px, English and Spanish, Light and Dark, and seven accents, with the editor open and closed. Before-and-after checks found matching Quick Seed field geometry and styling in the six screenshot configurations. Adding three 0.5 KG samples changed the test order from 23 KG to 25 KG, and removing the row restored the 23 KG total at every width and language. All 278 existing scenarios, eight JavaScript syntax checks, and the Correction 01 Saved Orders browser regression passed. Physical device review and user approval remain pending.

## Correction 03 status

The Line 1 calculation guide now uses the shared disclosure surface, accent foreground, and open-state divider. The inset order details and final results use the same accent tint as the explanation steps. Existing icons, chevrons, and dark formula blocks are preserved. The CSS applies within Line 1 and leaves typography, spacing, translations, formulas, and expand/collapse behavior intact. [Guide CSS](styles.css#L905)

Chromium 156 checked the collapsed and expanded guide in 84 combinations of 1280, 390, and 440 CSS px, English and Spanish, Light and Dark, and all seven accents. The checks compared the card, icon, chevron, and expanded colors with Quick Seed and Line 1 Calculation Breakdown, confirmed dark accent text for Yellow, and matched the guide's measured dimensions and copy before and after. The Quick Seed guide and Line 1 Breakdown matched their baselines. Before-and-after screenshots cover Blue Dark and Yellow Light. All 278 existing regression scenarios, eight JavaScript syntax checks, and the browser checks from Corrections 01 and 02 passed. Physical device review and user approval remain pending.

## Correction 04 status

The shared What's New build identifier now uses the dialog's existing appearance foreground, `--fg`, on its neutral `--bg` surface. The previous `--accent` color reached as low as 1.12:1 in Dark with Black and 1.40:1 in Light with Yellow. The corrected identifier measured 16.08:1 in Dark and 16.13:1 in Light across all seven accents. [Build identifier CSS](styles.css#L224)

Chromium 156 verified 84 combinations across 1280, 390, and 440 CSS px, English and Spanish, Light and Dark, and all seven accents. The dialog's text, dimensions, typography, and spacing matched the baseline. Continue, Escape, and backdrop dismissal worked, Settings could reopen the notes, and the existing Build 53 seen marker persisted after reload. All 278 existing regression scenarios, eight JavaScript syntax checks, and browser checks from Corrections 01 through 03 passed. User review and physical device verification remain pending.

### Correction 05 Spanish translation observations

- Display the Line 1 name as **Línea 1** in Spanish. Review the entry label and the name in the calculation guide. [Production selector](index.html#L19) · [Guide introduction](app.js#L247)
- Review untranslated uses of **overpack** in Spanish, including the Line 1 guide footer. [Guide footer](app.js#L264)
- Review untranslated references to **Formula Settings** in Spanish, including the guide footer. [Guide footer](app.js#L264)

Correction 05 addresses these observations using the terms already established in Quick Seed and the app’s Spanish glossary.

## Correction 05 status

Reviewed the Line 1 entry and headings, labels, placeholders, controls, seed types, regular and custom samples, results, breakdown, guide, Pack All, saved lists, confirmations, and validation and empty states. The implemented changes reuse approved terminology or existing UI copy. Technical units, the Pack All label pair, user-entered names, and stored names are retained. [Line 1 translations](app.js)

| Component | Original wording | Corrected wording |
| --- | --- | --- |
| Line selector and guide | Line 1 in Spanish | Línea 1 |
| Title after leaving Settings and guide mode | Line 1 after switching languages, Solo tratar in the guide | Line 1 · Treat Only in English, Línea 1 · Solo tratamiento in Spanish |
| Line 1 Reset button | ↺ Reset in Spanish | ↺ Restablecer, matching the shared confirmation |
| Result heading | TOTAL DE SEMILLA REQUERIDA | SEMILLA TOTAL REQUERIDA, the Quick Seed heading |
| Guide summary and footer | overpack, Formula Settings | sobrellenado, Configuración de fórmulas |
| Saved Orders field | Calculation ID (optional) in Spanish | Orden (opcional), with Nombre o número de orden (opcional) as the accessible name |
| Saved Calculations list | 1 orders or 1 órdenes, English local-storage notice in Spanish | 1 order or 1 orden, Guardado únicamente en este dispositivo |
| New unnamed save | Calculation N in Spanish | Cálculo N for Spanish saves. Existing and user-entered names are retained. |
| Input and row accessible names | Custom overpack percentage, Remove sample in Spanish | Sobrellenado (%), Eliminar muestra |
| Line 1 Formula Settings rate label | Overpack % in Spanish | Sobrellenado (%) |
| Pack All fallback and saved-order storage warning | Complete the order inputs first. / Unable to save on this device. Check browser storage settings. in Spanish | Completa los detalles de la orden para calcular el empaque total. / No se pudo guardar. Revisa el almacenamiento. |

Returning from language Settings restores Line 1’s localized mode title and saved list. Reset leaves the sample toggle in the active language. Chromium 156 verified English and Spanish switching at 1280, 390, and 440 CSS px with preserved inputs, calculations, and saved names. The checks covered sample rows, validation, the selected-order confirmation and Reset, Pack All states, and the existing layout. Quick Seed copy matched the reference at all three widths. All 278 existing regression scenarios, eight JavaScript syntax checks, and the browser checks from Corrections 01 through 04 passed. Real-device verification and user review remain pending.

### Approved Formula Settings translations

The user approved these six strings for the shared editor. Reuse them for future production lines and preserve the dynamic values, units, crop names, and seed types.

| English | Approved Spanish |
| --- | --- |
| Crop | Cultivo |
| Settings are saved on this device only. Changing them will not alter past saved calculations. | La configuración se guarda únicamente en este dispositivo. Los cambios no afectan los cálculos guardados anteriormente. |
| Editing … · Modified Settings | Editando … · Configuración modificada |
| Enter valid percentages between 0 and 100. | Ingresa porcentajes válidos entre 0 y 100. |
| Apply Overpack … and Chemical Weight … to … | ¿Aplicar … de sobrellenado y … de peso del químico a …? |
| Restore default percentages for this crop and seed type? | ¿Restaurar los porcentajes predeterminados para este cultivo y tipo de semilla? |

The editor uses **Chícharos**, **Básica / Parental**, **Peso del químico (%)**, and **Línea 1** in Spanish. Reuse the localized crop and seed labels in the dropdowns, editing status, and Apply Changes confirmation. Use **Línea** for numbered line names in the Spanish editor and confirmation. Crop, seed, and line keys used for settings storage are preserved.

Chromium verified language switching and the shared editor on Line 1 and Line 3 at desktop, 390, and 440 px. Apply Changes and Restore Defaults passed in both languages, including cancel and confirm, rate persistence, and the out-of-range alert. The empty Line 1 Saved Orders field displayed **Orden (opcional)**. All 278 existing regression scenarios, eight JavaScript syntax checks, and browser checks from Corrections 01 through 04 passed.

## Correction 06 — Pack All display precision

The following bilingual boundary wording was approved in the user's Correction 06 instructions. The prior audit described the defect and did not include the approved strings.

| English | Spanish |
| --- | --- |
| `0.29999999999 KG ÷ 0.100 KG` | `0.29999999999 KG ÷ 0.100 KG` |
| Less than 3 EA | Menos de 3 EA |
| Full bags: 2 EA | Bolsas completas: 2 EA |

Line 1 and Quick Seed pass the exact operands and quotient they already calculate to the shared explanation. The formatter keeps compact weights and quotient when those numbers are consistent. It adds precision when the compact figures would misstate the floor, show a zero divisor, or fail to reconcile sample subtraction. Repeating exact weights can appear as fractions on that path. Long values wrap within the existing formula box. The established bag count, sample reserve, and remaining weight calculations are unchanged. [Shared formatter](app.js#L811)

Local Chromium 156 verification at 390 × 844 covered both calculators, English and Spanish, Light and Dark, a normal calculation, and weights below, at, and above the three-bag boundary. A shortfall with 122 decimal places stayed within the formula box and page. Before-and-after screenshots were captured for all eight calculator, language, and appearance combinations. All 278 existing regression scenarios, two added display scenarios, eight syntax checks, and the Saved Orders browser regression passed. The user accepted Correction 06 into the local candidate. Final physical iPhone verification remains pending.

## Correction 07 status

No scope, approval, or implementation record was found for Correction 07 in the project documents or reviewed Git history.

## Correction 08 — Formula Settings confirmation dialogs

**Implemented locally and awaiting review.** The user authorized replacing the Formula Settings Apply Changes and Restore Defaults browser prompts after reviewing the Quick Seed confirmation reference. Both actions now open one shared modal using the approved Reset warning styles and the existing English and Spanish messages. The dialog title and accept button use the existing action label. The percentage validation alert remains as before.

The modal starts on Cancel. Cancel and Escape return to the editor without writing settings or discarding the entered values. Confirmation runs the existing action for the selected line, crop, and seed type. Apply Changes saves the override and returns to the calculator. Restore Defaults removes the selected override and refreshes the editor. The shared editor also serves Line 3, Line 4, Leg, and Standalone, so those entry points use the same modal. Their calculator screens and calculation rules are unchanged.

### Correction 08 implementation verification

- Chromium 156 passed 84 Line 1 configurations across 1280, 390, and 440 CSS px, English and Spanish, Light and Dark, and all seven accents. Both actions matched Quick Seed Reset's measured card width, color, border, icon, typography, spacing, and button styles. The backdrops matched and the dialogs fit without clipping or horizontal overflow. Before-and-after desktop screenshots and 390 px screenshots cover both actions in English Dark/Blue and Spanish Light/Yellow.
- Cancel and Escape kept the settings, entered values, and unrelated override intact and returned focus to the opener. Apply saved only the selected override and persisted across reload. Restore removed only that override and restored the prior default values after reload. Language switching and the existing invalid-percentage alert passed. Shared-editor interaction checks also passed from Line 3, Line 4, Leg, and Standalone.
- Quick Seed Reset visual properties and Cancel and Reset behavior matched the pre-correction baseline in four desktop and mobile configurations. All 278 existing regression scenarios, two Correction 06 display checks, eight syntax checks, and the Saved Orders browser regression passed. User review and physical iPhone verification remain pending.

### Approval and reference evidence

| Reference | Evidence and approval scope |
| --- | --- |
| Quick Seed Reset | Project Memory explicitly records approval of the Build 30 red-warning dialog and successful Cancel and Reset behavior. Build 30 code and release notes document the warning treatment, neutral Cancel, red Reset, and irreversible-action copy. [Approval record](PROJECT_MEMORY.md#quick-seed-calculator--checkpoint-through-test-build-35-2026-11-26) · [Build 30 source](https://github.com/JerryWebTools/Production-Calculator-Test/tree/9ea8df48cdbc6da68655e04df431fdcba0a6bd07) |
| Quick Seed Saved Orders deletion | Correction 01 designated the existing Quick Seed confirmation as its design reference. Git records the initial custom deletion and replacement dialogs in Build 39. The project record leaves original end-to-end Saved Orders acceptance open. [Correction 01](#correction-01-status) · [Build 39 source](https://github.com/JerryWebTools/Production-Calculator-Test/tree/da6d163e23e2d03e4bc7bb1e7f081bc79ac0e43d) |
| Original visual references | The original approval screenshots and full approval exchange were unavailable in the reviewed materials. Build 30 and Build 39 are recoverable code baselines. The screenshots from this audit show current behavior. No standalone original visual sign-off for the Build 39 delete dialog was located. |

### Current design and comparison

| Attribute | Quick Seed Reset | Quick Seed Saved Orders deletion |
| --- | --- | --- |
| Surface and border | Centered dark card `#141c2a`, translucent red border, black backdrop at 76% opacity | Same dark background and backdrop, solid red border `#ef4444` |
| Icon and typography | Warning glyph on a 40 × 40 px red-tinted tile, pink 18 px title, light 16 px body text | Same warning tile treatment, pink 20 px title, bold saved order name, light 16 px body text with 24 px line height |
| Spacing and buttons | 22 px card padding, 16 px corners, 20 px above actions, 10 px button gap. Neutral outlined Cancel and filled red Reset. | Same card padding, corners, action spacing and gap. Neutral outlined Cancel and filled red Delete Order. |
| English and Spanish wording | Reset this calculation? / ¿Restablecer este cálculo? The warning says the action cannot be undone. Cancel / Cancelar and Reset / Restablecer. | Delete saved order? / ¿Eliminar orden guardada? Shows the selected order name and warns of permanent deletion. Cancel / Cancelar and Delete Order / Eliminar orden. |
| Responsive layout | 440 px card at 1280 × 900 desktop, 354 px at 390 × 844 mobile | 440 px card at desktop, 352 px on mobile. The Spanish mobile title wraps without clipping. |

Chromium 156 compared the current checkout, merged Build 53, and the relevant historical build. The measured colors, borders, icons, typography, spacing, button styling, rendered text, and dialog bounds matched in both languages at desktop Dark/Blue and mobile Light/Yellow. The warning card keeps its own red treatment in both configurations. The dialog markup and ID-scoped CSS match the historical sources. The deletion handler also matches Build 39. Correction 01 intentionally moved the Saved Orders dialog to page level. No unintended changes to Quick Seed were observed in the audited configurations. [Current markup](index.html#L254) · [Reset CSS](styles.css#L836) · [Saved Orders CSS](styles.css#L943)

### Reference audit functional verification

- **Reset.** Cancel preserved the inputs, draft, and saved orders and restored focus to the Reset button. Confirm cleared the order inputs, restored KS and Treating & Packing, and left the saved orders intact. Reload preserved the cleared input state.
- **Saved Orders deletion.** Cancel and Escape preserved both orders, the active inputs, and the draft. Confirm removed only the selected order. The other order and draft survived reload.
- **Keyboard distinction.** In current Chromium and archived Build 30, Escape left Reset open and Tab could move focus outside the overlay. Saved Orders uses a native modal and Escape closed it. The Build 30 behavior predates the recent corrections and is separate from the documented visual approval.
- **Coverage.** Browser screenshots and interaction checks cover English and Spanish at the two stated viewports. The existing Saved Orders browser regression also passed for both Quick Seed and Line 1. Real-device Safari and the original visual approval artifacts were unavailable.


## Correction 09 — Saved Orders mobile overflow

**Implemented locally, pending user review.** A name within the 50-character limit could give the name column a minimum width wider than the card. Line 1's saved-list rules now let the name wrap, including unbroken names, and keep the existing Open and Delete controls at their normal width. At widths up to 375 CSS px, Line 1's Saved Orders input uses narrower horizontal padding and a compact placeholder font. Both placeholder strings, the accessible name, the input font size, and the existing panels and row layout are preserved. The change is scoped to Line 1, and the shared confirmation and storage behavior are unchanged.

Chromium 156 passed 140 configurations across 320, 390, and 440 CSS px portrait, 844 × 390 landscape, and 1280 × 900 desktop in English and Spanish, Light and Dark, and all seven accents. Tests saved and opened short and 50-character names with and without spaces, checked placeholder fit and page width, verified keyboard access to the actions, and exercised Cancel, Confirm, and reload. The new browser checks reproduced placeholder clipping at 320 px and page overflow at 390 px on the pre-correction candidate. Before-and-after screenshots cover 320, 390, and 440 px. All 278 existing scenarios, both Pack All display checks, eight syntax checks, and the Saved Orders browser regression passed. Physical iPhone verification remains pending.

### Pending audit findings

The working checkout and reachable Git history were checked for existing Correction 09–14 assignments before recording these identifiers.

| Correction | Finding | Status |
| --- | --- | --- |
| 10 | Line 1 per-order custom overpack | The user confirmed that custom overpack is for individual orders. The local implementation awaits review. [Correction 10](#correction-10--line-1-per-order-custom-overpack) |
| 11 | Custom sample input appearance | Implemented locally. Line 1 custom sample fields use the approved dark input appearance. |
| 12 | Missing Spanish translations | Implemented locally. The shared Home label, TEST banner, and footer are bilingual. |
| 13 | Remove Last Calculation from Quick Calculator | Implemented locally. Undo remains in the shared Quick Calculator tools. |
| 14 | Fixed Quick Calculator keypad | Implemented locally. The converter uses part of the existing display area and the toolbar and keypad stay fixed during a toggle. |

## Correction 10 — Line 1 per-order custom overpack

The user confirmed that the editable Overpack field is for changes to the current order. Line 1 keeps its fixed rates of 1% Commercial and 0.5% Basic / Parent and Peas / Beans. A valid rate equal to the preset shows the existing Default message. A valid different rate shows **Custom Overpack** or **Sobreempaque personalizado** in a high-contrast warning color. Blank and invalid values show neither message. The Calculation Guide now points to Order Details for per-order edits.

The existing order paths continue to retain the entered rate in the draft and saved order. Reset clears the current order and restores the Commercial preset and its 1% rate, as before. Selecting another seed type loads its preset. Older drafts retain their automatic or zero calculation until the operator edits the field, at which point the edit becomes the current order's rate. Formula Settings, shared components, calculation rules, and storage formats were preserved.

Chromium verification covered both languages, both appearances, all seven accents, and 320, 390, and 1280 CSS px. The warning text had at least 4.52:1 contrast against its accent panel and the three sample row controls stayed aligned. Saved-order and draft checks covered all three presets, custom rates including zero, Cancel and confirm for Reset, reload, live language switching, and unchanged Formula Settings storage. The two historical draft modes also passed. The 278 existing scenarios, two Pack All display checks, ten overpack status checks, eight syntax checks, and the Saved Orders browser suite passed. Physical iPhone verification remains pending.

### Formula Settings overpack dependency

Correction 10 changed the current order hint and guide. Formula Settings still uses one shared editor. It reads rates by line, crop, and seed type, validates both percentage fields, saves them together, and restores the record as a unit. Line 1's current presets and direct edits use the order field. Older Line 1 drafts in automatic mode can still read the keyed override until the operator edits the field. Other calculators also read their own saved rates. A future Line 1-only removal can leave other calculators intact if it preserves older drafts and stored rates and adjusts the editor's validation and confirmation for Line 1. The shared field remains in place.

## Corrections 11–14 — Line 1 appearance and shared Quick Calculator

**Accepted into the local Build 54 candidate, pending physical iPhone verification.**

- **11.** Matched the background, foreground, border, and corners of Line 1 Custom Samples inputs and selects to the approved dark input treatment. Preserved grid sizing, sample labels, and calculation behavior.
- **12.** Completed the documented Spanish gaps in the shared Home label, TEST banner, and footer. Localized Quick Calculator control labels associated with the compact converter.
- **13.** Removed the shared Last Calculation panel. Moved the existing Undo control into the tools row and retained History and saved calculation data.
- **14.** The compact converter sits above the main display, with the input on the left, swap in the center, and a tappable yellow-toned result on the right. Both states use the same display area. Toggling changes the main display height while the toolbar, tools, and keypad keep their positions and sizes. The shared layout applies to the standalone Quick Calculator and every calculator shortcut.

Chromium targeted checks covered 320, 390, and 440 px portrait, 844 × 390 landscape, and desktop, both languages and appearances, and entry from Line 1, Quick Seed, and Home. Verified sample totals, Spanish labels, fixed toolbar and keypad rectangles on toggle, converter input and result transfer, swap, Undo, History, and minimize and restore. Physical iPhone verification remains pending.

One complete post-batch regression run passed all 278 existing scenarios, including all 16 Phase 2.3 corrections, all ten overpack status checks, both Pack All display checks, eight syntax checks, and the Saved Orders browser suite.

## Build 54 release readiness

**Approved for TEST deployment.** Corrections 01–06 and 08–14 are included in the local candidate. The approved Line 1 design changes are implemented and have local browser evidence. Hosted update behavior, physical iPhone verification, and final Line 1 acceptance remain open.

| Disposition | Final UI audit findings |
| --- | --- |
| Closed in the candidate | Saved Orders confirmation and mobile overflow, sample control alignment and dark input styling, Calculation Guide theme, What's New contrast, documented Spanish labels, Pack All boundary explanation, and Formula Settings confirmation dialogs. |
| Closed in the candidate | The Line 1 guide now directs operators to edit custom overpack in Order Details. The existing per-order rates and preset behavior are preserved. Quick Calculator removes Last Calculation, keeps Undo and History, and holds the toolbar and keypad fixed while toggling the compact converter. |
| Deferred for compatibility | Keep Formula Settings Overpack for older Line 1 Auto drafts and stored rates. A future Line 1-only removal must preserve those values and the shared editor and confirmation flows. [Dependencies](#formula-settings-overpack-dependency) |
| Deferred design proposals | The shared 4 px Pack Size and Select Unit offset, a unified Saved Orders panel and any changes to name or replacement rules, and an expanded compact total formula remain outside Build 54. |

The complete working-tree review found no unexplained changes outside the Line 1 corrections, documented shared components, regression coverage, documentation, and release metadata. Shared effects cover What's New, Home and footer localization, Formula Settings localization and confirmations, the Quick Calculator entry points, and the Pack All explanation used by Line 1 and Quick Seed. Line 1-specific sample styling and Saved Orders wrapping stay scoped to Line 1. Defaults, calculation rules and conversion factors, PC as the official seed-count input, and data keys and schemas are preserved. The new Build 54 What's New seen key preserves the previous seen key.

The Build 54 regression run passed all 278 existing scenarios, including the 16 Phase 2.3 cases, plus two Pack All display checks, ten Overpack checks, eight syntax checks, and the Saved Orders browser suite. The prior interaction and visual evidence was reused. Local loopback HTTPS Chromium checked the Build 53-to-54 update in English at 390 px and Spanish at 440 px. Both runs showed the correct release notes, replaced the old service worker cache, and preserved stored data. After an offline reload, Line 1 restored the draft, displayed the saved order, and showed the expected calculation and Pack All explanation.

At release approval, the last verified deployed TEST release was Build 53. The user authorized committing and deploying Build 54 through the TEST release pull request. Verify hosted update behavior and the design on the user's physical iPhone after an authorized TEST deployment, then perform manual functional verification one case at a time. Phase 2.3 manual tare and Extra EA verification remains separate. Line 1 remains the only active calculator.

## Build 55 follow-up

The user reported 33 of 33 Build 54 manual reviews completed. The local Build 55 candidate implements the authorized saved calculation, sample row, Spanish terminology, shared navigation, and icon updates.

| Area | Implementation and evidence |
| --- | --- |
| Saved Calculations | Preserves the original entered inputs including Pack All availability, custom samples, custom overpack, and operation selections, then recalculates on open. A matching ID on the same line opens the Quick Seed confirmation with Replace and Cancel. Browser coverage checks case-insensitive matching, cancel and replacement, legacy saved records, long IDs, and available auto-generated IDs. |
| Custom Samples | Uses aligned size, unit, quantity, weight, and remove controls. The sample row displays `2.000 KG` on one line. Targeted Chromium checks passed at 320, 390, and 440 CSS px. |
| Spanish | Uses Sobreempaque and Sobreempaque personalizado while retaining the existing per-order rates, warning states, and reset behavior. |
| Shared components | The app header integrates Home and calculator navigation. Operations appears as a disabled placeholder. Shared tools, Settings, confirmations, and saved records use the Lucide SVG registry. The Quick Calculator shortcut retains its floating toolbar. |
| Deferred | Formula Settings Overpack remains available for older data. The separate Saved Orders panels, Pack Size and Select Unit offset, and compact total-formula proposal remain deferred. |

The candidate passed 278 existing regression scenarios including all 16 Phase 2.3 corrections, two Pack All display checks, ten Overpack checks, nine syntax checks, and the expanded Saved Orders browser suite. Local HTTPS Chromium verified bilingual What’s New, offline icon loading, and the fixed Quick Calculator keypad at desktop and mobile widths. The user approved release to TEST. All seven accents passed in both appearances, and the Build 54-to-55 PWA upgrade passed in English and Spanish with existing orders, drafts, preferences, and Formula Settings preserved. Build 55 physical iPhone review remains pending.

## Build 56 Phase 3.1 follow-up

Production Details reuses the existing Line 1 collapsible section and Quick Seed result-card hierarchy. It sits immediately above Pack All and begins collapsed. The sample change is limited to the outlined weight and the KG default on new rows. Quick Notes is a shared calculator utility, independent of saved calculations. Later lines keep their existing layouts and calculation behavior. See the [Build 56 checkpoint](PROJECT_MEMORY.md#build-56-line-1-candidate) for timing rules, persistence, privacy, verification, and the release gate.

## Build 57 iPhone follow-up

The user reported 19 completed Build 56 manual checks. Build 57 addresses the reported typography, floating-button space, numeric time and editable date entry, compact downtime, and Quick Notes workflows. Production Details retains the approved placement and Results layout. The Line 1 timing changes cover entry and date resolution. The Quick Notes interface is shared wherever the existing button was available. [Build 57 checkpoint](PROJECT_MEMORY.md#build-57-line-1-candidate)

## Original confirmed defects

| Priority | Component and evidence | Recommended correction for authorization |
| --- | --- | --- |
| High | **Saved Orders deletion.** Line 1 called the shared confirmation while its dialog was inside hidden `#quickSeed`. In Chromium the dialog opened with zero width and its Cancel button was invisible. [Dialog markup](index.html#L254) · [Line 1 Saved Orders](app.js#L397) · [Shared confirmation](app.js#L869) | Correction 01 moved the existing dialog to page level. Browser regression passed. [Verification](#correction-01-status) |
| High | **Overpack, Regular Sample, and Custom Samples.** The user observed vertical misalignment on mobile. The three independent field stacks allowed wrapped labels to shift the controls. The before screenshots at 390 and 440 CSS px showed offsets up to 17 px. [Line 1 controls](app.js#L37) | Correction 02 gives the fields shared rows. Chromium verification passed. [Verification](#correction-02-status) |
| High | **How Was This Calculated?** Legacy `#standaloneGuide` styles painted a neutral header and inset cards inside the accent disclosure. [Disclosure wiring](app.js#L43) · [Legacy styles](styles.css#L251) | Correction 03 applies shared disclosure colors and accent-derived inset surfaces to Line 1. Chromium verification passed. [Verification](#correction-03-status) |
| High | **Pack All intermediate formula.** Compact formatting could show `≈ 3.00 EA` before the exact result of `2 EA` on a shortfall. | Correction 06 implements the approved shared Line 1 and Quick Seed wording. [Approved wording and verification](#correction-06--pack-all-display-precision) |
| High | **What's New build identifier.** The global `.whatsNewVersion` used raw `--accent` on the dialog's neutral `--bg`, creating low contrast in both appearances. [Identifier markup](index.html#L247) · [Dialog CSS](styles.css#L224) | Correction 04 uses the appearance foreground. All 84 Chromium combinations passed. [Verification](#correction-04-status) |
| Medium | **Spanish save field.** Line 1 showed the English optional identifier placeholder while Quick Seed used a translated order-name label. | Correction 05 adds a Spanish placeholder and the Quick Seed name-or-number wording for accessibility. [Verification](#correction-05-status) |

## Proposed improvements and verification items

| Component | Current implementation and recommendation |
| --- | --- |
| Pack Size and Select Unit | Both tools use `.qsPackRow` and equal-height input/unit controls, with bottom-aligned grid cells and a 4 px bottom margin on the input. The unit buttons started 4 px below the input in both tools across the measured widths and languages. Confirm whether this shared offset needs adjustment on both physical phone sizes. [Pack row styles](styles.css#L495) · [Quick Seed markup](index.html#L89) |
| Results, breakdown, and formula hierarchy | Line 1 already shares the result cards and grouped disclosure pattern. Preserve its Treat Only quantities, including Seed + Overpack / EA, and its regular/custom sample split. Compare label hierarchy, KG/LB weights, long values, section spacing, and terminology against Quick Seed. Review whether the compact total formula sufficiently explains overpack and the whole-KG ceiling when read alongside the full guide. [Line 1 result layout](app.js#L41) · [Calculation outputs](app.js#L131) · [Line 1 guide](app.js#L217) |
| Saved Orders layout | Line 1 styles the save controls as a Quick Seed panel while rendering records in the separate legacy `#saved` section. Consider matching Quick Seed's unified presentation with the same Line 1 record source. Verify an empty list, one and multiple records, long names, and records created by earlier builds. [Line 1 save container](app.js#L45) · [Saved list markup](index.html#L243) |
| Reset and Quick Calculator | Line 1 already uses the shared Reset dialog and floating Quick Calculator. Reuse these entry points. Extend smoke coverage to complete draft restoration and clearing, focus return, minimize/restore, and narrow-phone navigation in both languages. [Reset and storage](app.js#L47) · [Quick Calculator navigation](app.js#L429) · [Reset confirmation](app.js#L1152) |
| Custom sample editor and Pack All states | Line 1 has multiple sample rows with size, unit, EA, and row totals. Quick Seed takes one sample mass. Keep the Line 1 editor and reserved-samples card. Check wrapping, numeric keyboard, row removal, Done, dynamic Pack All placeholder, empty and invalid states, sample shortfall, and surplus and remainder messaging. [Custom sample controls](app.js#L37) · [Pack All results](app.js#L739) |

## Decisions awaiting approval

- The user accepted the shared Pack All boundary explanation in the local Line 1 candidate. Physical iPhone verification remains pending.
- If aligned controls require a different narrow-screen arrangement, review an actual EN/ES mockup or candidate before adopting a stacked layout or changing labels. Confirm Pack Size and Select Unit alignment against Quick Seed before opting into a shared layout change.
- The optional Calculation ID and separate Saved Orders panels remain. Build 55 authorizes duplicate replacement with confirmation, following the existing Quick Seed pattern.
- Keep the provisional 5 KG Peas/Beans regular sample default, existing calculation semantics, and both conversion factors. Treated-material input and sample basis, rounding and Pack All, historical operator formula and SAP label precision, and Bulk reference discrepancies are tracked separately. [Calculation investigations](SEED_CALCULATION_RULES.md#unresolved-calculation-baseline) · [Operator formula and SAP label investigation](SEED_CALCULATION_RULES.md#pending-operator-formula-and-sap-label-investigation)

## Prioritized implementation plan

1. **Restore Saved Orders deletion.** Correction 01 is implemented and tested. User review is pending.
2. **Align the order controls and repair contrast.** Corrections 02, 03, and 04 address sample controls, the guide theme, and the shared What's New identifier. User review is pending. Pack Size and Select Unit remain a follow-on item.
3. **Review the local Line 1 candidate.** Correction 05 implements the approved Line 1 and Formula Settings terminology. The user accepted Correction 06 into the local candidate. Correction 08 adds the shared Formula Settings confirmations and awaits review. Physical iPhone verification remains pending.
4. **Run acceptance checks and present Line 1 for approval.** Keep the build and verification evidence with the candidate. Advance only after explicit user approval of Line 1 appearance and behavior.

### Acceptance checklist

- Compare both screens using Blue, Red, Green, Yellow, Pink, Gray, and Black in Light and Dark. Check Yellow foregrounds, the neutral modal contrast, and English and Spanish wrapping on desktop, a regular iPhone, and iPhone 17 Pro Max. Check portrait and landscape, long numbers, tap targets, and iOS keyboard and input zoom. Record Safari and Home Screen results separately where tested.
- Verify order fields, unit selection, sample controls, result cards, calculation breakdown, and formula guide in EN/ES. Exercise Reset cancel/confirm, Saved Orders save/open/delete and reload, Quick Calculator minimize/reopen/close and focus return, and existing drafts and preferences.
- Verify Pack All below, at, and above a whole-bag boundary, as well as empty inventory, insufficient inventory for samples, and remainder and shortfall/surplus states. Preserve the existing exact arithmetic and run all 278 regression scenarios and eight syntax checks after implementation. Preserve the production-line factor of **2.2046 LB/KG** and the Quick Seed factor of **2.2046226218487757 LB/KG**, along with existing storage keys and record schemas.
- Record the pending Phase 2.3 tare and Extra EA manual work separately from Line 1 acceptance. Record visual and functional user approval before beginning Line 3. Bulk Line remains paused.
