# Agent Skills

Portable agent skills packaged once and exposed through multiple installation surfaces.

## Included Skills

| Skill | Purpose |
| --- | --- |
| `test-challenger` | Review tests for coverage, false positives, reliability, and framework-specific gaps. |
| `comprehensive-pr-review` | Run a structured multi-agent PR review before merge. |
| `design-review` | Review a change's architecture from its design surface (infrastructure-as-code, schemas, contracts, permissions) before the code review. |
| `explainer-film` | Make a short narrated animated film of how a system works: the picture drawn as code, voiced by any TTS command, recorded to MP4. Needs Node 22+, ffmpeg and Playwright. |
| `council` | Run an independent three-model-family peer review (Gemini, Claude, Codex) for planning before code exists, engineering decisions, diff/PR reviews, and quick single-family checks. |
| `hunt-10x` | Run an evidence-driven multi-family codebase audit for high-leverage improvements across any lens, with built-in execution preflight and optional bounded-parallel implementation. |
| `pr-sweep` | Batch-triage open pull requests on separate Win and Shipping Risk axes with three model families, transactional merge safeguards, and campaign digest reporting. |

`test-challenger` is the normalized packaged name for the original `test-challenge` source skill.

## Repository Layout

```text
.agents/skills/              # Canonical portable skills
.claude/agents/              # Generated Claude Code subagents
commands/skills/             # Generated Gemini CLI commands
scripts/install_skills.py    # Cross-runtime local installer
scripts/sync_adapters.py     # Regenerates Claude/Gemini adapters
```

## Quick Install

### Codex

```bash
python3 scripts/install_skills.py --target codex all
```

### Claude-compatible Skills

```bash
python3 scripts/install_skills.py --target claude-skills all
```

### Claude Code Subagents

```bash
python3 scripts/install_skills.py --target claude-subagents all
```

A subagent wrapper reads the scripts, references and examples of its skill from `~/.claude/skills/<skill>/`, so install the Claude-compatible skills (`--target claude-skills`) as well. Coordinator-only multi-family skills (`council`, `hunt-10x`, `pr-sweep`) are installed as Claude skills rather than restricted subagents.

### Gemini CLI

```bash
gemini extensions install https://github.com/MV011/agent-skills
```

This installs the extension-backed commands:

- `/skills:test-challenger`
- `/skills:comprehensive-pr-review`
- `/skills:design-review`
- `/skills:explainer-film`
- `/skills:council`
- `/skills:hunt-10x`
- `/skills:pr-sweep`

### Universal / Open Agent Skills

```bash
python3 scripts/install_skills.py --target universal all
```

That copies the canonical skills into `~/.agents/skills/`, which is the shared install surface used by the open Agent Skills convention and similar toolchains.

## Keeping Adapters In Sync

After changing any `SKILL.md`, regenerate the Claude and Gemini wrappers:

```bash
python3 scripts/sync_adapters.py
```

## More

Detailed install notes and upstream documentation links live in `docs/install.md`.
