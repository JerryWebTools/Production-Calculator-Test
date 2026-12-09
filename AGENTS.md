# Instructions for coding assistants — Production Calculator

These instructions apply to this TEST repository. Start with the [project index](README.md), [current decisions](PROJECT_MEMORY.md#current-decision-and-verification-status), [design system](DESIGN_SYSTEM.md), [calculation reference](SEED_CALCULATION_RULES.md), and [changelog](CHANGELOG.md). Check the affected implementation before planning or editing.

## Scope and approvals

1. Confirm the checkout, current build and Git status. Work on one user-authorized change at a time in `Production-Calculator-Test`. Keep edits within the authorized scope. Unrelated improvements, refactoring, features, and design changes require explicit approval. Report unrelated issues separately.
2. Follow the latest recorded user approval. Treat implementation, test results, and user acceptance as separate evidence. Ask for clarification when a conflict affects the requested change.
3. Keep Bulk Line development paused until the user explicitly resumes it. Production work and promotion require separate, explicit user authorization. Commit, push, merge, and deployment actions must follow the authorization for the current task.
4. Preserve working line-specific formulas, defaults, units, and rounding unless a calculation change is explicitly approved. Preserve `F=2.2046` in the existing legacy paths and the separately documented Quick Seed factor in its path. See [open calculation decisions](SEED_CALCULATION_RULES.md#unresolved-calculation-baseline).
5. Preserve saved orders, drafts, user preferences, formula settings, calculation history, and compatibility with existing stored data. Obtain explicit approval before any storage migration or destructive operation.

## Implementation and verification

1. Use Quick Seed Calculator as the approved visual reference. Compare the approved demo or visual reference with the actual `#quickSeed` implementation, including `.qsPanel`, `.qsField`, `.qsTotalCard`, and `.qsSmallCard`. Preserve approved interfaces and visual consistency across modules. Do not improvise, reinterpret, or redesign approved interfaces. If a required demo or visual reference cannot be recovered, request clarification before implementing the UI change. Reuse the full-panel theme treatment, including the Yellow foreground exception, and verify typography, wrapping, and iPhone input sizing. See the [visual acceptance checklist](DESIGN_SYSTEM.md#design-acceptance-checklist).
2. After application code changes, run every existing regression script in the [test inventory](README.md#automated-checks), plus applicable syntax checks and any new or affected tests. Never weaken or remove a test or modify its expected results merely to make it pass. Use the [verification matrix](PROJECT_MEMORY.md#pending-verification) to identify applicable browser, device, theme, language, persistence, and offline checks.
3. Review the diff against the authorized scope. Report implementation completed, automated tests passed, visual verification pending, user approval pending, and release approved as separate statuses where applicable. State which checks ran, their results, and any blockers or limitations. Mark a feature fully verified only when all required checks have passed. Obtain user visual approval before marking a design complete.
4. After implementation, record the exact scope, reference, checks and approval status in [CHANGELOG.md](CHANGELOG.md). Update [PROJECT_MEMORY.md](PROJECT_MEMORY.md) with current decisions and pending work while retaining historical approvals.

## Release controls

For an authorized TEST release, follow the [release protocol](PROJECT_MEMORY.md#release-protocol) and synchronize the existing build identifiers, bilingual release notes, and cache markers described in the [Quick Seed checkpoint](PROJECT_MEMORY.md#quick-seed-calculator--checkpoint-through-test-build-35-2026-11-26). Verify the served build before recording hosted verification. Preserve the current identifiers during documentation-only work. Production promotion requires user testing and explicit approval.
