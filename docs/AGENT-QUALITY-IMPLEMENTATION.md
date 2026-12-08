# Agent quality and latency implementation

## Approved understanding
Improve the existing notebook generators for CVs, factual case stories, notes and presentations. Preserve the current stack, pricing, authenticated ownership, quotas and undo behavior. Real documents use supplied facts only; fictional examples require an explicit request. Compact means readable, not clipped or tiny text. Performance means fewer dependent calls and prompt tokens, not zero provider latency.

## Decisions
- Keep current model defaults; no unapproved paid-model upgrade.
- Add a shared factual/editorial policy and remove instructions to manufacture CV metrics or personal details.
- Preserve new CV layouts already being edited in this checkout.
- Parallelize only stages with independent inputs; retain review gates and cancellation.
- Prefer deterministic content/layout checks over extra routine AI reviewers.
- Validate with mocked pipeline regressions, content fixtures, typecheck, lint, tests and production build. Live evaluations are separately labelled, never inferred from unit tests.

## Research
- Anthropic, Building effective agents: simple composable patterns, task routing, independent-stage parallelization, and explicit evaluation gates. https://www.anthropic.com/research/building-effective-agents
- AI SDK streamText reference: streaming, bounded steps, cancellation and usage reporting. https://ai-sdk.dev/docs/reference/ai-sdk-core/stream-text

## Constraints and risks
AI factuality cannot be guaranteed solely by prompting. Numeric/source validation catches specific presentation errors, not every unsupported natural-language claim. Bangla wrapping must preserve script shaping and >=1.7 line-height. No database migrations or deployment are part of this implementation. Existing user edits remain intact.
