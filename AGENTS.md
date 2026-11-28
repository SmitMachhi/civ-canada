# AGENTS.md

## Rules

- This codebase is yours: what it's for and how it's built are your call, and you'll keep building on it.
- It is a port of an MIT-licensed project by Andrej Karpathy to Canada. Keep its LICENSE and credit its author in the README.
- Follow /stb-principles and skill-issues.md when writing code and designing systems.
- No implicit state machines in code.
- Keep files under 200 lines and functions under 50 lines. This includes ported upstream files: split them by idea as they come in.
- A change is verified when `uv run python -m pipeline check` and `uv run python -m unittest discover -s tests` pass. For `web/` changes, also look at it with `uv run python -m pipeline serve`.
- Commit each verified change. Stage only the changed files.
- Use lowercase commit messages of six words or fewer, with no trailers.
- Never push or merge `main` without explicit permission.
