# ui-annotate

**English** | [繁體中文](README.zh-TW.md)

An **agent skill** for visual UI feedback. The agent screenshots every page/state of a running web app, opens a local annotation tool in the browser, and the human draws boxes and arrows on the real screenshots (modify / delete / add / label) with notes. The human copies the annotations back as plain text, and the agent edits the UI to match.

Boxes on a real screenshot are far more precise than describing UI in words.

```
agent: setup.cjs ─▶ write config.json ─▶ shoot.cjs ─▶ open .ui-annotate/index.html
human: draw boxes / arrows / notes ─▶ "📋 Copy all" ─▶ paste back to agent
agent: read shots/<id>.png + coordinates ─▶ find the component ─▶ edit code ─▶ re-shoot to verify
```

- Works with any web app reachable by URL (dev server). Not for desktop apps.
- Handles login, hash routes, extra UI states (modals, tabs), reference images, cross-page "move this there" links.
- Everything lives in the project's `.ui-annotate/` folder, which is auto-added to `.gitignore` (the config holds test credentials).
- The instructions in `SKILL.md` and the tool UI are in Traditional Chinese; agents handle that fine.

## Install

The skill is the whole folder. `SKILL.md` is the entry point the agent reads; `<SKILL_DIR>` in it means this folder.

**Claude Code** (user-level, available in every project):

```bash
git clone https://github.com/kevin79577/ui-annotate.git ~/.claude/skills/ui-annotate
```

Or per project: clone into `<project>/.claude/skills/ui-annotate`. Invoke with `/ui-annotate` or say "我要標 UI".

**Other agents** (Codex, Cursor, Gemini CLI, …): clone anywhere and point the agent at it, e.g. in your `AGENTS.md`:

```md
For UI feedback with screenshots, follow /path/to/ui-annotate/SKILL.md (<SKILL_DIR> = /path/to/ui-annotate).
```

## Requirements

- Node.js 18+
- Chrome or Edge (or set `"chrome"` in `config.json`)
- `puppeteer-core`: reused from the project if present, otherwise `node <SKILL_DIR>/scripts/setup.cjs --install` installs it into the skill folder (never into your project)

## Files

| Path | Purpose |
|---|---|
| `SKILL.md` | Agent instructions: workflow, `config.json` schema, how to read the pasted annotations |
| `scripts/setup.cjs` | Environment check; creates `.ui-annotate/` and the `.gitignore` entry |
| `scripts/shoot.cjs` | Takes the screenshots from `config.json`, writes `shots/manifest.js`, copies the tool |
| `scripts/env.cjs` | Shared lookup for `puppeteer-core` and Chrome |
| `assets/annotate.html` | The annotation tool (single file, no network, opens via `file://`) |

### Exit codes (for agents)

| Code | Meaning |
|---|---|
| 0 | OK |
| 1 | Some screenshots failed (listed) |
| 2 | No `config.json` |
| 3 | No `puppeteer-core` → run `setup.cjs --install` (ask the user first) |
| 4 | No Chrome |
| 5 | Can't reach `baseUrl` (dev server not running) |
| 6 | Login failed |
| 7 | Node < 18 |
| 8 | `npm install` failed |

## License

MIT
