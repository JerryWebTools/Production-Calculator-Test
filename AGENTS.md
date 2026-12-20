# Instructions for coding assistants — Production Calculator

These instructions apply to this TEST repository. Start with the [project index](README.md), [current decisions](PROJECT_MEMORY.md#current-decision-and-verification-status), [design system](DESIGN_SYSTEM.md), [calculation reference](SEED_CALCULATION_RULES.md), and [changelog](CHANGELOG.md). Check the affected implementation before planning or editing.

## Scope and approvals

1. Confirm the checkout, current build and Git status. Group related user-authorized corrections into one build in `Production-Calculator-Test`. Keep edits within the authorized scope. Unrelated improvements, refactoring, features, and design changes require explicit approval. Report unrelated issues separately.
2. Work on one calculator at a time in this order: Line 1, Line 3, Line 4, Leg, Standalone. Quick Seed Calculator is the approved design reference. Carry forward previously approved requirements and preserve PC as the official seed-count input and all 16 Phase 2.3 corrections. Disclose unavoidable shared-component effects. [Development workflow](PROJECT_MEMORY.md#development-sequence-and-approval)
3. Keep Bulk Line development paused until the user explicitly resumes it. Production work and promotion require separate, explicit user authorization. Commit, push, merge, and deployment actions must follow the authorization for the current task.
4. Preserve working line-specific formulas, defaults, units, and rounding unless a calculation change is explicitly approved. Preserve `F=2.2046` in the existing legacy paths and the separately documented Quick Seed factor in its path. See [open calculation decisions](SEED_CALCULATION_RULES.md#unresolved-calculation-baseline).
5. Preserve saved orders, drafts, user preferences, formula settings, calculation history, and compatibility with existing stored data. Obtain explicit approval before any storage migration or destructive operation.

## Calculator release workflow

1. Review approved design requirements, compare the current screen with Quick Seed, and identify missing or inconsistent elements. Complete the approved design while preserving calculator-specific functionality, then run regression and browser checks.
2. Obtain user approval before committing or deploying to TEST. Verify the deployed TEST build and design on the user's physical iPhone.
3. Codex owns comprehensive automated functional, regression and visual-consistency checks. Focus physical iPhone review on usability, appearance and device-specific behavior. Reuse completed evidence and give focused device steps with complete inputs and expected results where applicable.
4. Obtain final user approval of the design and functional verification before starting the next calculator. Keep LIVE untouched.

## Implementation and verification

1. Use Quick Seed Calculator as the approved visual and functional reference. Compare the approved demo or visual reference with the actual `#quickSeed` implementation, including `.qsPanel`, `.qsField`, `.qsTotalCard`, and `.qsSmallCard`. Preserve approved interfaces and visual consistency across modules. Do not improvise, reinterpret, or redesign approved interfaces. Use the centralized standard to resolve deviations across implementations. Request a decision only for an unresolved operational or design requirement that affects implementation. Reuse the full-panel theme treatment, including the Yellow foreground exception, and verify typography, wrapping, and iPhone input sizing. See the [visual acceptance checklist](DESIGN_SYSTEM.md#design-acceptance-checklist).
2. After application code changes, run every existing regression script in the [test inventory](README.md#automated-checks), plus applicable syntax checks and any new or affected tests. Never weaken or remove a test or modify its expected results merely to make it pass. Use the [verification matrix](PROJECT_MEMORY.md#pending-verification) to identify applicable browser, device, theme, language, persistence, and offline checks.
3. Review the diff against the authorized scope. Report implementation completed, automated tests passed, visual verification pending, user approval pending, and release approved as separate statuses where applicable. State which checks ran, their results, and any blockers or limitations. Mark a feature fully verified only when all required checks have passed. Record explicit user visual and functional approval before closing a section.
4. After implementation, record the exact scope, reference, checks and approval status in [CHANGELOG.md](CHANGELOG.md). Update [PROJECT_MEMORY.md](PROJECT_MEMORY.md) with current decisions and pending work while retaining historical approvals.

## Release controls

For an authorized TEST release, follow the [release protocol](PROJECT_MEMORY.md#release-protocol) and synchronize the existing build identifiers, bilingual release notes, and cache markers described in the [Quick Seed checkpoint](PROJECT_MEMORY.md#quick-seed-calculator--checkpoint-through-test-build-35-2026-11-26). Verify the served build before recording hosted verification. Preserve the current identifiers during documentation-only work. Production promotion requires user testing and explicit approval.
