# Yank Note Community Edition

> **Unofficial Open-Source Community Fork** derived from [purocean/yn](https://github.com/purocean/yn) under the **AGPL-3.0** license.
> See [`NOTICE`](./NOTICE) for attribution and license boundary details, and [`docs/FEATURE_AUDIT.md`](./docs/FEATURE_AUDIT.md) for the complete source-level feature audit.

---

## Core Design Principles

1. **Zero License Cracking**: Upstream `premium.ts` and third-party commercial extension checks (`extension.requirements.premium`) are never bypassed, spoofed, or patched. Community capabilities are independently implemented and enabled through `src/share/community.ts` (`CommunityCapability`).
2. **Offline-First & Local**: All editing, previewing, themes, Graphviz rendering, safe local macros, document history, and crash recovery work 100% offline with zero external activation or paid API dependencies.
3. **Brand & Data Isolation**:
   - Application identifier: `yank-note-ce` (`com.yank-note.community`)
   - Default data directory: `~/yank-note-ce` (overrideable via `--data-dir <path>`)
   - Upstream auto-updates: disabled by default (`updater.enabled: false`)
   - Non-destructive migration from `~/yank-note` with automatic pre-migration backups (see [`MIGRATION.md`](./MIGRATION.md)).
4. **Cross-Platform**: Designed for Windows 10/11 x64 packaging while preserving full Linux and macOS compatibility.

---

## Community Edition Features

### 1. Offline Theme System & VSCode Dark+ Editor
- **12 Built-in Offline Themes**: `system` (follow OS), `light`, `dark`, `vscode-dark-plus`, `vscode-light-plus`, `one-dark`, `github-light`, `github-dark`, `dracula`, `monokai`, `solarized-light`, `solarized-dark`.
- **VSCode Dark+ Markdown Palette**:
  - Editor background `#1E1E1E`, body `#D4D4D4`, line numbers `#858585`
  - Markdown headings `#569CD6`, inline code `#CE9178` (with subtle background/border decoration), comments `#6A9955`, strings `#CE9178`, keywords `#569CD6`, numbers `#B5CEA8`
- **Typography & Editor Controls**: Independent Latin & CJK font family, font size, line height, Minimap toggle, code folding, word wrap, Markdown heading Sticky Scroll, custom CSS, and custom Monaco Editor theme JSON.

### 2. Independent Markdown Preview Theme System
- Decouple preview light/dark mode from the editor (`follow-app`, `light`, `dark`)—e.g. Dark editor + Light preview or Light editor + Dark preview.
- 6 built-in preview presets: `default`, `github`, `academic`, `minimal`, `solarized`, `vscode`.
- Configurable preview font size, line height, heading color, code block theme, custom CSS file, and custom theme directory (`/api/community/preview-css`).

### 3. Offline Diagrams & Safe Local Macros
- **Offline Graphviz**: Powered locally via bundled `@viz-js/viz` WASM (`graphviz` / `dot` fenced code blocks) with dark/light theme adaptation and zero remote services.
- **Safe Local Markdown Macros**: Pure text/data template helpers (`{{date}}`, `{{time}}`, `{{datetime}}`, `{{title}}`, `{{filename}}`, `{{repo}}`, `{{upper(...)}}`, `{{lower(...)}}`, `{{replace(...)}}`, `{{toc}}`, `{{include(...)}}` with repository-boundary path validation). Arbitrary code execution is explicitly disabled by default.

### 4. Enhanced Document History & Crash-Recovery Drafts
- **Document History**: Named manual snapshots, timeline search/filtering, side-by-side Monaco diff, one-click restore, retention limits (`history.max-count` / `history.retention-days`), and ZIP archive export.
- **Crash-Recovery Drafts**: Periodic local draft persistence (`draft.autosave-interval-ms`) with startup recovery prompt to restore or discard unsaved changes after unexpected exits.

### 5. Multi-Window & Conflict-Safe File Sync
- Open files/repositories in independent windows (`New Window` / `Open in New Window`) with configurable file-association open mode (`window.open-file-mode`: current window new tab vs. new window).
- External file modification detection (`mtime` + content hash) with conflict resolution dialog: **Reload from Disk**, **Keep Local**, **Save As Copy**, or **Diff Compare**.

### 6. Offline Local Extension Installation
- Install extensions directly from local folders or archives (`.tgz`, `.tar.gz`, `.zip`) via **Extension Manager → Install Local Extension** (`POST /api/extensions/install-local`), protected against path traversal (`../`) and installed atomically.
- Commercial third-party extensions remain governed by their own license verification.

### 7. Provider-Agnostic Community AI Assistant
- **Right-Side AI Panel**, **Editor Selection Context Menu**, and **Settings → AI** group.
- **Supported Providers**:
  - OpenAI-compatible endpoints (OpenAI, OpenRouter, Azure OpenAI, vLLM, etc.)
  - Google Gemini
  - DeepSeek
  - Ollama (local, no API key required)
  - LM Studio (local, OpenAI-compatible)
- **Capabilities**: Streaming chat, document Q&A, selected-text rewrite/summarize/translate, code generation & explanation, insert at cursor / replace selection / copy, and opt-in inline ghost-text completion (`ai.inline-completion-enabled: false` by default).
- **Encrypted Key Storage**: API keys are never written to `config.json`; they are stored in `secrets.enc.json` (mode `0600`) encrypted via Electron `safeStorage` (Windows DPAPI / macOS Keychain / Linux Secret Service) with AES-256-GCM fallback.

### 8. Multi-Session Terminal & AI Agent CLI Integration
- Multi-tab terminal sessions with create, switch, close, restart, and stop controls.
- Built-in profiles for shells (**PowerShell**, **CMD**, **Git Bash**, **WSL**, **Bash**, **Zsh**) and local AI Agent CLIs (**Codex**, **Claude Code**, **Gemini CLI**, **OpenCode**, **AGY**), plus custom JSON profiles (`terminal.profiles`).
- Direct editor-terminal workflows: send current file path, send editor selection, and insert terminal output back into the active document.
- Safe PTY process spawning via explicit executable + argument array (no shell command string concatenation).

---

## Building for Windows 10 / 11 x64

Because Windows native binaries (`node-pty`, NSIS installer, portable `.exe`) require a Windows host (or GitHub Actions `windows-latest` runner), two reproducible packaging paths are provided:

### Option A: Local Windows Build Script (PowerShell)
On Windows 10/11 x64 with Node.js 20+ (and Visual Studio Build Tools for `node-pty`):

```powershell
# Full build: NSIS Installer + Portable EXE + Unpacked ZIP
.\scripts\build-win.ps1

# Choose a specific target: nsis | portable | zip | all
.\scripts\build-win.ps1 -Target nsis

# Skip unit tests or dependency installation when iterating
.\scripts\build-win.ps1 -SkipTests -SkipInstall
```

Equivalent npm scripts:
- `npm run build:win` — NSIS installer, Portable EXE, and ZIP (`x64`)
- `npm run build:win:nsis` — NSIS installer only
- `npm run build:win:portable` — Portable executable only
- `npm run build:win:zip` — ZIP archive only
- `npm run build:win:dir` — Unpacked directory (`release/win-unpacked`)

### Option B: GitHub Actions CI/CD
Push a tag (`v*`, `ce-*`) or manually dispatch **Build Windows x64 (Community Edition)** (`.github/workflows/build-windows.yml`) on GitHub to build, lint, test, and upload signed/unsigned Windows x64 artifacts (`NSIS`, `Portable`, `ZIP`, and `SHA256SUMS.txt`).

---

## Development & Verification

```bash
# Type-check and lint
npm run lint

# Run unit test suite (200 test files)
npx vitest run

# Build renderer and Electron main process
npm run build
```
