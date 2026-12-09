---
trigger: manual
---

# Submission check

Check the project against this list. Report each item as PASS or FIX with a one-line reason. Do not change any code; only report.

1. index.html opens and the app works with no errors in the browser console.
2. Every feature in docs/SPEC.md works. Test each acceptance check.
3. Data stays after a page refresh.
4. Empty and wrong inputs show a friendly message on the page.
5. The layout works at 375px wide and at laptop width.
6. AGENTS.md has at least 5 rules.
7. docs/PROMPT_LOG.md has at least 15 entries, and no "STUDENT TO FILL IN" line is left empty.
8. docs/TESTS.md lists at least 5 test cases with results.
9. README.md says what the app does and how to open it.
10. Run `git log --oneline` and report the number of commits (at least 5 needed).
