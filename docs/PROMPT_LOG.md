# Prompt Log
The log-prompt skill adds an entry after every task. Check each entry, then fill in the two STUDENT lines yourself.

<!-- Entries start below this line -->


## Entry 01 - 2026-12-09 23:04
- Tool and model: Antigravity (Gemini 4 Neon Medium)
- Goal: Set up AGENTS.md from START-HERE.md and polish the full game requirements in docs/SPEC.md.
- Prompt (exact): "read START-HERE.md then set-up AGENTS.md. Additionally, polish the game requirements:  
  
A single player game built with HTML, CSS, and JS with Three.js.  
Core gameplay loop:
1. Player digs sand to get deeper underground.
2. Player finds treasures underground
3. Player sells the treasures to get money
4. Player buys better equipments
5. Repeat
  
Architecture:
- Game must be modular (a single program script and the rest are modules. No need for backend)
- Any game related files/folders are in /src
- Minimalize hard-coding and write modules in a dynamic way by using configs, definitions, and callbacks (check module-architecture.md)
- Use snake_case for codes rather than camelCase
- Use PascalCase for naming folders or top-level js files
- Use SCREAMING_SNAKE_CASE for config and definition exports, or any top-level variables (compile time | not for defining a function)
- Use double quote "" for string rather than single quote ''
- Data is saved in localStorage

Game overview:
The player starts off with a plastic basket and a small rugged backpack to store the sands and valuables. Sand and valuables can be sold for money. Money can be used to purchase equipments, e.g., better digging tools, backpacks, and items (dynamite, etc). In the map, there will be a seller, shop, and a digging area (10x10m square, indicated with warning tapes on the edge). The player can only dig in the digging area. There are sand layers, as the player digs further down, the player will reach the next layer. Each layer introduce new valuables and a new sand color to indicate the layer change, e.g.: depth <= 100m = normal sand color, 100m < depth <= 200m = dark red sand color, and so on. The max limit of the depth is configurable (set 5km for now), when the max depth is reached, bedrock will be shown (like in Minecraft). Introduce a zone system, each zone will have its own ending, ending can be achieved by giving a certain amount of money to an offering alter, the player can unlock the next zone by completion the previous zone. Each ending will have its own cutscene. As of currently, only make 1 zone and an ending for now. The zone is beach themed, the ending is getting into a rocket ship and flying to space).

As for digging tools, backpacks, and items, I'll leave that for you to decide, just ensure there are at least 10 digging tools, 10 backpacks, and 5 items. You decide the balancing too.

Introduce at least 5 sand layers with at least 8 valuables per layer. It gets harder to dig with weaker tools as you advances through the sand layers, buying new digging tools fix that by improving dig speed and dig efficiency.
Introduce at least 6 rarities, you decide their colors, ensure the rarer the rarity, the cooler the rarity effects, like gradient animation, 2d particle effects on the rarity label, and so on:
- Common
- Unique
- Epic
- Legendary
- Mythical
- Exotic"
- What the agent did: Read START-HERE.md and module-architecture.md, configured AGENTS.md with the project overview, architecture layout, and strict code-style rules, and wrote the complete balanced game specification into docs/SPEC.md.
- Files changed: AGENTS.md, docs/SPEC.md, docs/PROMPT_LOG.md
- Result: Worked
- What I checked or changed myself: STUDENT TO FILL IN
- Commit: STUDENT TO FILL IN
