# Production Calculator — Design System
Updated December 19, 2026. Mandatory for all remaining calculator work in TEST.

## Source of truth and precedence

1. The latest explicit user approval governs the component and operation it names. This document consolidates those approvals. [Project Memory](PROJECT_MEMORY.md) · [Line 1 approval and correction history](LINE_1_AUDIT.md)
2. Use the approved Quick Seed checkpoints (Build 35 visual reference and Build 38 theme approval) and later approved component checkpoints listed below. Use current code and screenshots to locate reusable components and detect drift. A current calculator screen alone does not establish an approval.
3. Preserve line-specific behavior in the calculation reference and verified source. A shared visual control can have different inputs, units, defaults, storage and outputs. Resolve conflicts from recorded approvals before requesting a decision. [Calculation rules](SEED_CALCULATION_RULES.md)

## Mandatory component standards

| Component | Required treatment | Reference |
| --- | --- | --- |
| Navigation and icons | Home uses Refresh, Operations and Settings. Operations remains a disabled placeholder. In calculators use Back, Home and Settings. Preserve the mode selector and correct return route. Use the shared Lucide SVG registry, including Save and Trash 2. Keep icon and text alignment, named icon-only actions, and the Quick Calculator shortcut with its existing floating, fixed keypad behavior. | Build 55 navigation, Line 1 corrections 13–14, shared header and `icons.js` |
| Buttons, fields, typography and spacing | Use the full Quick Seed accent input and results panels, with a subtle accent border and rounded nested cards. Keep readable field labels, a consistent dark editable-field treatment inside accent panels, visible focus, matching heights for paired controls, and clear alignment. Use the approved hierarchy for headings, helper copy and results. Keep destructive actions visually distinct. | Quick Seed `.qsPanel`, `.qsField`, `.qsTotalCard`, `.qsSmallCard`; Line 1 corrections 02 and 11 |
| Pack Size, units, tare and quantity | Use a labeled, aligned Pack Size and unit group. Reuse accessible unit selectors with an obvious current selection. Adjacent number and unit fields share the same visual height and baseline. Preserve accepted units, conditional PC, and calculator-specific requirements. Pair tare value and tare unit where applicable. Keep steppers consistent and distinguish informational suggestions from entered values. | Quick Seed Pack Size and unit group; Build 54 recorded the proposed 4 px offset as deferred, so it is not an approved pixel target |
| Results cards | Lead with the primary result and prominent KG, with smaller secondary LB. Name base seed, fill target and gross bag weight according to the value each card represents. Display a compact calculation formula where already approved or applicable to the adopted result pattern. Preserve the line’s precision and rounding. | Quick Seed result hierarchy and Build 60 Line 3 weight labels |
| Custom Samples | Align Size, Unit, Quantity, Weight and remove. Use dark fields and the outlined, single-line calculated weight. Use Add Sample / Agregar muestra, and retain existing defaults, supported units and validation per calculator. | Builds 55–57 and Line 1 correction 11 |
| Custom Overpack | Where a per-order control is approved, show the preset or a high-contrast Custom Overpack / Sobreempaque personalizado status for a valid different value, including zero when applicable. Preserve the current order, save and reset behavior. This control does not grant approval to add direct overrides or change defaults on another line. Show the applicable rate and identify modified or saved rates in settings-based flows. | Line 1 correction 10; Build 60 historical rates and Formula Settings behavior |
| Pack All Calculator | Use the approved collapsed/expanded presentation as applicable, a localized availability label and example, and clear complete bags, remaining seed and order difference results. Distinguish sample reserve and use the existing precision-aware explanation near integer boundaries. Preserve each calculator’s actual inventory basis, accepted units and comparison quantity. | Quick Seed and Line 1 correction 06; Build 60 Pack All explanation |
| Calculation Breakdown and guide | Reuse consistent icon, descriptive header, chevron and expandable panel. Group details into meaningful sections. Present exact operational labels and explain rounding without silently changing the calculation. | Quick Seed `.qsDisclosure` and `.qsInfoCard`; Line 1 correction 03 and Build 60 |
| Saved Calculations | Use the approved compact saved-item pattern with a readable ID, operation or context, summary and clearly accessible Open and Delete actions. Long IDs and expanded details wrap without pushing actions outside the viewport. Localize counts and empty states. Preserve per-calculator identity and storage rules, including operation-scoped duplicates where approved. | Line 1 correction 09, Build 55 and Build 60. A single combined Saved Orders panel remains deferred. |
| Confirmation dialogs | Reuse the centered warning card, icon, visible Cancel and explicit action. Reuse the approved destructive red action, outlined Cancel, focus behavior and localized copy for reset, deletion, replacement and Formula Settings where applicable. | Quick Seed confirmations and Line 1 corrections 01 and 08 |
| Production Details | Start collapsed and place above Pack All where present, otherwise after the main results. Keep compact time/duration rows, Now, Start Date and Finish Date under matching times, Dates at the right of the applicable stage/period/event heading, and Comments below the date fields. Keep the total and deduction pair above the four secondary metrics in a 2 × 2 grid. Reuse the timing engine and confirm the operation’s run semantics before adopting policy. | Builds 56–60 and `production-details.js` |
| Quick Notes | Keep shared full-screen editing, existing formatting, local notes and independent light/dark paper preference. Keep the floating launcher without a permanent footer and ensure it does not cover actions at reachable scroll positions. Unchecked boxes follow note paper in editing and saved views. Preserve checked accent and states. | Builds 56–60; `quick-notes.js` |
| Bilingual terminology | Cover labels, aria names, dynamic results, examples, validation, notices, dialogs and singular/plural. Use Sobreempaque and Sobreempaque personalizado, Chícharos and Frijoles for supported crops, and Básica / Parental where that seed type applies. Retain KG, LB, EA, KS, MS and PC as unit or domain abbreviations. Distinguish those symbols from translated headings such as Kilogramos and Libras. | [Approved settings copy](LINE_1_AUDIT.md#approved-formula-settings-translations) and Builds 55–60 |
| Appearance and accents | Use shared background, foreground, edge and input variables for Light and Dark. Verify Blue, Red, Green, Yellow, Pink, Gray and Black in both. Yellow (#FACC15) uses dark foreground on the accent. True Black (#000000) remains a separate accent. Other accent panels use the approved light foreground. Check text, borders, icons and selectable states on actual panels. | Build 38 accent approval and shared theme tokens |
| Responsive behavior | Validate 320–440 CSS px portrait, landscape and desktop, with special attention to safe areas, overlays, long IDs, localization, dates, no horizontal scrolling and keyboard entry. Use legible mobile input text at 16 px or greater and touch targets appropriate to the approved control hierarchy. Compare the full reference and target panels in matching theme and language. | Build 38 and Builds 54–60 browser evidence |

## Visual reference evidence

Quick Seed is the approved reference for whole-panel hierarchy, input/results treatment, Reset, Saved Orders, disclosures and Pack All. Use the later approved components for navigation, custom sample rows, Production Details and Quick Notes. The [confirmation audit](LINE_1_AUDIT.md#approval-and-reference-evidence) preserves the scope of dialog approvals. Locate assets by their recorded build, screen, theme and approval scope. Treat historical screenshot-based proposals and unresolved operational decisions as pending until approved.

## PO Weight Calculator — currently agreed design
- Screen and Home title: PO Weight Calculator; field: PO Required (KG).
- Start with four boxes; rows: number, editable Gross, editable Tare, computed Net, remove control. No SU names.
- Net = Gross − Tare, updated live; `+ Add Box` below rows, before Total Net.
- One displayed decimal for weights in this tool. Internal calculations retain precision. KG prominent, LB smaller/secondary in Total Net. Singular/plural box counter.
- Last Box Allocation presents PO and Return results; Calculation Breakdown is expandable; Reset requires confirmation.
- Full-panel accent theme must match Quick Seed Calculator. The user has not yet approved the latest visual result; treat it as pending verification.
- Keep Bulk Line paused unless user explicitly resumes it.

## Design acceptance checklist
1. Inspect `PROJECT_MEMORY.md`, this file, `AGENTS.md`, and relevant existing source before editing.
2. Identify and name the exact existing reference component.
3. Confirm authorized scope and group related corrections into one TEST build where possible.
4. Check Home/header/nav, full input panel, inputs, results panel, nested result cards, numbers/units, actions, and expanded details against reference.
5. Check Settings accent choices, light/dark, English/Spanish, iPhone responsive and input zoom; run available regression checks.
6. Record Codex’s automated functional and visual checks separately from the user’s device-specific usability, appearance and behavior checks. Carry previous approvals forward. [Approval process](PROJECT_MEMORY.md#development-sequence-and-approval)
7. Update `CHANGELOG.md` and `PROJECT_MEMORY.md` for each accepted implementation.

## Settings appearance (approved 2026-11-21)
- Separate Appearance (Light and Dark only) from Accent Color (visual swatches); do not add an OLED appearance mode without explicit authorization.
- Yellow accent `#FACC15`; Black accent true `#000000` (not gray). Preserve EN/ES and stored preferences.

- Yellow accent `#FACC15` must use near-black text on yellow backgrounds (buttons, headings, results); other accents retain their existing foregrounds. Preserve legibility of dark input fields.
