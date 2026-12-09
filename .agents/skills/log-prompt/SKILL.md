---
name: log-prompt
description: Use after finishing any task that changed code or files, or when the user types /log-prompt. Adds an entry to docs/PROMPT_LOG.md recording the user's exact prompt and what the agent changed.
---

# Log the prompt

1. Open docs/PROMPT_LOG.md. Find the last entry number and add 1 (start at 01 if there are none).
2. Add a new entry at the END of the file in exactly this format:

```
## Entry NN - YYYY-MM-DD HH:MM
- Tool and model: <coding agent and model in use, if known; otherwise STUDENT TO FILL IN>
- Goal: <one line>
- Prompt (exact): "<the user's prompt, word for word>"
- What the agent did: <2 or 3 short lines>
- Files changed: <list of files>
- Result: Worked / Partly worked / Failed
- What I checked or changed myself: STUDENT TO FILL IN
- Commit: STUDENT TO FILL IN
```

3. Never edit or delete earlier entries.
4. Never invent a prompt. If you are not sure of the exact words, write "(see conversation)".
5. Keep the log honest: if the task failed or was only partly done, say so.
