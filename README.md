# nested-skills

A Claude Code mod that lets you sort your skills into subfolders.

Claude Code only finds a skill when its `SKILL.md` sits one folder deep, for example `~/.claude/skills/s-adr/SKILL.md`. With many skills, that top folder gets long. This mod looks deeper, in `~/.agents/skills`, so you can group skills by topic:

```text
~/.agents/skills/
├── writing/
│   ├── s-adr/SKILL.md
│   └── s-tdr/SKILL.md
└── research/
    └── s-papers-search/SKILL.md
```

For each nested skill, the mod gives you:

- a slash command, `/s-adr`, that loads the skill and runs your request with it;
- a tool for the model, `mcp__nested-skills__load`, that loads a skill by name or finds one by search words.

## Contents

- [Agent instructions](#agent-instructions)
- [Requirements](#requirements)
- [Install](#install)
- [Usage](#usage)
- [How it works](#how-it-works)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Licence](#licence)

<a id="agent-instructions"></a>

<details>
<summary><strong>Agent instructions: let a coding agent install the mod</strong></summary>

Paste this prompt into Claude Code or another coding agent. The agent installs the mod and turns on auto-update. It stops before it restarts anything.

```text
Install the Claude Code mod "nested-skills" from the marketplace at
https://github.com/cmdaltctr/nested-skills. Do these steps in order:

1. Run `claude --version`. If it is older than 2.1.292, stop and tell me.
2. Run `claude plugin list`. If nested-skills@inline is listed, or
   ~/.claude/settings.json has the folder in CLAUDE_CODE_PLUGIN_DIRS, stop and tell me.
   A folder copy replaces the marketplace copy.
3. Run:
   claude plugin install nested-skills --marketplace cmdaltctr/nested-skills
4. Run `claude plugin list` and show me that nested-skills@nested-skills is installed.
5. Turn on auto-update. Claude Code keeps it off for marketplaces that Anthropic does not run.
   a. Copy ~/.claude/settings.json to ~/.claude/settings.json.bak.
   b. In ~/.claude/settings.json, find "extraKnownMarketplaces" -> "nested-skills".
      The install in step 3 wrote this entry. Add "autoUpdate": true to it, next to "source":
      "nested-skills": {
        "source": { "source": "github", "repo": "cmdaltctr/nested-skills" },
        "autoUpdate": true
      }
   c. Change nothing else in the file. Check that the file is valid JSON.
6. Check that ~/.agents/skills exists. If it does not, tell me. Do not create it
   or move any skills.
7. Tell me to restart Claude Code.
```

After the restart, run `/nested-skills`. It lists the skills the mod found. See [Troubleshooting](#troubleshooting) if the list is empty.

</details>

## Requirements

- Claude Code 2.1.292 or later for the one-step install below. Claude Code 2.1.287 and later run mods with no extra setting.
- Your skills in `~/.agents/skills`. The mod reads only this folder. It searches up to six levels deep.
- No API key and no network access.

## Install

This repository is also a plugin marketplace. Install from it, and Claude Code can update the mod for you.

To let a coding agent do these steps, use the [agent instructions](#agent-instructions) at the top of this page.

1. Install the mod from your shell:

   ```sh
   claude plugin install nested-skills --marketplace cmdaltctr/nested-skills
   ```

   Inside a Claude Code session, you can use `/plugin install nested-skills --marketplace cmdaltctr/nested-skills` instead. Then choose a scope.

2. Turn on auto-update. Auto-update is off by default for marketplaces that Anthropic does not run.
   1. Run `/plugin`.
   2. Open the **Marketplaces** tab.
   3. Select `nested-skills`.
   4. Select **Enable auto-update**.

   Or add `"autoUpdate": true` to the `nested-skills` entry under `extraKnownMarketplaces` in `~/.claude/settings.json`. The install writes that entry.
3. Restart Claude Code.

The mod has the id `nested-skills@nested-skills`.

### Updates

Claude Code checks for a new version during an interactive session, up to ten minutes after your first message. When it finds one, it shows `Plugin updated: nested-skills · Run /reload-plugins to apply`. Run `/reload-plugins`, or restart Claude Code.

To update now:

```sh
claude plugin update nested-skills@nested-skills
```

Claude Code compares the `version` in `.claude-plugin/plugin.json`. A push with no version change does not reach installed copies.

### Uninstall

```sh
claude plugin uninstall nested-skills@nested-skills
claude plugin marketplace remove nested-skills
```

### Install from a folder (development)

Use this method to change the code. The mod then has the id `nested-skills@inline`, and it does not update by itself.

1. Clone the repository:

   ```sh
   git clone https://github.com/cmdaltctr/nested-skills.git ~/.claude/mods/nested-skills
   ```

2. Add the folder to `CLAUDE_CODE_PLUGIN_DIRS` in the `env` block of `~/.claude/settings.json`. Separate several folders with `:` on macOS and Linux.

   ```json
   {
     "env": {
       "CLAUDE_CODE_PLUGIN_DIRS": "~/.claude/mods/nested-skills"
     }
   }
   ```

3. Restart Claude Code.

A folder copy replaces a marketplace copy with the same name. Do not use both methods on one machine. To try the mod for one session only, run `claude --plugin-dir ~/.claude/mods/nested-skills`. On Claude Code older than 2.1.287, also set `CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1`.

## Usage

| You type | What happens |
|---|---|
| `/s-adr write up the database choice` | The mod loads `s-adr` and sends your request. The model follows the skill. |
| `/s-adr` | The mod loads `s-adr` and asks the model to use it. |
| `/nested-skills` | The mod scans `~/.agents/skills` again and lists every skill it serves, plus any it skipped. |

The model can also load a skill by itself with `mcp__nested-skills__load`:

- `{ "name": "s-adr" }` returns the full `SKILL.md`.
- `{ "query": "decision record" }` returns the closest skills by name and description.

To point the model at the tool, add a line like this to your `CLAUDE.md`:

```text
Skills in subfolders of ~/.agents/skills are not in the Skill tool. Load them with mcp__nested-skills__load.
```

## How it works

- At session start, the mod walks `~/.agents/skills`. A folder with a `SKILL.md` is one skill. The mod does not look inside it for more skills.
- It skips hidden folders and the folders a skill keeps for its own files: `evals`, `node_modules`, `scripts`, `references`, `assets`, `templates`.
- The skill name comes from the `name` field in the `SKILL.md` header. With no `name`, the folder name is used.
- A name that Claude Code or another plugin already uses keeps its owner. The mod skips it and lists it under `/nested-skills`.
- When the load tool gets a name it does not know, it scans again first, so a skill added after startup is still found.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `/nested-skills` lists 0 skills | Check that your skills are in `~/.agents/skills/<folder>/<skill>/SKILL.md`. |
| A skill is under **Skipped** | Another command has the same name. Rename the skill in its `SKILL.md` header. |
| No `/nested-skills` command | Run `claude --debug`. Look for `hooks module nested-skills@nested-skills loaded`. If the line is missing, run `claude plugin list` and check that the mod is installed and turned on. |
| The model says `s-adr` is a built-in command | The Skill tool cannot see nested skills. Add the `CLAUDE.md` line from [Usage](#usage). |
| `/s-adr` shows `Send your request as a message to start.` | Claude Code refused to start the turn for the command. The skill is still loaded: type your request as a normal message. Update to 0.2.1 or later if the skill loads and nothing runs, with no message. |

## Development

| File | Purpose |
|---|---|
| `hooks/register.ts` | The hooks module. Scans the folder, registers the commands and serves the load tool. |
| `hooks/frontmatter.ts` | Reads the `SKILL.md` header and builds the skill name and menu line. |
| `hooks/search.ts` | Search for the load tool. |
| `hooks/*.test.ts` | Tests. |
| `.claude-plugin/plugin.json` | Manifest. |
| `.claude-plugin/marketplace.json` | Marketplace entry for this repository. |

```sh
claude plugin test .
claude plugin validate .
```

To release a change to marketplace users, raise `version` in `.claude-plugin/plugin.json`, then push to `main`. Installed copies ignore a push with no version change.

Mods are early access. The `$` API can change between Claude Code releases.

## Licence

Released under the MIT licence. See [LICENSE](LICENSE).
