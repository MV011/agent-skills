---
name: hunt-10x
description: Evidence-driven multi-family codebase audit for high-leverage improvements across any lens (performance, reliability, security, cost, CI/DX, UX, or simplification), with built-in execution preflight and optional bounded-parallel implementation. Use when the user says "hunt 10x", "10x audit", "hunt for wins", or "hunt-10x preflight".
---

# Hunt 10x

Discover high-leverage, verifiable improvements across any subsystem using independent multi-family passes — then optionally land approved wins safely in bounded parallel waves without generating unverified slop.

## Modes

- **Audit (default, strictly read-only):** Discover, verify, and rank candidates with proof plans. Never edits code.
- **`hunt-10x preflight` (read-only):** Run the 4-stage readiness audit alone (for `hunt-10x` execution or any parallel swarm).
- **Execute (explicit authorization only):** Implement user-approved candidates in isolated branches/worktrees after passing preflight.

## Lenses, Exposure & Proof Bars

Works for any lens the user names. **Do not apply latency/frequency math universally** — use the exposure metric and proof standard that matches the lens:

| Lens | Exposure Metric (Required Source or Tag `assumed`) | Proof Standard |
| --- | --- | --- |
| **Performance** | Representative workload / call frequency / latency p95 | Serialized before/after benchmark or profiler trace |
| **Reliability** | Failure likelihood × blast radius / recovery cost | Failing → passing repro test or fault-injection trace |
| **Security & Privacy** | Reachability × data sensitivity / control gap | Concrete exploit/access repro or policy-check proof |
| **Cost & CI** | Monthly spend / CI minutes / critical-path time | Measured token, query, or pipeline-duration delta |
| **DX & Velocity** | Dev-minutes per week / flake rate | Reproducible build/test timing or flake-rate drop |
| **UX & Accessibility** | Affected user flow / friction / WCAG barrier | Before/after capture, DOM/a11y check, or CLS trace |
| **Simplification** | File churn / coupled dependencies / LOC deleted | Net deletion with behavior-preserving test pass |

A "10× win" is an evidenced aspiration where measurable — **never a quota**. Returning zero qualifying candidates is a valid, respected outcome.

## Step 1: Lock Scope, Lens & Proof Bar

Establish before dispatching discovery:
1. Target repo/subsystem and lens (propose 2–3 lenses if unspecified).
2. Acceptable proof standard from the table above. Reject speculative "probably cleaner/faster" ideas with no decisive check.
3. Sensitive-repo check (follow sibling `council/references/dispatch.md` for `sensitive_repo`, refusal handling, and per-family footers — security lenses frequently trigger refusals; never treat a refusal as "no findings").

## Step 2: Independent Multi-Family Discovery (Read-Only)

Run read-only discovery passes in parallel across available model families (**Gemini**, **Claude**, **Codex** via sibling `council/references/dispatch.md`). Use neutral, non-leading framing:

> "Investigate `<scope>` independently for `<lens>`. Identify the largest defensible, high-leverage improvements — including opportunities to delete or avoid work entirely. For each candidate, provide exact `file:line` evidence, root mechanism, exposure (with source, or mark `assumed`), expected impact and uncertainty, implementation risk, and the cheapest decisive validation. Returning zero qualifying findings is valid. Do not invent speculative micro-optimizations, edit files, or spawn subagents."

## Step 3: Verify & Rank Candidates

1. Deduplicate across families and verify every `file:line` mechanism against real code immediately (drop hallucinations).
2. Score two axes separately — **never conflate problem severity with patch risk**:
   - **Impact & Exposure (`high` / `medium` / `low`)** + **Confidence (`high` / `medium` / `low`)** + **Exposure source (`measured` / `observed` / `assumed`)**
   - **Implementation Risk (`low` / `medium` / `high`)**
3. Present the ranked table:

| # | Candidate (`file:line`) | Found by | Lens exposure (source) | Expected impact | Confidence | Risk | Cheapest proof |
| --- | --- | --- | --- | --- | --- | --- | --- |

## Step 4: Optional Directed Deepening ("Keep Hunting")

When Pass 1 only finds surface wins and the user asks to dig deeper, run a **directed discovery** pass (explicitly labeled non-blind) with an exclusion list of Pass 1 findings, asking fresh delegates to inspect deeper layers (I/O, caching, cross-boundary contracts, data layout, redundant work). Explicitly reiterate that zero additional qualifying wins is valid. Cap at **3 discovery passes** unless extended by the user.

## Step 5: Preflight Gate (Required Before Any Parallel Execution)

Run this read-only readiness audit (also invocable standalone as `hunt-10x preflight`) before spawning parallel workers. Measure real signals (`gh run list` for CI duration, OS cores/RAM/load, git worktree/lockfile/port check) instead of guessing.

Score each gate `PASS` / `WARN` / `FAIL` / `UNKNOWN` / `N/A` with evidence:

1. **Task fit (Discovery vs. Implementation):** Many independent, verifiable units (`PASS`) vs. tightly coupled bug, unclear greenfield design, or overlapping files (`FAIL` — use single agent + `council plan` instead).
2. **Autonomous validation:** Can workers run the Step 1 proof commands unattended without asking the human? Missing proof environment **blocks implementation** (though read-only discovery is still fine).
3. **Compute, collisions & capacity:** Check local CPU/RAM/load, port/DB/Docker/lockfile/migration collisions, CI runner & quota capacity, and whether worker loops exceed the runtime's prompt-cache TTL. Note any machine rule (e.g., keeping heavy builds off a laptop).
4. **Release safety net & stop budget:** Canary/nightly/feature-flag/rollback path, explicit stop cap (max PRs / spend / time), and repository merge-ownership rules.

**Verdict mapping:**
- Any `FAIL` on Gates 1–2 → **`NO-GO`** (stop and name exact prerequisite).
- Any `WARN`/`UNKNOWN` or missing release safety net → **`GO WITH GUARDRAILS`** (cap concurrency, require manual merge gate).
- All `PASS` → **`GO`**.

## Step 6: Bounded-Parallel Execution (Explicit Authorization Only)

1. **Unbounded backlog, bounded active concurrency:**
   `active_workers = min(independent_ready_tasks, runtime_slots, compute_capacity, proof_environments, approved_budget)`.
   Build a file + shared-resource (lockfile, schema, port, cache) ownership map first; group colliding tasks into one worker and launch in waves.
2. **Serialized measurement slot:** Never trust performance benchmarks run concurrently against heavy parallel builds — run final before/after benchmarks in a serialized slot.
3. **Same-family builders (configurable preference):** Prefer spawning implementation workers in the coordinator's own model family (reserving cross-family models for discovery and review). If the runtime cannot pin same-family workers, report that and execute sequentially within authorization.
4. **Local worker contract (never inherit external skill permissions):**
   - Owned isolated branch/worktree per win; minimal surgical diff.
   - Must pass the Step 1 proof bar; if proof fails to confirm a real win, abort and report instead of filing a weak PR.
   - **Authority boundary:** Default to local branch + proof handoff. Pushing, opening PRs, rebasing, or force-pushing happen **only** when explicitly authorized by the user (do not implicitly import `full-stop` or `full-send` permissions).
5. **Handoff manifest:** Emit a revision-bound summary (`branch`, `base_sha`, `head_sha`, `proof_status: reproduced|evidenced|claimed`, `measured_delta`, `pr_url`) ready for `pr-sweep` or `pr-sweep digest`.
