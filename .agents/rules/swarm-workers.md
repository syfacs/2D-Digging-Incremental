---
trigger: model_decision
description: When spawning `/swarm` or `/teamwork` workers, use these roles, models, workspaces, and skills.
---

# Swarm Worker Defaults

When spawning `/swarm` or `/teamwork` workers, call `swarm` (`action: "models", all: true`) if needed to match the exact model display names below. In each worker's `brief`, explicitly tell it to read its assigned skill file first.

## Builder (Hybrid Policy)
- **Skill:** `builder` (`.agents/skills/builder/SKILL.md`)
- **Models:**
  - **Visual, 2D Canvas Renderer, UI, Audio & Complex Polish Builders** (e.g., `builder-world`, `builder-renderer`, `builder-ui`, `builder-audio`, `builder-polish`): `Gemini 4 Neon (High)`
  - **Structured Core, Config, Data, Gameplay & Economy Builders** (e.g., `builder-core`, `builder-data`, `builder-gameplay`, `builder-economy`): `Gemini 4 Hydrogen (High)` — the Coordinator may elevate any Builder to `Gemini 4 Neon (High)` whenever task complexity or visual quality requires it.
- **Workspace:** `share` when multiple builders edit in parallel (otherwise `inherit`).

## Verifier
- **Skill:** `verifier` (`.agents/skills/verifier/SKILL.md`)
- **Model:** `Gemini 4 Neon (High)`
- **Workspace:** `inherit`

## Critique
- **Skill:** `critique` (`.agents/skills/critique/SKILL.md`)
- **Model:** `Gemini 4 Neon (High)`
- **Workspace:** `inherit`

## Notes
- If a role's model is unavailable or overloaded, pause and ask the user instead of falling back to a weaker model.
- For regular `invoke_subagent` calls (which only accept `inherit`, `flash_lite`, `flash`, `pro`), use `inherit` unless asked otherwise.
