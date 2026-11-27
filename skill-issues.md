# How code in civ-canada is styled and refactored.
# Adapted from Joseph Suarez's hand-written PufferLib guide:
# https://github.com/PufferAI/PufferLib/blob/5.0/SKILL_ISSUES.md
# Read it before you write or refactor anything here, human or model.

# Objective
Reduce source code length without golfing while preserving behavior and performance. Keep the web/data payload, first paint and pan/zoom frame time small; measure before optimizing. AGENTS.md sets the size limits: files under 200 lines, functions under 50. Where this guide and AGENTS.md disagree, AGENTS.md wins.

# The Refactoring Algorithm
1. Inline every function that is only used once and tighten former call sites, unless the caller would pass 50 lines
2. Eliminate defensive checks on internal state. Replace complex error handling with plain asserts.
3. Reduce deeply nested code by merging and inverting conditionals
4. Co-optimize multi-consumer functions with their callers
5. Apply syntax and style guide as a final pass

# What step 2 does not touch
civ-canada shows real numbers from public data. These boundary checks are the product, not defense. Never remove them:
- Every download goes through pipeline/core/fetch.py: status check, retry, no partial file left behind, and a manifest entry with url, sha256, bytes and retrieval time
- A 200 response that is an HTML page instead of the expected file is a failure
- Missing or suppressed values are null, never 0. A publisher's suppression symbol becomes null, and the UI says the figure is withheld
- All 10 provinces and 3 territories are on the map. A place with no data shows null; it is never dropped. `pipeline check` must FAIL when one is missing
- Every source records its licence and attribution text, and the Almanac shows them. Canadian open data is licensed, not public domain
- Data-derived strings pass through esc() before they reach innerHTML
- `pipeline check` validates web/data against docs/DATA_CONTRACTS.md. Any FAIL exits 1

Everything else that cannot happen on internal state gets an assert, not a fallback.

# Syntax & Style (General)
- One idea, one file. Split only when the file would pass 200 lines, and split by idea, not by size.
- No implicit state machines. If code has states, name them in one set of constants and branch on it in one place.
- Soft 80-col / hard 100-col limit
- Do not one-line loops or conditionals
- 4-space indents in Python (2-space in JS/CSS/JSON). Do NOT align to opening parens
- Next line continuations indent 4 extra spaces instead of matching parens
- Apply semantic vertical spacing between blocks of code sparingly
- Tests are important, and their length is not counted against source limits
- Do not add source complexity or shims for ease of testing
- Do not block off comments with --- or ### etc.
- Port by replacing the US concept with the Canadian one in place (state becomes province or territory). No US leftovers, no compatibility aliases.

# Python pipeline (pipeline/, tests/, pyproject.toml)
- Standard library only. `dependencies = []` in pyproject.toml stays empty; run everything with `uv run python -m pipeline ...`
- The flow is source -> interim -> builder -> web/data. Sources know nothing about hexes or the UI; builders know nothing about a publisher's file format
- One module per data source in pipeline/sources/. One module per output in pipeline/build/ with REQUIRES, PRODUCES and build()
- Public downloads only: no API keys, no logins, no scraping behind a form
- Change docs/DATA_CONTRACTS.md first, then the pipeline, then the browser
- Hex grid math lives twice: pipeline/core/hexgrid.py and web/js/hex.js. Change both in one commit
- Never hand-edit data/interim or web/data. Fix the source or builder and rebuild
- Pass encoding= on every open(). Place names keep their accents (Montréal, Québec)
- What gets picked (wonders, ports, trade routes) is a rule stored in the data file and shown in the app, never a hand-made list
- Plain functions over classes with one implementation. Source stays a base class because it has many
- Tests use unittest on tiny synthetic fixtures and never touch the network

# Browser code (web/)
- Plain ES modules and Canvas 2D. No framework, no npm, no build step, no CDN.
- New features are extensions on web/js/app/api.js (registerStaticLayer, registerOverlay, registerMode). Do not grow main.js.
- The static map is drawn once and cached. Per-frame work belongs in overlays only.
- Fetch a data file with loadData when something first asks for it, unless the first frame needs it.
- Every view is restorable from the URL hash.
- Native HTML elements first: details, dialog, semantic tags, native form controls.
- All art is original and drawn in code. No assets, names or icons from any game.
- Works at phone width. Respect prefers-reduced-motion.

# Docs & rules (AGENTS.md, skill-issues.md)
- Every line an agent reads costs tokens on every run. Cut any line that does not change how code is written.
- If `pipeline check` or a unit test can enforce a rule, enforce it there and delete the sentence.
