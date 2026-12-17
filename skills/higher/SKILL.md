---
name: higher
description: Runs only when the user asks for /higher by name. Strip a task's proposed build and rewrite it for the highest concrete outcome the agent can deliver and prove. /higher <task>, or /higher alone for your last request.
argument-hint: "[task]"
disable-model-invocation: true
---

# /higher

Raise the user's task to the highest concrete outcome this agent can actually build and prove when the user replies `go`. The task is the text the user typed after the skill's name. Claude Code adds that text at the end of this skill as an `ARGUMENTS:` line. If the user typed nothing after the name, the task is the user's most recent request in this conversation.

A task is usually a narrow build the user already pictured: a dashboard column, a UI toggle, a specific file edit, a named app, or a fixed list of methods. Wrapping that build in a broad goal, adding a check beside it, or turning it into a step-by-step plan is not higher. Higher strips the user's build away and asks for the concrete result above it—high enough that doing the user's original task cleanly still falls short, and broad enough that a different mechanism can win without shipping what the user named. The output of this skill is a prompt, not the task's result.

Stop in one line and point to `/deeper` only if the exact artifact itself is the non-negotiable end, such as pure creative work or fixed legal wording.

## 1. Strip, climb, and test

Keep each section tight—one to three short lines—under these three headings in this order:

- **Strip**: Split the task into two short lists. **Keep** only the terrain: existing systems, data, real failure examples, users, numbers, and hard external limits (such as privacy or downstream consumers you cannot change). **Drop** the user's proposed build or change: the artifact, feature, UI element, app form, method list, prescribed edit, or rollout steps. Existing codebases and modules stay in **Keep**; only the proposed change to them moves to **Drop**.
- **Climb to the limit**: State the highest concrete, verifiable outcome this agent can actually build and prove on `go` using the systems and data in reach. Then name in one short line the next step up that breaks because this agent cannot build or prove it (needs org authority, missing access, human decisions, or unmeasurable wishes). Stop just below that line.
- **Two tests**: Prove the outcome is truly higher, not a wrapped or hardened copy of the task.
  - **Original fails**: One sentence showing why executing the user's exact request cleanly—even with tests, a replay, or a guard for that same bug—still fails this outcome.
  - **Wins without it**: One short direction (one phrase, not a design to copy) showing how a different approach achieves this outcome without shipping the artifact, UI change, or prescribed edit in **Drop**.

If either test is weak, or if the outcome still depends on anything in **Drop**, revise **Climb to the limit** before moving to step 2.

## 2. Rewrite the prompt

Write the prompt the user should have sent, in one fenced code block:

- Aim for under 150 words in one or two short paragraphs of plain prose (go longer only if irreducible facts or constraints from **Keep** require it). No numbered plans, no step-by-step specs, and no file-by-file edit lists.
- Carry over the concrete facts, failure examples, and hard limits from **Keep**. Do not require, suggest, or name anything from **Drop** as the deliverable—and do not lock the agent into your **Wins without it** direction either.
- State the target outcome and a runnable proof check this agent can actually execute on `go` (such as real history, live data, local logs, or concrete test cases) to show the outcome holds.
- End with one short, self-contained sentence freeing the agent to pick the cleanest mechanism in the system that passes the check—with no dangling reference to earlier chat, so the block works pasted into a fresh session or run here on `go`.

Check the code block before finishing: if it still asks to ship anything in **Drop**, copies the **Wins without it** direction as a requirement, or reads like a multi-step plan, rewrite it until it passes.

## 3. Hand it back

Output is the three headings, the code block, and this closing line: "Reply `go` to run it, or edit it first. Other lenses: `/deeper` if it must be right, `/wider` if it must be great on several fronts." Running the rewrite is the user's call.
