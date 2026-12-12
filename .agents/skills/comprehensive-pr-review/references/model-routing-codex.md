# Codex / GPT Model Routing

**Read this file when leaves run on GPT models** — either (a) the skill itself is running on a Codex runtime, or (b) a Claude (or other) runtime cross-dispatches review leaves through the Codex CLI (`codex exec`) for second opinions on a separate quota pool. On a Claude runtime dispatching Claude subagents, use `references/model-routing-claude.md` instead; the two can coexist in one run (e.g. Claude leaves + one Codex adversarial pass).

## Tier → model mapping (GPT-6.3 Astra + GPT-6.2 Sol, from 2026-12-12)

Owner ruling (2026-12-12): GPT-6.3 Astra is much better than 6.2, and there is no GPT-6.3 Sol yet, so 6.3 Astra takes more of the work at different efforts. `gpt-6.3-astra` runs `strong`, `heavy` and `deep` at `high` / `xhigh` / `xhigh`: the owner, #1509: "I think xhigh is a good ceiling. Very very rarely max, for the very hardest ones." So xhigh is the ceiling; max only for one of the very hardest reviews, by explicit per-review approval. `gpt-6.2-sol` keeps `cheap` (owner: "the simplest checks can stay on 6.2 sol tho"). `standard`, where most leaves run, uses `gpt-6.3-astra` as a **TRIAL** (see below). This replaces the 2026-09-30 ruling ("sol for as much as possible, astra at the very top, xhigh").

| Tier | Model ID | Effort | Role | Key constraints |
|---|---|---|---|---|
| `cheap` | `gpt-6.2-sol` | `high`–`xhigh` | Triage, mechanical checks, patch application, **style + comment review** (via task `codex` overrides); `trivial-review` at `xhigh` | Same default effort as `standard`; while the `standard` TRIAL runs, the two also differ in model. Retry: hard rule 5 (`triage`, `trivial-review` and `apply-patch` retry on their `standard` fallback, `gpt-6.3-astra` during the TRIAL; substitute: `gpt-6.1-sol`) |
| `standard` | `gpt-6.3-astra` (**TRIAL**) | `high`–`xhigh` | Most review dimensions (logic + silent-failure at `xhigh`) | TRIAL from 2026-12-12, review point 2026-12-19; switch-back: `gpt-6.2-sol` ($2/$10 per 1M, cached input $0.10; a quarter of astra's price). Retry: hard rule 5 (substitute: `gpt-6.2-sol` during the TRIAL, `gpt-6.1-sol` after a switch-back) |
| `strong` | `gpt-6.3-astra` | `high`–`xhigh` | Coordinator, adjudication, universal fallback (design-review at `xhigh`) | Also the vision tier (`-i`). Was `gpt-6.2-sol` `xhigh` until 2026-12-12. Retry: hard rule 5 (substitute: *Astra fallback*) |
| `heavy` | `gpt-6.3-astra` | `xhigh` | Large-PR `deep-dive`; `deep`'s fallback tier (on Codex the same model, so a failed `deep` dispatch takes the *Astra fallback* instead) | One rung below deep. Was `gpt-6.2-sol` `max` until 2026-12-12. Retry: hard rule 5 (substitute: *Astra fallback*) |
| `deep` | `gpt-6.3-astra` | `xhigh` | Risk-surface (security/migration) review | $8/$40 per 1M, cached input $0.40 (same as `gpt-6.2-astra`). Was `gpt-6.2-astra` `xhigh` until 2026-12-12; `max` only by explicit per-review approval. Retry: hard rule 5 (substitute: *Astra fallback*) |

**`standard` TRIAL (owner 2026-12-12, #1506):** "Yes, trial it now (option 1)", amended the same day: "the simplest checks can stay on 6.2 sol tho". `standard` runs `gpt-6.3-astra` at its unchanged effort. **Review point 2026-12-19:** compare the findings' quality and the cost against `gpt-6.2-sol` on comparable PRs; the owner then keeps or ends it. **Switch-back:** routing reverts with one config edit, `codex_tiers.standard.model` in `config/dispatch.json` back to `gpt-6.2-sol` (the tier's fallback follows its model). The same change then removes every TRIAL mention of `standard` in `config/dispatch.json`, this file, `SKILL.md` and the generated `.claude/agents/comprehensive-pr-review.md` (`grep -ni trial` over the four finds them, upper and lower case). `strong`, `heavy` and `deep` on `gpt-6.3-astra` are the owner's direct instruction, not part of the trial.

`gpt-6.3-astra` was released on 2026-12-11 and is in the Codex catalog (`codex debug models`) at priority 1 on **Codex CLI 0.177.1**; supported efforts: `low`…`max`, `ultra` and `persistent`. **Astra fallback** (the substitute model for a FAILED `gpt-6.3-astra` dispatch; when a substitute is used is decided by the *Codex retry policy*, hard rule 5): `gpt-6.2-sol` for a `standard` dispatch during the trial (its model before the trial), else `gpt-6.2-astra` (or `gpt-6.2-sol` if the catalog does not list 6.2 Astra), always at the effort of the dispatch that failed. It covers failures only, never a safety refusal. It is a recorded substitution, not a coverage gap: tag the leaf `degraded: true` and name the model and effort that ran. `gpt-6.2-sol` and `gpt-6.2-astra` were live-probed on **Codex CLI 0.170.0**; supported efforts: `low`…`max` plus `ultra`. History: `gpt-6.1-sol` needed **Codex CLI ≥ 0.159** (0.158 rejected the ID on a ChatGPT login with "model is not supported when using Codex with a ChatGPT account"). If a newer ID is rejected that way, upgrade the CLI (`brew upgrade --cask codex`) before assuming the model is unavailable.

Beyond `deep`: effort **`ultra`** (astra and the sols; not luna) spawns parallel delegate subagents — a different execution mode, not just more thinking. It is slow and the most expensive option there is. **Opt-in only**, for plan-level/architecture-level passes on very large PRs; never route ordinary review dimensions to it. The same holds for `gpt-6.3-astra`'s **`persistent`** effort (a 24-hour working budget): opt-in only, never for review leaves.

`gpt-5.3-codex-spark` (near-instant, text-only) is **no longer in the Codex model cache** as of 2026-09-22. Use `gpt-6.2-sol` `low` for fast paths unless a live probe shows spark is back.

Do **not** route to `gpt-5.5` or older generations. Use GPT-6.3, GPT-6.2, GPT-6.1, GPT-6 and GPT-5.6 only. If a model misbehaves on a task, its substitute stays within those families, as hard rule 5 picks it (the *Astra fallback* for `gpt-6.3-astra`; `gpt-6.1-sol`, then `gpt-6-sol`, then `gpt-5.6-terra` for `gpt-6.2-sol` when the CLI rejects an ID: a preference order, not more retries), never a prior generation. `gpt-6-luna` is off the review routing since 2026-09-30.

**Verify before trusting this table on a new machine or after a model-generation bump:** `~/.codex/models_cache.json` is the Codex CLI's own authoritative model list; confirm a candidate with `codex exec --skip-git-repo-check -m <id> -c model_reasoning_effort=low "Reply OK" </dev/null`. Never guess model IDs from training data.

## Hard rules

1. **Always pass `-m` and `-c model_reasoning_effort` explicitly on every dispatch.** The user's `~/.codex/config.toml` default is `gpt-6.2-sol` at effort `xhigh` (updated 2026-11-18), the wrong model for `standard` (during the trial), `strong`, `heavy` and `deep`, and above most `cheap` and `standard` efforts, and it can change at any time; an unspecified leaf silently inherits it.
2. **Review leaves run `-s workspace-write`: pass it explicitly.** Leaves can then run tests and write scratch files in the worktree and `$TMPDIR`, but nowhere else. Do not use `-s read-only`: it blocks Jest's cache and heredoc temp files, and on 2 Nov 2026 blocked reviewers improvised a `node -e` Jest launcher that fork-bombed the machine. Do not omit `-s` either: on machines configured with `sandbox_mode = "danger-full-access"` a bare `codex exec` has full write access. Review leaves must not commit, push or edit tracked files; say so in the leaf prompt. Only Step-7 `apply-patch` dispatches may change tracked files.
3. **Escalation ladder (one rung at a time):** gpt-6.2-sol high (`cheap`) → gpt-6.2-sol xhigh (`cheap`'s upper band, e.g. `trivial-review`) → gpt-6.3-astra high (`standard` TRIAL, `strong`) → gpt-6.3-astra xhigh (`standard`'s upper band, e.g. `logic-review`; `heavy`; `deep`). xhigh is the ceiling (owner, #1509); max only for one of the very hardest reviews, by explicit per-review approval. `gpt-6.2-astra`, `gpt-6.1-sol`, `gpt-6-sol` and `gpt-5.6-terra` are off the ladder; they are only fallbacks when a dispatch errors.
4. **The coordinator never runs on a cross-dispatched Codex leaf.** Cross-model dispatch is for leaves only; orchestration state stays in the host runtime.
5. **Codex retry policy.** On a Codex runtime and for `codex exec` cross-dispatch this rule REPLACES step 1 of SKILL.md's *Refusal & failure handling*; its steps 2-4 still apply. A dimension gets at most ONE retry for a failure, plus, on a `gpt-6.3-astra` dispatch, ONE reframed same-model retry for a safety refusal.
   - **Failure** (API error, rate limit, crash, empty output, a model ID the CLI rejects): (a) if the task has a `fallback` tier whose Codex model differs from the one that failed, retry the identical task there, at the fallback's own effort if it names one, else at the effort that failed (e.g. `triage`: `cheap` `gpt-6.2-sol` → `standard`, `gpt-6.3-astra` during the trial; `apply-patch` → `standard` at `low`); (b) otherwise (no `fallback`, or it resolves to the model that failed), retry once on the failed model's substitute at the effort that failed: `gpt-6.3-astra` → the *Astra fallback* above (e.g. `logic-review`: `standard` → `strong`, both `gpt-6.3-astra` during the trial → `gpt-6.2-sol` `xhigh`; `security-review` → `gpt-6.2-astra`); `gpt-6.2-sol` → `gpt-6.1-sol`; (c) if the dispatch that failed was already that retry, the dimension is degraded with no coverage.
   - **Safety / cyber refusal on a `gpt-6.3-astra` dispatch** (a model decline, or the cyber-risk flag the cyber gate looks for in the Codex log, even when the process exits 0; a retry dispatch included): ONE retry on the same model and effort, reframed in plain, non-adversarial wording (a plain defect review for a review leaf). Refused again: that dimension is UNAVAILABLE (for the coordinator, the coordination step); record it as degraded, never as a pass; the run still completes (SKILL.md step 4). Never swap models for a refusal: another model's answer is no evidence, and the sol fallback does not help. This holds for every `gpt-6.3-astra` dispatch: every task on `strong`, `heavy` and `deep`, every task on `standard` during the trial, and the coordinator, with or without a `fallback`. A refusal on any other model (`gpt-6.2-sol`, or a substitute `gpt-6.2-astra` / `gpt-6.1-sol`) is handled as a failure under (a)-(c), so a refused substitute retry leaves the dimension degraded. A reframed refusal retry that then fails for any other reason also leaves the dimension degraded, never followed by a model swap.
   - Record the producing model and effort (e.g. `gpt-6.3-astra (xhigh)`, or `gpt-6.2-astra (xhigh)` on a substitute) in the findings table.
6. **Vision dimensions route to `gpt-6.3-astra`.** If the PR includes UI screenshots, visual diffs, or asset changes needing visual judgment, attach images with `-i <file>` and use `strong` or `deep` regardless of the dimension's normal tier.

## Headless dispatch mechanics (`codex exec` from any runtime)

```bash
LOG=$(mktemp -t codex-review)
codex exec --skip-git-repo-check \
  -m gpt-6.2-sol -c model_reasoning_effort=high \
  -s workspace-write \
  [-i screenshot.png] \
  "<self-contained leaf prompt>" </dev/null >"$LOG" 2>&1 &
CODEX_PID=$!
```

- **`</dev/null` is mandatory** — codex exec waits on stdin after finishing when stdin is an open pipe, leaving an idle zombie process.
- Log to a file; poll `kill -0 $CODEX_PID` + `tail`; enforce a timeout (scale up for astra xhigh/max/ultra). macOS has no `timeout`: poll `kill -0 $CODEX_PID` against a deadline.
- **Cleanup is PID-only** (`kill $CODEX_PID`, children via `pkill -P $CODEX_PID`). NEVER `pkill -f codex` / `killall codex` — other Codex jobs run concurrently on the machine and a pattern kill takes them all down.
- Prompts must be **self-contained**: GPT leaves have zero conversation context. Include branch, base, file list, focus areas, and the finding-format contract verbatim from `references/agent-prompts.md`.
- Sessions are resumable (`codex exec resume --last`) — prefer resuming for follow-up rounds on the same leaf.

## Per-task `codex` overrides

A task in `config/dispatch.json` may carry a `codex` block (`{tier, effort}`) that applies **only** on Codex runtimes / `codex exec` cross-dispatch. Resolution: `task.codex.effort` > the override tier's `codex_tiers` effort > `task.effort` > `codex_tiers[tier].effort`. Current overrides: `style-review` and `comment-review` → `cheap` (`gpt-6.2-sol` high, up from the task's `medium`). Other runtimes ignore the block, so style review stays on Opus 5.5 on Claude.

## Effort mapping

`effort` values in `config/dispatch.json` map 1:1 onto `-c model_reasoning_effort=<value>` (low/medium/high/xhigh/max — all first-class CLI values, unlike Claude Code where effort is prompt-encoded). Resolve each task's effort as described under *Per-task `codex` overrides*; `ultra` and `persistent` only on explicit request. `gpt-6-luna` rejects `ultra`.
