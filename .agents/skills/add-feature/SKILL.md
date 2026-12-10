---
name: add-feature
description: Use when the user asks to add a new feature to the app, such as a new button, form, list, search, filter or calculation. Plans, builds and tests one feature in a beginner-friendly way.
---

# Add a feature

1. Read docs/SPEC.md and check the feature is listed. If it is not, ask the user whether to add it to SPEC.md first.
2. Write a short plan in simple English: which files change and what each change does. Wait for the user to approve.
3. Test in the browser: one normal case, one wrong input, then refresh the page to check the data is still saved.
4. Add the test cases you ran to docs/TESTS.md.
5. Summarise what changed in 3 bullet points and suggest a short commit message.
6. Use the log-prompt skill.
