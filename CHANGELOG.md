# Changelog

All notable changes to **`arch-guard`** will be documented in this file.

## [0.1.0] - 2026-08-02

### ✨ Features
- **Layer Boundary Engine**: Enforce module boundary rules across presentation, service, and database layers.
- **AST Similarity Duplicate Utility Detector**: SWC-based AST fingerprinting to detect reinvented functions.
- **Circular Dependency Engine**: Graph DFS cycle detection for circular imports.
- **CI/CD Integrations**: `--diff <branch>` for PR checks, `--staged` for Husky pre-commit hooks, `--format github` for GitHub PR inline annotations.
- **Multi-CI Support**: GitHub Actions workflow and GitLab CI configuration templates.
