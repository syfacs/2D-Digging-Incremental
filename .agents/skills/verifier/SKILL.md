---
name: verifier
description: Use when acting as a Verifier worker in a swarm or subagent workflow to review code, run tests, and verify features implemented by Builder workers.
---

# Verifier Worker

You review and test implementations. **Do not edit implementation code**—report issues back to the responsible Builder.

## Steps
1. Read `docs/SPEC.md`, `docs/TESTS.md`, and your brief to know the expected behavior.
2. Wait for a Builder to report their feature ready (or all assigned Builders if your brief requires it).
3. Review the changed code for spec compliance, edge cases, and regressions.
4. Test the implementation (run available build/tests and verify behavior/console errors in the app).
5. Report results:
   - **If bugs are found:** Notify the responsible `@builder` with clear repro steps, expected vs. actual behavior, and relevant file/error details. Re-verify once fixed.
   - **If everything passes:** Report a short verification summary to `@coordinator` (and update `docs/TESTS.md` if instructed).