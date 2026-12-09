# Starter kit: AI-Assisted Development Workshop

Copy everything in this folder into your empty project folder, then:

1. Run `git init` in the folder (before opening it in Antigravity).
2. Edit the "About this project" lines in AGENTS.md.
3. Run `git add .` then `git commit -m "Starter kit"`.
4. In Antigravity: project picker under the message box > New Project > This Computer > Add Folder.
5. Start with `/grill-me` to write docs/SPEC.md.

## What is in here

| File or folder | What it does | Used by |
| --- | --- | --- |
| AGENTS.md | Rules the agent reads in every conversation | Antigravity, Codex, Copilot, Claude Code |
| CLAUDE.md | Tells Claude Code to read AGENTS.md | Claude Code |
| .agents/rules/ | Rules that load only sometimes (CSS files, or when you @ mention them) | Antigravity |
| .agents/skills/ | Recipe cards: log-prompt, add-feature, explain-code | Antigravity, Codex |
| .claude/rules/ and .claude/skills/ | The same rules and skills for Claude Code | Claude Code |
| docs/SPEC.md | Your features and how to check them | You |
| docs/PROMPT_LOG.md | Every prompt you give the agent (marked) | You and the agent |
| docs/TESTS.md | Your test cases and results (marked) | You |
| docs/screenshots/ | Evidence for your AI usage declaration | You |
| README.md | What your app is and how to open it | Everyone |

Folders starting with a dot (.agents, .claude) may be hidden. In Windows File Explorer, tick View > Show > Hidden items.

Delete this START-HERE.md file once your project is set up.
