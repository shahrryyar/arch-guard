# 🛡️ arch-guard

> **The Architecture & Quality Guardrail for AI-Generated Code**

[![npm version](https://img.shields.io/npm/v/arch-guard.svg?style=flat-square&color=blue)](https://www.npmjs.com/package/arch-guard)
[![License: ISC](https://img.shields.io/badge/License-ISC-yellow.svg?style=flat-square)](https://opensource.org/licenses/ISC)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)

---

## 🌟 Why arch-guard?

As AI tools (Cursor, Copilot, Devin, Claude) write more of your codebase, **code quality and architecture decay over time**:
- AI agents invent duplicate helper functions instead of using existing utilities.
- AI agents import database models directly into frontend React components.
- AI agents introduce circular dependencies between modules.

**`arch-guard`** acts as a static architecture linter in pre-commit hooks and GitHub Actions to block AI PRs from introducing architectural technical debt.

---

## 🚀 Key Features

- 🛡️ **Layered Boundary Enforcement**: Define rules like *"UI components cannot import DB models directly"*.
- 🔍 **Duplicate Utility Detection**: Detect when an AI agent reinvents a helper function that already exists in `src/utils/`.
- 🔄 **Circular Dependency Prevention**: Instant sub-second cyclic module graph checker.
- ⚡ **Zero-Overhead CLI**: Runs in `< 1 second` using fast AST parsing.

---

## ⚡ Quickstart

```bash
# Install
pnpm add -D arch-guard

# Run audit locally
npx arch-guard
```

### Configuration (`arch-guard.config.json`)

```json
{
  "layers": {
    "presentation": "src/components/**/*",
    "db": "src/db/**/*"
  },
  "rules": {
    "boundaries": [
      {
        "from": "presentation",
        "disallowImportFrom": ["db"],
        "message": "UI components cannot import DB models directly!"
      }
    ]
  }
}
```

---

## 📜 License

ISC © 2026
