# Experiment brief

For the main agent, when the deliverable runs (code, a query, a config, an algorithm) and this environment can run it. You run every part yourself; it adds no subagents. Work in a scratch directory, away from production systems and the user's live data.

## Part 1: Measure the candidates (Step 3, before the Prosecutor)

1. **Write the measurements first.** For each Kill-test and acceptable loss that a number can settle, write what you will measure and the value that passes, tagged `chosen` when neither the user nor Bedrock sets it. Finish this before the first run.
2. **Match the setup to the real habitat.** List every difference between your setup and the place where the answer will live: hardware, versions, configuration, data size, load shape, warm or cold start. Remove each difference that could move a measurement. Keep the rest as a list of **open differences**.
3. **Build the smallest prototype of each candidate.** Run the candidate's own code as written. Where it gives only a mechanism, build the least code that exercises that mechanism and mark the prototype as yours. All candidates share one harness and one set of inputs.
4. **Prove the setup on the Baseline.** The Baseline is the control. Compare its numbers with Bedrock's minimum floor or a known real reading. When they disagree, suspect the harness and the configuration before the candidate.
5. **Run all candidates in that one setup**, at least 3 times each, and record the spread. When a candidate crashes before it gives a number, rule out the harness, then record `failed` for that measurement. Any change to the setup voids every earlier number: rerun all candidates, Baseline included.
6. **Hand over a results table**: one row per neutral label, one column per measurement, headed with its pass value and that value's source, with the spread or `failed` in each cell, then the setup and the open differences. Numbers and setup only: when you find out why a candidate is slow or fails, keep the cause for your Step 4 check.

Whenever candidates are reshuffled or dropped, relabel the rows of the table to match. On a recovery pass, first write a measurement for each replaced Kill-test, then measure the Baseline and the Counter-Solver in the same setup.

Done when every measurement written in item 1 has a number or `failed` for every candidate, all from one setup, and every open difference is listed.

## Part 2: Vary the survivor (Step 4, after the forge)

1. **List the open choices** in the forged answer: values or parts that neither Bedrock nor the trial decided (batch size, index, encoding, library version). Keep the 1 or 2 that could move a Part 1 measurement. If there are none, stop here.
2. **Build the family**: at most 3 options per choice, in every combination. Each variant changes a choice and keeps the core mechanism.
3. **Run the family in the Part 1 setup**, with the forged answer as the control.
4. **Ship the variant that measures best** and still passes every Kill-test. When the gain is smaller than the spread, ship the simplest variant. One round is enough.

Done when each open choice you kept is settled by a number, or by simplicity on a tie.

## Report

Add the numbers to the Trial log in Step 5, with the open differences and any variant that beat the forged answer.
