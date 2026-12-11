# Changelog — Yank Note Community Edition

All notable changes introduced in **Yank Note Community Edition** (`yank-note-ce`) relative to upstream `purocean/yn`.

---

## [Community Edition 1.0.0] — Initial Community Edition Release

### Audit & Architecture
- Added full source-level feature audit in [`docs/FEATURE_AUDIT.md`](./docs/FEATURE_AUDIT.md).
- Introduced `CommunityCapability` (`src/share/community.ts`) to cleanly decouple open-source Community Edition features from upstream `premium.ts` without spoofing or bypassing any commercial license checks.
- Isolated application identity (`yank-note-ce` / `com.yank-note.community`), default data directory (`~/yank-note-ce`), and protocol/menu labels.
- Disabled upstream auto-updates by default (`updater.enabled: false`).
- Added versioned config schema migration, automatic pre-migration backups (`backups/`), and non-destructive migration from `~/yank-note` (`src/main/server/config-migration.ts`).

### Offline Theme System & VSCode Dark+ Editor
- Added 12 built-in offline themes (`system`, `light`, `dark`, `vscode-dark-plus`, `vscode-light-plus`, `one-dark`, `github-light`, `github-dark`, `dracula`, `monokai`, `solarized-light`, `solarized-dark`) in `src/renderer/others/themes.ts`.
- Tuned **VSCode Dark+** Markdown palette (`#1E1E1E` background, `#D4D4D4` body, `#569CD6` headings/keywords, `#CE9178` inline code/strings, `#6A9955` comments, `#B5CEA8` numbers, `#858585` line numbers) with inline code decoration and Markdown heading Sticky Scroll.
- Added Latin/CJK font families, font size, line height, Minimap, code folding, word wrap, custom CSS, and custom Monaco theme JSON support.

### Independent Markdown Preview Themes
- Added `src/renderer/plugins/preview-theme.ts` and `/api/community/preview-css` allowing independent preview color schemes (`follow-app`, `light`, `dark`), 6 built-in presets (`default`, `github`, `academic`, `minimal`, `solarized`, `vscode`), typography overrides, and local custom CSS files/directories.

### Offline Diagrams & Safe Local Macros
- Implemented local offline Graphviz rendering using bundled `@viz-js/viz` WASM (`src/renderer/plugins/markdown-graphviz.ts`) with dark/light theme adaptation.
- Replaced upstream-restricted macro handling with safe offline template macros (`{{date}}`, `{{time}}`, `{{datetime}}`, `{{title}}`, `{{filename}}`, `{{repo}}`, `{{upper}}`, `{{lower}}`, `{{replace}}`, `{{toc}}`, repo-scoped `{{include}}`).

### Document History, Crash-Recovery Drafts, Multi-Window & Sync
- Enhanced document history (`src/main/server/history-enhanced.ts`, `DocHistory.vue`) with named manual snapshots, search/filtering, retention controls, and ZIP archive export.
- Added crash-recovery draft autosave & restore flow (`src/renderer/plugins/draft-recovery.ts`).
- Added multi-window support (`New Window`, `Open in New Window`, configurable `window.open-file-mode`) and conflict-safe external file change detection with Reload / Keep Local / Save As / Diff choices.

### Offline Local Extension Installation
- Added local extension installation from folders and `.zip` / `.tgz` / `.tar.gz` archives (`src/main/extension.ts`, `POST /api/extensions/install-local`, `ExtensionManager.vue`) with path-traversal protection and atomic staging.

### Community AI Assistant & AI Agent Terminal
- Added encrypted local secret storage (`src/main/server/secrets.ts`) backed by Electron `safeStorage` with AES-256-GCM fallback.
- Added provider-agnostic streaming AI backend (`src/main/server/community-ai.ts`) supporting OpenAI-compatible APIs, Google Gemini, DeepSeek, Ollama, and LM Studio.
- Added right-side **Community AI Panel** (`CommunityAIPanel.vue`), editor selection quick actions, and opt-in inline ghost-text completion (`src/renderer/plugins/community-ai.ts`).
- Upgraded integrated terminal (`Terminal.vue`, `Xterm.vue`, `src/share/terminal-profiles.ts`) with multi-session tabs, built-in Shell + AI Agent CLI profiles (`Codex`, `Claude Code`, `Gemini CLI`, `OpenCode`, `AGY`, `PowerShell`, `CMD`, `Git Bash`, `WSL`), custom JSON profiles, and editor-terminal content transfer.

### Windows x64 Packaging & CI/CD
- Configured `electron-builder.json` for Windows x64 **NSIS Installer**, **Portable EXE**, and **ZIP** packages with `.md`/`.markdown`/`.mdown` file associations while preserving Linux/macOS targets.
- Added `scripts/build-win.ps1` and `.github/workflows/build-windows.yml` with SHA-256 checksum generation.

### Documentation & Testing
- Added unit tests for `community.ts`, `config-migration.ts`, `secrets-and-ai.ts`, `themes.ts`, and `preview-theme.ts`.
- Added [`NOTICE`](./NOTICE), [`COMMUNITY_EDITION.md`](./COMMUNITY_EDITION.md), [`MIGRATION.md`](./MIGRATION.md), and [`CHANGELOG_CE.md`](./CHANGELOG_CE.md).
