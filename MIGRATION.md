# Migration Guide: Yank Note → Yank Note Community Edition

Yank Note Community Edition (`yank-note-ce`) uses an isolated default data directory so it can be installed and evaluated safely alongside an existing upstream Yank Note installation without modifying or deleting your original data.

---

## Data Directory Isolation

| Edition | Default Data Directory | CLI Override |
| --- | --- | --- |
| Upstream Yank Note | `~/yank-note` (Windows: `%USERPROFILE%\yank-note`) | `--data-dir <path>` |
| Yank Note Community Edition | `~/yank-note-ce` (Windows: `%USERPROFILE%\yank-note-ce`) | `--data-dir <path>` |

- Your Markdown note repositories remain in their original locations on disk; only application configuration, themes, history snapshots, and plugin/extension metadata live inside the data directory.
- Upstream `~/yank-note` is **read-only** during migration and is never deleted or overwritten.

---

## Migrating Existing Settings & Data

### Method 1: Built-in Migration API / Settings
1. Launch Yank Note Community Edition.
2. Open **Settings → Community Edition**.
3. If `~/yank-note` is detected, trigger **Migrate from Legacy Data Directory** (or call `POST /api/community/migrate` when using the local admin API).
4. Choose which categories to copy:
   - `config.json` (repositories, editor preferences, keybindings, etc.)
   - `themes/` (custom CSS & theme assets)
   - `histories/` (document history records)
   - `plugins/` (local user scripts)
   - `extensions/` (optional, off by default to avoid third-party commercial extension conflicts)

### What Happens During Migration?
- Before changing `~/yank-note-ce/config.json`, a timestamped backup is automatically saved to:
  ```
  ~/yank-note-ce/backups/config-pre-migration-<timestamp>.json
  ```
- Any upstream commercial `license` field in legacy `config.json` is automatically stripped.
- `updater.enabled` is forced to `false` so upstream auto-updates will not overwrite Community Edition.
- `_ceSchemaVersion` is recorded for future schema upgrades.

### Method 2: Manual Directory Selection (`--data-dir`)
To use a custom portable or cloud-synced data folder:

```bash
# Windows PowerShell
& "Yank Note Community Edition.exe" --data-dir "D:\MyData\yank-note-ce"

# Linux / macOS
./yank-note-ce --data-dir "$HOME/Sync/yank-note-ce"
```

---

## Automatic Config Backups & Rollback

Every schema upgrade or migration creates a backup inside `~/yank-note-ce/backups/` (keeping the 10 most recent backups automatically).

### How to Roll Back
1. Close Yank Note Community Edition completely (including tray icon if enabled).
2. Open `~/yank-note-ce/backups/` and locate the desired backup file (e.g. `config-pre-migration-2026-12-10T02-00-00.json`).
3. Copy it over `~/yank-note-ce/config.json`.
4. Restart Yank Note Community Edition.

### Returning to Upstream Yank Note
Because `~/yank-note` is never modified by Community Edition, you can reopen upstream Yank Note at any time with all original settings intact.

---

## Security Notes After Migration

- **AI API Keys**: Configure API keys in **Community AI Panel** or **Settings → AI**. Keys are encrypted locally in `~/yank-note-ce/secrets.enc.json` (mode `0600`) and are never stored in `config.json`.
- **Markdown Macros**: Safe local macros work offline without arbitrary code execution. External/unsafe macro execution remains disabled by default.
