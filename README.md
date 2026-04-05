# AI Dev Team Manager

**Publisher:** `raphael` — packaged and ready to install as a `.vsix`. If you publish the repo under a different GitHub account, update `repository` / `homepage` in `package.json`.

A **local, API-free** VS Code extension that turns one project prompt into **four role-based agent prompts** (Frontend, Backend, Security, QA), saves them as Markdown + JSON in your workspace, and helps you **run them in order** with Cursor.

### Multiple “agents” in Cursor (how it really works)

Cursor does **not** auto-spawn four separate AIs. This extension **splits work into roles** (separate prompt files). You simulate a dev team by running **one Composer or Chat session per role**, in order—Frontend, then Backend, then Security, then QA—each time using that role’s `prompts/<role>.md` (via **@**-mention or paste). That keeps tasks split the way a real team would hand off work.

After **Start AI Dev Team**, open **`CURSOR_WORKFLOW.md`** in `.ai-dev-team/` (or run **AI Dev Team: Open Cursor Multi-Agent Guide**) for step-by-step instructions.

There is **no paid API**: splitting uses built-in templates. Cursor runs **on your machine** when you chat or use Composer.

## Features

- **Start AI Dev Team** — enter a project description; the extension writes:
  - `.ai-dev-team/workflow.json` — state, order, statuses
  - `.ai-dev-team/prompts/<agent>.md` — full prompt per virtual agent (one Cursor session per file)
  - `.ai-dev-team/CURSOR_WORKFLOW.md` — how to run those sessions as a multi-agent dev team in Cursor
- **Open Cursor Multi-Agent Guide** — opens `CURSOR_WORKFLOW.md`
- **AI Dev Team** Explorer view — see each agent and status (`pending` / `ready` / `running` / `done`)
- **Run Current Agent** — copies the **current sequential** agent’s prompt (or the **right-clicked** agent) to the clipboard and opens its `.md` file
- **Run Next Agent** — advances the sequence, saves, copies the next prompt
- **Mark Agent Done** — updates status in `workflow.json`
- **Reset Workflow** — resets sequential pointer and statuses (keeps files)
- **Optional `postCopyCommand`** — run any VS Code/Cursor command after copy (if your build exposes a chat/composer command)

## Folder layout (generated)

```text
.ai-dev-team/
  workflow.json
  CURSOR_WORKFLOW.md
  prompts/
    frontend.md
    backend.md
    security.md
    qa.md
```

## Install & run (development)

1. Open the `ai-dev-team-manager` folder in **VS Code** or **Cursor**.
2. In a terminal: `npm install`
3. `npm run compile` (or run task **npm: watch** while you edit TypeScript for auto-rebuild)
4. Press **F5** (or **Run → Start Debugging** with **Run Extension**) → a new **Extension Development Host** window opens with your extension loaded.
5. In **that** new window, use **File → Open Folder…** and open any real project folder (not the extension repo itself, unless you want to test there).

## Testing the extension (quick checklist)

Use the **Extension Development Host** window (the one that opens after F5):

1. **Command Palette** (`Ctrl+Shift+P` / `Cmd+Shift+P`) → **AI Dev Team: Start AI Dev Team** → enter a short prompt (e.g. “todo app with API”).
2. In **Explorer**, find the **AI Dev Team** section — you should see Frontend, Backend, Security, QA.
3. Run **AI Dev Team: Run Current Agent** — the matching `.md` should open and the prompt should be on the **clipboard** (paste into Notepad to verify).
4. Run **AI Dev Team: Run Next Agent** — sequence should advance; check `.ai-dev-team/workflow.json` if needed.
5. Open **AI Dev Team: Open Cursor Multi-Agent Guide** — `CURSOR_WORKFLOW.md` should open.

If F5 fails to compile, run `npm run compile` in the extension folder and fix any TypeScript errors first.

## Deploying the extension

### Option A — Install a `.vsix` on your machine (typical “deploy for yourself”)

1. `publisher` is set to **`raphael`**. Change it if you use another Marketplace identity.
2. From the extension folder:

```bash
npm install -g @vscode/vsce
npm run compile
vsce package
```

3. This creates `ai-dev-team-manager-<version>.vsix` (e.g. `ai-dev-team-manager-0.1.1.vsix` — matches `version` in `package.json`).
4. In VS Code or Cursor: **Extensions** view → **⋯** menu → **Install from VSIX…** → choose that file.
5. Reload the window if prompted.

You can copy the `.vsix` to another PC and install the same way (no store required).

### Option B — GitHub Release (easy sharing; anyone can download)

End users still use **Install from VSIX…**, but they get the file from your repo’s **Releases** page (no Microsoft account needed).

1. Put this project on GitHub (repo root = this `ai-dev-team-manager` folder so `.github/workflows` is at the top level).
2. Bump `version` in `package.json` when you ship (e.g. `0.1.2`).
3. Commit, then create and push a matching tag:

```bash
git add .
git commit -m "Release 0.1.2"
git tag v0.1.2
git push origin main
git push origin v0.1.2
```

4. GitHub Actions (**Release VSIX**) builds `ai-dev-team-manager-0.1.2.vsix` and attaches it to a **Release** for that tag.
5. Share the Release URL; users click the `.vsix` asset → download → VS Code **Extensions** → **⋯** → **Install from VSIX…**.

### Option C — Visual Studio Marketplace (install from Extensions search)

This is the only way people can install **inside VS Code with one click** (“Install” from the marketplace). **You** must complete these steps locally (we cannot log in as you):

1. [Create a publisher](https://marketplace.visualstudio.com/manage) (sign in with Microsoft). Your publisher id should match `publisher` in `package.json` (`raphael` today — change both if that id is already taken).
2. In [Azure DevOps](https://dev.azure.com), create a **Personal Access Token** with **Marketplace → Manage** scope.
3. On your PC:

```bash
npm install -g @vscode/vsce
cd ai-dev-team-manager
vsce login raphael
vsce publish
```

4. After publishing, anyone can open VS Code → **Extensions** → search **AI Dev Team Manager** → **Install**.

Official guide: [Publishing Extensions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension).

> **Cursor:** Often supports Marketplace extensions; if not, share the **GitHub Release `.vsix`** (Option B) instead.

> **Reality check:** Nobody can “install it into VS Code for everyone” without either (1) publishing to the Marketplace under **your** account, or (2) hosting a **downloadable `.vsix`** (GitHub Releases, your website, etc.).

## How to run the dev team workflow (with Cursor)

1. Open your **project workspace** (folder).
2. Command Palette → **AI Dev Team: Start AI Dev Team**.
3. Enter your project prompt, for example:  
   **Login system with dashboard** (users sign in, session handling, and a post-login dashboard with navigation).
4. Open the **Explorer** sidebar → **AI Dev Team** section. You should see Frontend, Backend, Security, QA.
5. Command Palette → **AI Dev Team: Run Current Agent** (or right-click an agent → same command).  
   The extension **copies that agent’s full prompt** to the clipboard and opens the Markdown file.
6. In Cursor, open a **new** **Chat** or **Composer** thread for that role and **paste**, or type **`@`** and choose the matching file under `.ai-dev-team/prompts/` so Cursor loads the full agent prompt.
7. When finished with that role, optionally **AI Dev Team: Mark Agent Done**, then **AI Dev Team: Run Next Agent** for the next role.
8. **AI Dev Team: Open Team Output Folder** opens `workflow.json` so you can jump to `.ai-dev-team/` quickly.

### Example: what gets generated for “Login system with dashboard”

Each `.md` file contains:

- Your **exact project prompt** in a shared “Project prompt” section
- **Role-specific goals** (e.g. Frontend: routes, components, a11y; Backend: APIs and models; Security: threats and auth; QA: acceptance tests)
- A fixed **output format** (assumptions, plan, artifacts, handoff)

So all four agents stay aligned on the same feature while specializing.

## Settings

| Setting | Default | Meaning |
|--------|---------|--------|
| `aiDevTeamManager.outputSubfolder` | `.ai-dev-team` | Where JSON and Markdown are written (under the workspace root). |
| `aiDevTeamManager.postCopyCommand` | `""` | Optional command ID executed after copy (advanced). |

## Adding more agents (future-proof)

1. Edit `src/agents.ts` — append to `DEFAULT_AGENTS` with a new `id` / `label` / `description`.
2. Edit `src/promptBuilder.ts` — add a `ROLE_SECTIONS[id]` block (or rely on the generic fallback).
3. Recompile. The next **Start AI Dev Team** run will emit extra `prompts/<id>.md` entries and `workflow.json` rows.

Order in `DEFAULT_AGENTS` defines **default sequential execution**.

## Why clipboard?

VS Code does not expose a stable, public API for “send this string to Cursor Chat.” Copying the prompt plus opening the Markdown file gives a **fast, repeatable** loop without network calls or API keys.

## License

MIT — see [LICENSE](LICENSE) (Copyright Raphael).
