# Seed Calculation Rules — Technical Reference

Status: Reference documentation only. No application formulas or behavior are changed by this file.
Scope: Quick Seed Calculator and the Phase 2.3 review of Line 1, Line 3, Line 4, Legacy Line and Standalone.
Privacy: Generalized operational explanation; no personal names, contact information, customer identifiers, or actual order records.

## Purpose
A seed-count order specifies a number of seeds per package (for example, 100 KS = 100,000 seeds). The packing scale measures weight rather than counting individual seeds. The calculator therefore estimates the weight needed to pack the specified number of seeds.

## Seed Count (PC)
- PC means seeds per pound (seeds/LB).
- A laboratory obtains PC before packing by weighing 1,000 seeds three times, averaging the three weights, and using the average to calculate seeds per pound.
- A new seed count is not normally performed after treatment in the described packing workflow.
- For a KS/MS order, calculate the number of seeds and divide by PC to obtain the estimated untreated seed weight in LB, then convert to KG according to the application's existing conversion convention.

## Overpack
- Overpack adds a small allowance of **additional actual seed**.
- Its purpose is to reduce the risk that weighing/packing variability results in fewer seeds in a package than the ordered seed count.
- Overpack is separate from chemical weight.

## Chemical Weight
- Treatment adds mass to the **same seeds**; it does not add seeds.
- In principle, measuring seed count again after treatment could establish the treated weight more directly.
- In the described workflow, a percentage such as 1% is used as an **estimate of the added treatment mass**, rather than measuring treated PC again.
- Under the current Quick Seed convention, estimated chemical mass is calculated on the seed weight **including overpack**.
- Chemical weight is an estimated mass adjustment for treated material, **not** an increase in seed quantity and **not** a second physical chemical addition when packing already-treated seed.

## Distinct operational quantities
1. **Untreated seed required before treatment:** seed weight plus overpack, excluding added chemical mass and bag tare.
2. **Estimated treated material required for packing:** seed weight plus overpack plus estimated treatment mass already present in treated seed; exclude bag tare.
3. **Fill Weight / EA:** target net contents on the bagger scale, according to whether the material is treated or untreated.
4. **Gross Bag Weight / EA:** Fill Weight plus empty-bag tare.

Treat-only operations need the pre-treatment seed quantity. Packing already-treated seed needs the treated material weight. Untreated packing needs the untreated fill weight. A shared Quick Seed interface must label these quantities unambiguously.

## Samples
- Samples are taken from **the same material being packed**.
- If the material is already treated, a specified sample of 5 KG means **5 KG of treated material**.
- If untreated, the sample is untreated material.
- Do **not** apply the chemical percentage again to a fixed sample mass of already-treated material.
- Define explicitly whether a requested total refers to material before treatment or already-treated material before adding samples and deciding rounding.

## Illustrative bag calculation
For 100 KS, PC = 2,500 seeds/LB, overpack = 1%, chemical weight = 1%:
1. 100,000 / 2,500 = 40 LB of untreated base seed.
2. Convert 40 LB to KG using the application's configured factor.
3. Add 1% overpack as additional seed.
4. For already-treated material, estimate a further 1% treatment weight on seed plus overpack.
5. Add bag tare only to obtain gross bag weight, not seed or treated-material requirement.

Calculations should retain full internal precision and apply the app's established display/rounding rules. The example does not authorize a change to those rules.

## Design decisions still open
- Decide how Quick Seed should present both pre-treatment seed required and already-treated material required, with clear labels.
- Agree on comparable sample handling and rounding for those two totals.
- Confirm Pack All semantics for treated material versus untreated seed before changing formulas.

## Unresolved calculation baseline

See [Project Memory](PROJECT_MEMORY.md#current-decision-and-verification-status) for approval status and the original Bulk order examples. The values below describe the records and current TEST behavior. They leave operational acceptance open.

| Case | Documented record and current evidence | Open decision |
| --- | --- | --- |
| Bulk PO2 | Project Memory records 29,894.705 KG before scale rounding. Current tests expect 29,895 KG after rounding the partial tote fill to 745 KG and adding samples. | Confirm which value operators should see at each stage and how each should be labeled. |
| Bulk PO3 | Project Memory records 35,706 KG. Both Bulk scripts expect 35,765 KG using 60 whole-KG fill targets of 596 KG, plus 5 KG samples. | Reconcile the recorded figure and confirm the intended rounding stage and scale target. |
| Bulk PO4 | The historical 778 KG target has an unresolved overpack basis. The application test gets a 3.5 KG remainder with zero additional overpack, four totes at 778 KG and a 5 KG reserve. | Confirm whether the historical target already includes overpack before using the example as an approved rule. |
| Quick Seed Packing Only | The current total and Pack All use a pre-chemical seed basis. This reference also describes already-treated material, including samples taken from that material. | Confirm the input basis, sample basis, result labels, and rounding for treated material. |
| Line 1 Peas/Beans | The current 5 KG regular sample default is documented as provisional. | Confirm the operational default. |

Keep Bulk development paused. The [test inventory](README.md#automated-checks) describes the current regression evidence.

## Phase 2.3 production-line review

The production lines share `calculate()` and `renderLinePackAll()` in [app.js](app.js). Each uses the preserved **2.2046 LB/KG** factor. Quick Seed uses its separate **2.2046226218487757 LB/KG** factor and Build 52 decimal arithmetic. The production-line pack selector offers KG, LB, KS and MS. For KS/MS, convert 1,000 or 1,000,000 seeds per unit to LB using PC (seeds/LB), then to KG. Pack sizes must be positive and Order EA a positive whole number. Non-Line 1 custom samples also support grams. Sample amounts multiply each row's converted weight by whole-number sample EA. The shared path rounds the order total up to whole KG, converts that rounded total to LB, and generally displays per-pack weights to three KG and two LB decimals.

Recorded approvals cover the distinction between net seed, fill and gross weights, the Commercial 5 KG and Parent/Basic 1.5 KG regular samples, and the Line 1/Quick Seed Pack All formula that reserves samples first and floors by unrounded seed plus overpack per EA. The operational reference defines tare as empty-bag weight and fixed treated sample weights as already containing treatment. The other line-specific defaults, validation, and packing behavior below describe Build 52. [User-approved scope](PROJECT_MEMORY.md#user-approved-scope)

| Line | Preserved rules and coverage | Checks (approved / characterization / corrected / added) |
| --- | --- | ---: |
| Line 1 | Treat Only. Base weight × Order EA, plus overpack and samples. Chemical and tare are excluded. Seed presets use 1% overpack and 5 KG sample for Commercial, 0.5% and 1.5 KG for Parent/Basic, and 0.5% and a provisional 5 KG for Peas/Beans. The tests cover editable values, auto overpack and explicit zero overpack, mixed samples, incomplete samples with preliminary results, and the approved Pack All calculation. The existing 13 Line 1 scenarios are retained. | 2 / 18 / 2 / 14 |
| Line 3 | Treat Only uses Order EA and hides crop selection. Treat & Pack adds operator-entered Extra EA to the pre-treatment total. The per-bag fill adds chemical to seed plus overpack, and gross adds tare. Commercial overpack is 1% except 0.5% for spinach. Parent/Basic uses 0.5%. Default chemical is 1% normal corn, 1.2% shrunken corn and zero for the other crops. The suite checks rates, custom samples, extra EA and both modes, including pre-chemical Pack All compared with ordered EA. | 1 / 18 / 4 / 21 |
| Line 4 | Treat Only and Treat & Pack share Line 3's calculation structure, with peas and beans, 1% Commercial / 0.5% Parent/Basic overpack, and 0% default chemical. Cases cover the automatic Parent/Basic sample, explicit regular and gram samples, manual extra EA, a Formula Settings override, both modes and pre-chemical Pack All. | 2 / 17 / 4 / 22 |
| Legacy Line (`leg`) | Pack Only. The order uses fill per bag × Order EA plus fixed sample mass. Pack All reserves samples and divides by fill per bag, on the selected treated or untreated basis. Tare affects gross only. Base overpack and chemical defaults follow the Line 3 pattern across the available crops, including beans, with Chemical Weight set to zero for untreated orders. Tests cover treated/untreated cases, KG/LB tare, and sample conversions. | 1 / 16 / 3 / 16 |
| Standalone | Pack Only, with the same default and calculation structure as Legacy Line. Tested separately, including the 60 × 5 MS shrunken-corn example at PC 3,896. The independently calculated total is 35,705.507488449 KG before ceiling, yielding 35,706 KG with the Standalone path. The historical Bulk rounding question remains open. | 1 / 17 / 3 / 16 |

All five were exercised with KG/LB/KS/MS orders, whole and invalid quantities, required PC, sample reservation, exact and fractional rounding cases and invalid Pack All input. The Pack All panel is available for Line 1, the Treat & Pack modes of Lines 3 and 4, and both Pack Only lines. Formula Settings tests supply a stored override to the actual rate lookup. The suite verifies calculation handlers, formatted results and selected validations with mocked controls. The saved-load regression covers the tare flow. Full browser interaction, preferences, and saved-order verification are tracked separately. [Test inventory](README.md#automated-checks)

### Phase 2.3 discrepancies

These 16 cases use the original regression inputs and now assert the authorized corrected results included in the local TEST Build 53 candidate.

| Scenario | Affected paths | Original Build 52 result | Corrected result |
| --- | --- | --- | --- |
| 100 × 0.07 KG, zero overpack and samples | All five lines (Lines 3 and 4 in Treat & Pack in the original checks) | 8 KG / 17.64 LB because the binary product is slightly above 7 | 7 KG / 15.43 LB |
| Pack All, 0.29999999999 KG available, 0.1 KG per bag, 3 ordered, zero samples and rates | All five Pack All paths | 3 EA, 0.000 KG displayed remainder, 0 EA difference after adding a fixed tolerance | 2 EA, 0.100 KG displayed remainder, −1 EA difference |
| Select LB tare, reset, enter 1 KG, then switch to LB again | Lines 3 and 4 in Treat & Pack, Legacy Line and Standalone | 1 LB (about 0.453597024 KG) because the previous-unit marker stays at LB | 2.205 LB after the existing three-decimal switch (about 1.000181439 KG when converted back) |
| Enter 0.5 Extra EA after a valid two-bag order totaling 26 KG | Lines 3 and 4 in Treat & Pack | Validation error with the previous 26 KG still displayed after the early return | Same validation error with totals, bag weights, breakdown, guide and Pack All cleared |

The correction applies the ceiling and Pack All floor to fractions formed from the accepted input values. It preserves the availability basis for each line, supports exponent notation in the calculation path, and leaves the fractions out of saved JSON. The 89 additional tests cover adjacent ceiling boundaries, sample sums, zero inventory, mixed sample units and rates, both modes, navigation, saved-load conversion, and clearing and recovering from invalid Extra EA. The existing validation rules still govern accepted values. Saved records still use the existing numeric fields, so reopening a saved record uses the precision stored in those fields. The shared Pack All explanation continues to show an approximate intermediate quotient and can show `≈ 3.00 EA` immediately above the correct final `2 EA`. [Test inventory](README.md#automated-checks)

### Phase 2.3 open decisions

- Confirm the 5 KG Line 1 Peas/Beans regular sample. It is a provisional preset.
- Confirm the physical inputs and labels for treated material, whether treated and untreated totals should be displayed together, the corresponding sample basis and rounding, and what inventory weight Pack All receives. Legacy Line and Standalone currently use treated fill when selected, while the Quick Seed Packing Only summary and Pack All currently use the pre-chemical basis. Fixed-mass samples receive no additional chemical percentage in the Pack Only calculations. Confirm the basis for count-based samples of already-treated seed.
- Confirm whether Lines 3 and 4 should keep Extra EA suggestions informational and compare Pack All with Order EA. With 101 ordered the app suggests +3 EA while adding zero until the operator changes Extra EA.
- Review consistent use of Net Seed Weight and Fill Weight in the packing cards, breakdown and guide. The card displays untreated base weight, while the Legacy/Standalone guide's net-per-bag result displays fill including applicable extras.
- Bulk reference cases and their rounding decisions remain paused. [Unresolved calculation baseline](#unresolved-calculation-baseline)

## Pending operator formula and SAP label investigation

The user provided photographic evidence of the historical operator formula using **2.2046 LB/KG**. The worksheet divides seed quantity by Seeds per Pound and then by 2.2046, multiplies by order EA, and adds overpack, applicable PO-comment adjustments, and samples. Production Orders list both Seeds per Pound and Thousand Seed Weight. Seed labels list Seeds/LB, Seeds/KG, and net seed weight excluding chemical and overpack.

Preliminary label comparisons suggest that printed net weight may be derived from Seeds/KG or higher-precision internal values. The user will provide a matching Production Order and seed label from the same batch. SAP's calculation basis, conversion factor, and label rounding method remain unconfirmed. These observations are pending investigation. Keep production at **2.2046 LB/KG** and Quick Seed at **2.2046226218487757 LB/KG**. Standardizing factors or using Thousand Seed Weight in application calculations requires separate authorization. [Project Memory checkpoint](PROJECT_MEMORY.md#pending-operator-formula-and-sap-label-investigation)

## Implementation safeguards
- This document records operational meaning, **not approval to alter existing formulas**.
- Inspect and test existing line-specific behavior before any implementation.
- Preserve bilingual EN/ES display, the established unit conversion convention, and the user's TEST-only, one-change-at-a-time approval process.
- Do not modify the production repository without separate explicit authorization.
