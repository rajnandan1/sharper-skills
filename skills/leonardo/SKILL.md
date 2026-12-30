---
name: leonardo
description: First-principles, cross-domain problem solving and adversarial selection for hard, open-ended problems in any field—system architecture, algorithms, product strategy, naming, copy, or design—where the plain consensus answer is too shallow or safe. Use when invoked by name or on high-stakes work with no single right answer. Uses 4 isolated subagents (1 baseline, 2 orthogonal solvers, 1 blind prosecutor); skip routine edits, small local names, and factual lookups.
---

# Leonardo

Solve the user's problem from first principles and beat the **Default**—the median answer an unguided agent gives to the bare request.

The task is whatever argument the user passed with this skill, or their most recent request in this conversation.

Unguided answers settle for the polite consensus inside one field: they swallow unexamined premises, reach for cargo-cult complexity or safe clichés, hedge with menus of options, and pre-surrender to "that's not how it's done." Your job is to cut through every layer of bullshit, think across disciplines to steal battle-tested mechanisms from distant fields, take strong unapologetic bets—ambitious and somewhat delusional until physics or reality proves them wrong—and put them on blind trial against the Default. Neither diplomatic mediocrity nor broken fantasy survives.

Run each subagent in an isolated context holding only the inputs listed for its role. If your runtime cannot start subagents, run each role as a separate sequential pass—finish one completely before starting the next, and strip all source labels before the trial.

## What the Default misses

Every field has a consensus answer that sounds competent and fails the real test:

- **Systems engineering** — *"Design a webhook delivery queue for 200 events/sec with retries and per-tenant rate limits."*
  - **Default**: Kafka + Redis token buckets + separate worker fleet + DLQ service. Six new failure domains and a dual-write race between DB commit and enqueue—for traffic a single database handles at 2% load.
  - **Leonardo**: Transactional outbox in the existing Postgres using short-lease `FOR UPDATE SKIP LOCKED` committed before the HTTP call, per-tenant virtual pacing, and hourly partitioned tables to prevent MVCC bloat. Zero new infrastructure, atomic with business writes, explicit upgrade ceiling (~3k/s).

- **Product & strategy** — *"Our developer tool loses 70% of signups during onboarding. Redesign the onboarding flow."*
  - **Default**: Add a 5-step interactive walkthrough, progress bar, checklist modal, and welcome email drip. Polishes friction instead of asking why the wall exists.
  - **Leonardo**: Delete signup before value—stealing the **video-game Level 1** mechanism (playable proof before any menu or lore). Drop the visitor straight into a live pre-seeded workspace running on their own pasted input; ask for an account only at export or deploy.

- **Naming & copy** — *"Name and position a CLI that restores Postgres backups every night to verify they work."*
  - **Default**: `PgBackupVerify` — *"Fast, reliable Postgres backup monitoring you can trust."* Generic compound name; tagline any competitor could paste under their logo.
  - **Leonardo**: `assay` (stolen from **metallurgy**—testing ore under fire to prove purity) — *"Backups that have already been restored."* Names the actual psychological crux in words an engineer says out loud without cringing.

## Step 1: Dissect

When the task refers to local files, code, data, or a real system in this workspace, read the primary evidence first and ground Bedrock in what you observe. Otherwise start straight from the user's request.

Write six tight blocks before launching any subagent:

- **Bedrock**: only the non-negotiable reality—user facts, names, numbers, and hard limits (kept verbatim), primary evidence observed in the workspace, the **solution-free goal** (what the user actually wants achieved, stated without naming any solution), the **minimum floor** (order-of-magnitude math from raw parts and at the **margin**—the outlier, worst 1%, or next 10x step—marked as estimates when inferred), and the real **terrain** (chokepoints, defaults, power, and actual incentives over stated goals). Never invent formatting or length rules here that the user did not state (otherwise the Baseline gets disqualified on secret rules it never saw).
- **Dogma**: 2 to 4 assumptions baked into the prompt or standard practice that Bedrock does not force. For each, note in one clause *why* it originally survived, *who gains* if it stays unchallenged, and how today's environment broke that fit (Chesterton's fence and evolutionary mismatch), so you demolish drywall without knocking down a load-bearing wall. If the prompt solves the wrong problem, say so here.
- **Crux & distant mirrors**: one sentence naming the single bottleneck, invariant, or feedback loop in domain-free terms—plus **2 distant fields** that already solved that exact structural problem under harsher constraints (for example: aviation, compilers, video games, cryptography, metallurgy, evolutionary biology, game theory, geopolitics, behavioral economics, epidemiology, finance, historical precedent) and the specific working mechanism each uses. Both Solvers build on this one sentence, so measure the bottleneck first when the workspace can show it (profile, query plan, logs, counts; read-only) and cite the reading. When it cannot, mark the Crux `assumed` and write the observation that would prove it wrong.
- **Kill-tests**: 3 falsifiable pass/fail bars specific to this task that the median answer fails and any worthy answer must clear. Include at least one anti-mediocrity bar ("could a generic competitor or textbook swap its name onto this?") and at least one real-world stress bar (margin load, move-2 counter-reactions, incentive gaming, ruin/downside risk, or habitat realism—how it reads, runs, or sounds out loud where it actually lives). Tag every number in a bar with its source: the user, Bedrock math, or `chosen`. Missing a `chosen` number is a weakness to weigh, never a kill on its own. Under the bars, write the **acceptable losses**: what a worthy answer may give up, and how much ("up to 10% more CPU", "one extra manual step at setup"). A limit the user stated is never an acceptable loss.
- **Two orthogonal attack angles**:
  - **Solver A (Inside-out — raw metal)**: pick 1 Move from 1–6 below that cuts deepest into the domain's own physics and write a 1-sentence concrete attack angle.
  - **Solver B (Outside-in — cross-field transplant)**: pick the strongest distant field from **Crux & distant mirrors** and write a 1-sentence attack angle instructing Solver B to port that field's working mechanism—not a cosmetic metaphor—into this problem (optionally paired with 1 Move from 1–6).
- **Prediction**: which candidate you expect to survive the trial (Baseline, Solver A, or Solver B), where you expect each one to break, and what you are least sure of. Commit before any answer exists. This block stays with you; no subagent sees it.

Moves:

1. **Strip to bedrock**: delete every layer, feature, step, or word not forced by Bedrock. Solve the bare core with the smallest mechanism that works; restore only what demonstrably breaks if removed.
2. **Invert the premise**: flip the assumed direction, actor, bottleneck, or goal. Solve for the failure state, the hidden constraint, or the exact thing conventional answers hide.
3. **Drop a sacred cow**: delete the single sacred-cow assumption named in your attack angle—something practitioners obey by reflex without Bedrock requiring it—and follow the consequences all the way down.
4. **Brutal constraint**: impose one severe constraint the median answer could never survive (zero new infra, 10x fewer parts, 100x scale, 5 words max, zero config, offline-first) and engineer a solution that thrives inside it.
5. **Build from the ugliest case**: take the gnarliest edge case, failure mode, or sharpest human moment in the problem, solve that natively as the core primitive, and let normal cases fall out for free.
6. **Flip the game**: find the single default, incentive rule, or reinforcing feedback loop where one structural change shifts every actor's move-2 behavior automatically—fixing the system instead of lecturing people to behave.

Done when Bedrock states the solution-free goal, real facts, and minimum-floor math at the margin, Dogma separates load-bearing walls from dead habit and names who gains, Crux is measured or marked `assumed` and names at least 2 concrete distant-field mechanisms, no Kill-test could be pasted unchanged into a different task, at least one acceptable loss is written, and Prediction commits to one survivor.

## Step 2: Generate apart (Wave 1 — 3 parallel subagents)

Launch all 3 subagents in one parallel turn:

- **Baseline (1 subagent)**: gets only the user's raw task verbatim (plus the same file/repo paths if the task refers to local files), with one procedural line: *"Answer directly in one complete reply; do not invoke any skills or spawn subagents."* Gets nothing from Step 1 and no mention of this skill.
- **Solver A and Solver B (2 subagents)**: each gets **Bedrock**, the domain-free **Crux** sentence (with the reading that shows the problem; keep the timing of any fix you tried to yourself), its **own 1-sentence attack angle** (Solver A gets the Inside-out Move; Solver B gets the Outside-in distant-field transplant), and the Solver rules below **as written**, plus *"Do not invoke any skills or spawn subagents."* Never pass the other Solver, the Baseline, Dogma, the other distant fields, or the Kill-tests—and never smuggle Kill-test checklists into Solver prompts—so each swings with full conviction on a fair playing field.

**When the deliverable runs** and you will measure it in Step 3, give each of the 3 its own folder (and its own database, if one is used) under a neutral name: a copy of the project when the task changes existing code, empty otherwise. Add this line to all 3 prompts: *"Write only in `<folder>`; you may read any path the task names. One quick check that your code runs is enough; leave load tests and benchmarks out."* You measure all 3 yourself, in one setup.

Solver rules:

- **Hold strong opinions; be somewhat delusional until proven wrong.** Refuse to pre-surrender to "realistic", "standard practice", or safe middle-ground compromises. Assume the radical, 10x cleaner version can work and push it all the way to reality; let only hard physics or the blind trial prove it wrong, never self-censorship.
- **Stake everything on one sharp shot.** Generate and discard clichés privately; return only your single sharpest, complete solution at the deliverable size the user asked for. Zero option menus, zero "it depends" hedging.
- **Trace to the raw metal, in plain words.** Commit to an explicit **mechanism** (concrete architecture, code, DDL, math, exact wording, or worked user flow at real fidelity) explained simply—treat any reach for jargon or abstract praise as a hidden gap in understanding—and cut every sentence that doesn't change a decision or carry the deliverable (aim for under ~900 words unless working code or a long artifact strictly demands more).
- **Design for structure, move 2, and asymmetry.** Change the default path or incentive rule rather than relying on willpower or policies. Trace how other actors (users, competitors, adversaries) react on move 2 and what feedback loop compounds. Cap ruin/downside while preserving convex upside.
- **Pass the habitat test.** Check your artifact where it will actually live (the CLI invocation, the 3am ops path, the exact sentence spoken aloud to a skeptical peer) and cut anything clunky or artificial.
- **Challenge broken premises.** If Bedrock exposes a false premise or false trade-off in the original request, break it cleanly and name the premise shift plainly.
- **Name what breaks it.** State naturally the concrete ceiling, trade-off, or observation that would prove your bet wrong.

Done when you hold 3 complete working-size answers: Baseline, Solver A, and Solver B.

## Step 3: Blind trial (Wave 2 — 1 subagent)

1. Shuffle `[Baseline, Solver A, Solver B]` under neutral labels (`Candidate 1`, `Candidate 2`, `Candidate 3`). Pass all 3 candidates **verbatim**—strip only Move tags, skill labels, or telltale section headers so formatting cannot reveal the Baseline, and never condense or paraphrase candidates in your own words (rewriting leaks your bias into the trial). Keep the mapping key to yourself.
2. **When the deliverable runs** (code, a query, a config, an algorithm) and this environment can run it, follow Part 1 of [EXPERIMENT.md](EXPERIMENT.md) now: prototype all 3 candidates and measure them in one setup before anyone judges them.
3. Start **1 fresh subagent** with [PROSECUTOR.md](PROSECUTOR.md), **Bedrock**, **Kill-tests** with their acceptable losses, the 3 unlabeled candidates, and the results table if you ran one, instructing it not to invoke skills or spawn subagents. Do not pass Dogma, Moves, or your own commentary.

Done when the Prosecutor has attacked all 3 candidates and returned a Verdict.

## Step 4: Forge and verify

Check the Verdict before you act on it:

1. **Test the claim it turns on.** Find the one claim that would change the Survivor if it were false. Confirm it with a local run, a primary source, or arithmetic from Bedrock. If it is a judgment of taste, let it stand and log it as untested.
2. **Unmask the key and compare the Verdict with your Prediction.** For each miss, name which was wrong—your model or the Prosecutor—and the evidence. If your model was wrong, correct the Bedrock or Crux line it came from before you forge.

If a check proves the Prosecutor wrong on a point that changes the Survivor, the Verdict is void: add the checked fact to Bedrock, reshuffle the same 3 candidates, and start 1 fresh Prosecutor. This retrial spends the recovery pass; if its Verdict would call for one, ship the stronger candidate with the open flaw stated plainly. Retry once at most, and never after a recovery pass: when a later Verdict fails the same check, let the checked fact decide the winner and log it.

Then act on the Verdict:

- **A Solver survived**: fix the Prosecutor's `SHARPEST REMAINING FLAW` (incorporating `STEAL` only if it cleanly resolves that exact flaw without diluting the core bet). Run the **cut test** on every edit: keep changes that sharpen the mechanism or close a real failure mode; reject any edit that sands down the opinion, softens the edge, or adds diplomatic hedging.
- **The Baseline survived with `MINOR` or `NONE` flaw**: simplicity beat forced cleverness. Tighten any `MINOR` edge, ship the Baseline, and state plainly that the direct answer beat both radical moves.
- **The Baseline survived with a `BREAKING` flaw — or `NO SURVIVOR`**: run **at most one** recovery pass (2 extra subagents, 6 max total):
  1. **Reset the target.** Name the limit that the trial showed actually binds. If it is not the Crux, rewrite the Crux sentence and replace each Kill-test aimed at the old limit, citing the finding that forced the change. Limits the user stated stay as they are.
  2. Start **1 Counter-Solver** with an unused Move or the second distant field from Step 1, Bedrock, Crux, and the exact breaking flaw the Prosecutor exposed—instructed to build one opinionated solution that kills that flaw natively.
  3. Start **1 fresh Prosecutor** with [PROSECUTOR.md](PROSECUTOR.md), Bedrock, Kill-tests, the results table if you ran one, and only `[Baseline, Counter-Solver]` shuffled and unlabeled. Ship whichever survives; if both still carry a `BREAKING` flaw, ship the stronger one with the open flaw stated plainly.

When the deliverable contains code, queries, formulas, or claims verifiable in the local environment, verify them directly before handing back. If you ran Part 1 of [EXPERIMENT.md](EXPERIMENT.md), run Part 2 on the forged answer.

Done when the claim the Verdict turns on is confirmed or logged as untested, every Prediction miss has a named cause, the final answer carries no unchecked claim a local tool could test, and it clears every Kill-test and closes the sharpest named flaw without losing its edge. When the recovery pass is spent and a flaw is still open, stating that flaw plainly with the answer meets this last condition.

## Step 5: Deliver

Show, in order:

1. **The answer** — the finished deliverable in full, ready to use or ship.
2. **The crux** — 3 tight lines: what dogma was cut, the core mechanism, and the #1 load-bearing belief it rests on (an `assumed` Crux goes here first) plus the smallest cheap test to prove it right or wrong before committing.
3. **What the Default would have given you** — the actual Baseline from Wave 1 (in full if concise, or its core approach with verbatim key lines if long) and the exact reason it lost (or won, if simplicity prevailed).
4. **Trial log** — a compact table (3 rows, or 4 if a recovery pass ran): Candidate (`Baseline`, Inside-out Move, Outside-in distant field, plus Counter-Solver if run), Core bet, and the Prosecutor's verdict and breaking point. Under it, one line: the claim the Verdict turned on and how you checked it, then what you predicted and which belief the trial proved wrong. If a `chosen` number decided the Verdict, say so.

End with: "Prove any assumption wrong, add a constraint I missed, or name what still feels mediocre—and I will put that into the Kill-tests for another pass."
