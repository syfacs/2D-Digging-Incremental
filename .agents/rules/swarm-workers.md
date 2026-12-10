---
trigger: model_decision
description: When spawning `/swarm` or `/teamwork` workers, use these roles, models, workspaces, and skills.
---

# Swarm Worker Defaults

When spawning `/swarm` or `/teamwork` workers, call `swarm` (`action: "models", all: true`) if needed to match the exact model display names below. In each worker's `brief`, explicitly tell it to read its assigned skill file first.

## Builder
- **Skill:** builder
- **Model:** `Gemini 4 Hydrogen (High)`
- **Workspace:** `share` when multiple builders edit in parallel (otherwise `inherit`)

## Verifier
- **Skill:** verifier
- **Model:** `Gemini 4 Neon (High)`
- **Workspace:** `inherit`

## Notes
- If a role's model is unavailable or overloaded, pause and ask the user instead of falling back to a weaker model.
- For regular `invoke_subagent` calls (which only accept `inherit`, `flash_lite`, `flash`, `pro`), use `inherit` unless asked otherwise.