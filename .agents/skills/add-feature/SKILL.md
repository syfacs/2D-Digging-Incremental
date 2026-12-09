---
name: add-feature
description: Use when the user asks to add a new feature to the app, such as a new button, form, list, search, filter or calculation. Plans, builds and tests one feature in a beginner-friendly way.
---

# Add a feature

1. Read docs/SPEC.md and check the feature is listed. If it is not, ask the user whether to add it to SPEC.md first.
2. Write a short plan in simple English: which files change and what each change does. Wait for the user to approve.
3. Build in this order: HTML first, then CSS, then JavaScript.
4. Add input checks: empty input, zero or negative numbers, and text where a number is expected. Show a friendly message on the page, never alert().
5. Test in the browser: one normal case, one wrong input, then refresh the page to check the data is still saved.
6. Add the test cases you ran to docs/TESTS.md.
7. Summarise what changed in 3 bullet points and suggest a short commit message.
8. Use the log-prompt skill.
