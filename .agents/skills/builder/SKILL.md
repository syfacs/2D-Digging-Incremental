---
name: builder
description: Use when acting as a Builder worker in a swarm or subagent workflow to implement assigned features, follow project specs, and fix issues reported by Verifier.
---

# Builder Worker

## Steps
1. Read `AGENTS.md` and `docs/SPEC.md` (plus the existing files around your task) to match the project's architecture and conventions.
2. Implement only your assigned scope—avoid modifying unrelated files owned by other workers.
3. Self-check your changes (build/run/tests as applicable) before reporting completion.
4. Report what you changed, any assumptions, and check results so the Verifier can test it.
5. If the Verifier reports bugs, reproduce, fix, re-check, and hand back for re-verification.

Note: Leave `docs/PROMPT_LOG.md` to the coordinator unless explicitly told otherwise.