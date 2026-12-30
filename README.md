<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/sharper-skills-horizontal-white.svg">
  <img alt="sharper-skills" src="brand/sharper-skills-horizontal.svg" width="480">
</picture>

Eight skills for coding agents. Six make the agent more precise before it acts. One solves hard open-ended problems from first principles. One checks that you understand what it did. Each skill is a folder with a `SKILL.md` file. Any agent that reads that format can use it: Claude Code, Codex, Cursor, OpenCode, Gemini CLI, GitHub Copilot, and others. `/leonardo` does the task itself. The other seven shape the prompt, the plan, the investigation, the next session, or your understanding of the change.

The repo also holds Scribe, a mod that works only in Claude Code. A mod is code that changes Claude Code's own interface, not written instructions for the agent, so Scribe is not one of the eight skills, and you install it on its own. The Scribe section below describes it.

## The skills

The first three skills are prompt lenses. Each lens rewrites your task. It then hands the new prompt back to you. You reply `go` to run it. The lenses come from Felix Rieseberg's post "How to be more ambitious: A tutorial for humans with models".

- `/higher <task>` strips the proposed build out of a task and rewrites it for the highest concrete outcome the agent can build and prove on `go`. It separates terrain facts to keep from proposed artifacts or edits to drop, names the next step up that breaks executability, and checks that completing the original task cleanly still falls short and that a different mechanism can win without it.
- `/deeper <task>` rewrites a task to use what a top professional in the field would use. That means the rawest inputs, named instruments, and a check outside the model.
- `/wider <task>` rewrites a task to use the methods of other fields. It also names a red team that attacks the result.

The other three skills work from evidence. They come from copyconstruct's post "How to effectively debug when you no longer understand the code".

- `signal-first-plan` runs before you build a feature. It lists every exit the feature's data leaves through. It puts a countable signal on each exit. It checks the signals against main, the branch before your change. The agent invokes it on its own when you ask for behaviour that ships to users or other systems.
- `debugging-by-constraints` runs on production bugs and review findings. It gathers facts first. It picks a control, a case that is equal to the broken one except for the suspected difference. It builds a matrix of hypotheses against facts. It keeps the one hypothesis that fits every fact. The agent invokes it on its own. You can also run `/debugging-by-constraints`.
- `/debug-retro` runs after a debug session. It counts each time you had to step in. It turns each one into a lasting rule. It has had the least use so far.

The next skill does the work itself across any field: system architecture, algorithms, product strategy, org workflows, operations, naming, copy or design. It combines first-principles dissection, cross-domain mechanism transplants, isolated parallel exploration, and blind adversarial falsification.

- `/leonardo <task>` solves a hard open-ended problem and aims to beat the Default, the median answer an unguided agent gives to the bare request. First the agent dissects the task into **Bedrock** (user facts verbatim, the solution-free goal, minimum-floor math at the margin, and real terrain), **Dogma** (assumptions to strip, separating load-bearing walls from dead habit and naming who gains if each belief stays unchallenged), a domain-free **Crux** with 2 distant fields that already solved the same structure, and 3 falsifiable **Kill-tests** with the losses an answer may accept. It also writes down which answer it expects to win, and no subagent sees that prediction. Then it runs 2 waves of isolated subagents. Wave 1 launches 3 subagents in parallel: 1 uncontaminated Baseline on the bare request, 1 inside-out Solver attacking the domain's own physics with one of 6 Moves, and 1 outside-in Solver porting a working mechanism from a distant field. When the answer can run on your machine (code, a query, a config), the main agent then builds a small prototype of each of the 3 and measures them in one setup (`skills/leonardo/EXPERIMENT.md`). Wave 2 passes all 3 answers verbatim, shuffled and unlabeled, to 1 blind Prosecutor (`skills/leonardo/PROSECUTOR.md`), which tries to break every candidate on Bedrock, mediocrity, broken fantasy, move-2 counter-reactions and ruin risk—never scoring 1 to 5 and never killing an answer merely for being bold. Before it accepts the verdict, the main agent tests the claim the verdict turns on and compares the result with its prediction. If that claim is false, 1 fresh Prosecutor repeats the trial. The main agent then closes the Survivor's sharpest remaining flaw (or keeps the Baseline honestly if simplicity won; at most 1 recovery pass if the Baseline still carries a breaking flaw or every candidate fails, and none after a repeated trial). You get the finished answer, the crux with its smallest cheap test, the real Baseline and why it lost, and the trial log. An agent that cannot start subagents runs each role as a separate sequential pass. The prototype step and the verdict check come from copyconstruct's post "How to grow as an engineer when you no longer write code".

A normal run starts **4 subagents** (1 Baseline, 2 Solvers and 1 Prosecutor; hard cap of 6 on a failed-round recovery), and the skill has no spending cap. The agent can also start `leonardo` on its own when your task fits, so an unasked start costs as much as one you typed (the Start a skill section below shows how to stop the agent from starting it on its own). In 5 live test runs in Claude Code (`claude-opus-5-5`) on 2026-12-17 across systems engineering, naming, product strategy, engineering org workflow and healthcare operations, the 4 clean 4-subagent runs took 5.2 to 7.8 minutes and cost $1.44 to $2.04 by Claude Code's own cost report (down from 13+ subagents, 10 to 15 minutes and $7.70 to $11.20 in v0.12.0). A plain answer to the same kind of task costs about $0.40. Tasks with runnable code take longer and cost more, because the skill also builds and measures prototypes: 1 run on 2026-12-30 (`claude-opus-5-6`, a webhook queue on a local Postgres) took about 32 minutes and cost $6.15. That cost includes load tests that the subagents ran on their own. The skill tells them to leave load tests out, so a run may cost less.

The last skill checks you, not the agent. It comes from Addy Osmani's post "Critical thinking when agents do the work".

- `/defend` runs after a session or a change. It writes an HTML report on what the session decided and changed: the context, the intuition, each decision with who made it and the evidence behind it, and, for code, the existing code the change relies on. Questions at the bottom ask you to reason with the work, starting with the decisions you agreed to in a quick reply. You answer in your own words, and the agent grades each answer against a rubric it wrote first. The pass mark is every answer right. What you do next, such as a merge, is your call.

## Install

Pick one of the three ways.

### Any agent, one skill at a time

The `skills` CLI from Vercel Labs installs skills from a GitHub repo into the folder your agent reads. Its source is https://github.com/vercel-labs/skills. It needs Node.js 22.20 or later. Run it from your project:

```
npx skills add rajnandan1/sharper-skills
```

The CLI lists the eight skills and the agents it finds on your machine. You pick the skills and the agents you want. The CLI installs the skills into the current project. Add `-g` to install them for every project.

To skip the prompts, name the skills and the agents:

```
npx skills add rajnandan1/sharper-skills --list
npx skills add rajnandan1/sharper-skills --skill deeper -a claude-code
npx skills add rajnandan1/sharper-skills --skill debugging-by-constraints --skill debug-retro -a codex -a cursor -g
```

`npx skills update` pulls new versions later. `npx skills remove deeper` removes one skill.

### Claude Code, all eight as a plugin

1. Run `/plugin marketplace add rajnandan1/sharper-skills`.
2. Run `/plugin install sharper-skills@sharper-skills`.

When you install the plugin, each skill also answers to its prefixed name, such as `/sharper-skills:higher`.

### By hand

Copy the whole folder of each skill you want from `skills/` into the folder your agent reads. The folders of `deeper`, `higher`, `wider`, `defend` and `debug-retro` hold an `agents/` folder for Codex; copy it too (see Start a skill).

- Claude Code reads `~/.claude/skills/`.
- Codex reads `~/.agents/skills/`.
- Cursor reads `~/.cursor/skills/`.

## Start a skill

To start a skill yourself, type its name and then the task, such as `/deeper add retry logic`. Codex uses `$deeper` instead of `/deeper`. If you type only the name, the three lenses (`deeper`, `higher`, `wider`) and `leonardo` work on your last message in the conversation, and `defend` works on everything the conversation produced.

`signal-first-plan`, `debugging-by-constraints` and `leonardo` also start on their own when your task matches their description. The other five, `deeper`, `higher`, `wider`, `defend` and `debug-retro`, are meant to start only when you type their name. Claude Code and Cursor wait for you because of the `disable-model-invocation: true` line at the top of each of those five `SKILL.md` files. Codex waits because of the `agents/openai.yaml` file in each of those five skill folders. The OpenCode, Hermes and Gemini CLI agents have no such setting, so their model can start one of the five unasked. `defend` writes an HTML report and a rubric file, and `debug-retro` writes rules to a file under `~/.sharper-skills/`, so an unasked start can leave files you did not ask for. You can still install the five in those agents. To rule out unasked starts there, install only `signal-first-plan` and `debugging-by-constraints`: `npx skills add rajnandan1/sharper-skills --skill signal-first-plan --skill debugging-by-constraints`. Add `--skill leonardo` only if you accept that those agents can start it on their own, at the cost described above.

`leonardo` starts 4 subagents (up to 6 on a recovery pass), so a start on its own can still cost more than a plain reply: $1.44 to $2.04 in the 4 clean test runs on 2026-12-17, and $6.15 in 1 run on 2026-12-30 that also built and measured prototypes. To make it start only when you type its name, add the line `disable-model-invocation: true` to the front matter of its `SKILL.md`. In Codex, add a file `agents/openai.yaml` to its folder, with `allow_implicit_invocation: false` under `policy:`.

## Where learned rules go

`debug-retro` writes the sources, signals and decisions it learns about a codebase to `~/.sharper-skills/<project>/debug-layers.md`, outside the repo. `<project>` is the `origin` remote URL in lowercase as `host/owner/repo`, such as `github.com/rajnandan1/sharper-skills`, so every clone and worktree of a repo shares one file. A repo with no remote uses the path of its main checkout, the folder that holds its `.git` folder. Finding the main checkout needs git 2.31 or later. A folder outside git uses its own path. The file stays on your machine, so teammates and your other machines do not share it. `debugging-by-constraints` and `signal-first-plan` read that file when it exists. `debug-retro` leaves your repos and the skill files unchanged, so a plugin update does not lose your rules. Rules about the method itself go to an issue or pull request in `rajnandan1/sharper-skills`.

If a repo still has `.claude/debug-layers.md` from an older version of `debug-retro`, run this from the repo root to move it into place. The block's first four lines set `$store` the same way the skills do. If a store file already exists, `mv -n` leaves both files as they are, and you merge the old lines by hand. If the old file was committed, commit its removal too.

```sh
key=$(git remote get-url origin 2>/dev/null | sed -E 's#^[a-z+]+://##; s#^[^@/]*@##; s#:[0-9]+/#/#; s#:#/#; s#\.git$##; s#/$##; s#\.\.#_#g' | tr 'A-Z' 'a-z')
[ -n "$key" ] || key=$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null | sed 's#/\.git$##')
[ -n "$key" ] || key=$(pwd -P)
store="$HOME/.sharper-skills/${key#/}"
mkdir -p "$store" && mv -n .claude/debug-layers.md "$store/debug-layers.md"
```

`skills/debugging-by-constraints/LAYERS.md` lists the tools that reach each layer of facts. Its layer 1 table shows the author's stack as an example: Grafana, Prometheus, Railway, PostHog, ClickHouse, kubectl. Replace each tool with the one that reaches the same fact in your stack.

## Scribe mod for Claude Code

Scribe keeps a short panel above the Claude Code prompt: a box with a rounded border and the title Scribe. The panel lists the pull requests and tickets that matter to you in the session, and the decisions and key facts you would need after a break. Scribe calls the decisions and facts notes. Each line starts with a label: `PR`, `ticket`, `decided` or `fact`. Scribe removes a pull request when the conversation shows that it was merged or closed, and it removes a decision when a later decision replaces it. A pull request line shows the repository and number, such as `sharper-skills#13`, and links to the pull request. The panel shows at most 8 entries: at most 3 pull requests first, then at most 2 tickets, then notes to fill the rest. A note too long for one line wraps onto at most 3 lines and still counts as 1 entry. When there are more entries, a `+N more` button shows all of them, with no height limit.

Scribe sends part of your conversation to Haiku, Anthropic's smallest Claude model, so a key or token that a tool printed into the conversation can reach it. Each update sends up to 12,000 characters of the conversation, plus the words around each new ticket ID or pull request link, through your own Claude Code login, to the same provider as your session.

Scribe updates each time Claude finishes a reply in the main conversation. Replies of subagents do not count, and your prompt does not wait for the update:

1. It reads the messages since its last update.
2. It finds every pull request link and ticket ID, such as `ABC-123`, by pattern, in what you type, in what Claude writes and in Claude's tool calls. It skips look-alikes such as `UTF-8`. Claude Code also writes a line to the session's transcript file, the `.jsonl` file under `~/.claude/projects/`, for some pull requests, mostly ones the session opened, and Scribe reads those lines too. A pull request that the session opened with `gh pr create` goes on the panel at once, without step 3. Scribe takes only the last pull request link that the command printed, and it skips `gh pr create --help`.
3. It sends up to 12,000 characters of the new conversation to Haiku, with the words around each new ticket ID and each pull request link from step 2 that the session did not open with `gh pr create`. Scribe sends at most 20 IDs and links per update, and the rest wait for the next update. At most 60 can wait. When more arrive, Scribe forgets the IDs and links it saw longest ago, and Haiku never judges them. Haiku keeps the ones that matter to you, such as the ticket you work on or a pull request that waits for review, whether you or Claude mentioned it. Haiku drops the ones mentioned in passing, such as an example or a test value. Haiku cannot add a ticket or pull request that step 2 did not find. When the conversation shows that a pull request on the panel was merged or closed, Haiku removes it. Haiku also answers with the notes to add, change or remove, and Scribe keeps at most 5 notes.

Mods are an early-access part of Claude Code. Claude Code's own reference for mods says their interface "may change between releases without notice", so a Claude Code update can break Scribe. Scribe has been tested only in the terminal.

Cost:

- Scribe calls Haiku once per reply, even when nothing changed. The first update of a session reads up to the last 60 messages, and later updates read only the new ones. In one live session on 2026-12-02, the first update used 6,106 input tokens and 324 output tokens, with a version of Scribe that did not yet send the words around ticket IDs and pull request links.
- The 3-session replay fed the 86 replies of 3 past sessions to Scribe's code one at a time. The median call cost $0.0011 by Claude Code's own cost report. The replay ran each call through `claude -p`, Claude Code's non-interactive mode, which adds about 3,300 tokens of its own to each call, so the same call inside a session costs less than that median.
- The keep-or-drop replay ran step 3 as described above, with the words around ticket IDs and pull request links, on 3 past sessions on 2026-12-02. Two of them were also in the 3-session replay. It ran each session 3 times, so their 40 replies made 120 calls, and the median call cost $0.0014, measured the same way.

Replay results:

- The 18-session replay ran Scribe's step 2 on 18 past sessions of this repo's author. While those sessions ran, the author opened 37 pull requests that the 18 transcripts mention, some of them from other sessions. Step 2 found 35 of them. It missed 2, both opened from another session and only mentioned in these. A pull request that step 2 finds, but that the session did not open with `gh pr create`, reaches the panel only when Haiku keeps it in step 3.
- For the 3 sessions of the 3-session replay, Claude read each transcript and listed 22 decisions the author made. The panel holds at most 5 notes at a time, so a note can leave when a newer one comes in. Across the 3 sessions, 15 of the 22 decisions appeared on the panel at some point, and 14 were still on the panel when their session ended. The same 3 sessions were used to tune the instructions Scribe sends to Haiku, so on new sessions the result is likely lower.
- In all 9 runs of the keep-or-drop replay, Haiku kept the 4 tickets that the author worked on in those sessions, and it dropped the 2 ticket IDs that were only test values. One session also named 4 tickets from the other sessions as test values, and in 2 of that session's 3 runs Haiku wrongly kept between 1 and 4 of them. In the same 9 runs, Haiku removed all 6 pull requests that merged while those sessions ran, each one after it really merged, and it removed no open pull request. The keep-or-drop step has not run in a live session yet. These 3 sessions were also used to tune the instructions Scribe sends to Haiku, so on new sessions the result is likely lower.

Limits:

- Scribe has no access to your ticket tracker, so it cannot see whether a ticket is done. Haiku removes a ticket only when the conversation shows that it no longer matters to you, such as when you say so. The panel shows the 2 newest tickets, and the older ones fold under `+N more`.
- If Haiku does not answer, or Scribe cannot read its answer, the new tickets and pull requests do not show yet, and the next update sends the same messages to Haiku again. A pull request that the session opened with `gh pr create` shows anyway. Each update sends at most the newest 12,000 characters, so if many new messages arrive before the retry, Haiku never sees the oldest messages of the failed update.
- During a long reply, the panel still shows the state after the previous reply.
- Haiku can keep a ticket or pull request that does not matter to you, or drop one that does. It can also record a guess as a decision, or remove a note that still matters. Nothing checks its answers, and you cannot edit the panel.
- Scribe cuts each note at 140 characters.
- Scribe does not ask GitHub about a pull request. A pull request that merges without a mention in the conversation stays on the panel.

Controls:

- The panel's buttons respond to a mouse click. The `minimise` button folds the panel to its title and a count, such as `1 PR, 1 ticket, 1 note`. The `open` button brings the lines back.
- `/scribe off` hides the panel and stops the Haiku calls in every session that has Scribe. `/scribe on` turns it back on. `/scribe` alone says whether it is on or off.
- Scribe saves the off and minimise settings in a file of its own under `~/.claude`, which all your sessions share. Other open sessions follow a change after Claude's next reply there.

To install Scribe, run these two commands, one after the other, at the prompt of a Claude Code terminal session:

```
/plugin marketplace add rajnandan1/sharper-skills
/plugin install scribe@sharper-skills
```

The first command adds this repo's marketplace, the list of plugins in the repo. If you already added it to install the skills, skip it. The second command installs Scribe and asks you to pick a scope. The user scope turns Scribe on for you in every project. The project scope turns it on for everyone who works in the current project, through its `.claude/settings.json` file. The local scope turns it on only for you, only in the current project. Scribe starts at once in the session where you ran the commands. Installing Scribe does not install the skills, and the `sharper-skills` plugin does not include Scribe. To remove it, run `claude plugin uninstall scribe` from a shell.

## Sources

- Felix Rieseberg, "How to be more ambitious: A tutorial for humans with models": https://felixrieseberg.com/how-to-be-more-ambitious-a-tutorial-for-humans-with-models/
- copyconstruct, "How to effectively debug when you no longer understand the code": https://copyconstruct.medium.com/how-to-effectively-debug-when-you-no-longer-understand-the-code-bd3dcb2c5f7b
- copyconstruct, "How to grow as an engineer when you no longer write code": https://copyconstruct.medium.com/how-to-grow-as-an-engineer-when-you-no-longer-write-code-aa3cfb5c1d11
- Addy Osmani, "Critical thinking when agents do the work": https://x.com/addyosmani/status/2117512471930167377
- Ken Kocienda, *Creative Selection* (2018): https://panmacmillan.com/authors/ken-kocienda/creative-selection/9781529004731
- Kenneth Stanley and Joel Lehman, *Why Greatness Cannot Be Planned* (2015): https://www.springer.com/gp/book/9783319155234
- Claude Shannon, "Creative Thinking" (1952): https://jamesclear.com/great-speeches/creative-thinking-by-claude-shannon
- Jung et al., "Quantity yields quality when it comes to creativity" (2015): https://pmc.ncbi.nlm.nih.gov/articles/PMC4479710
- Diehl and Stroebe, "Productivity Loss in Brainstorming Groups: Toward the Solution of a Riddle" (1987): https://homepages.se.edu/cvonbergen/files/2013/01/Productivity-Loss-In-Brainstorming_Toward-the-Solution-of-a-Riddle.pdf


## License

MIT.
