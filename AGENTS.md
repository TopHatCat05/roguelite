---
description: Workspace workflow rules for TopHatCat05/roguelite — frictionless direct commit and push to main after verification.
---

# Repository Workflow Rules

## Frictionless Auto-Commit & Push to `main`
- When you finish implementing a task and all relevant checks pass (`npm test` and `npm run build`), **automatically stage, commit, and push your changes directly to `origin/main`** without waiting for the user to ask.
- Do **not** open a Pull Request unless the user explicitly asks for one — this repository is configured for frictionless direct updates to `main`.
- Keep commit messages concise and descriptive of the completed changes.
- Never commit build artifacts (`dist/`), dependencies (`node_modules/`), or secrets.
- Only skip pushing if tests or the build fail, or if the user explicitly asks to hold changes locally.
