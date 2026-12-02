# Hybrid 4-Stage Deterministic Nonogram Solver

Deterministic Node.js 22 solver built for `nonogram-solver-01-run-20261202`.

## Architecture

1. **Stage 1 — Queue-Driven Exact Banded-NFA Line Propagation (AC-3)**:
   Maintains dirty row/column queues and runs exact forward-backward Banded NFA line propagation ($O(L \cdot (S + 2))$) to commit forced cells (`z0 === 0` / `z1 === 0`) and detect contradictions immediately.
2. **Stage 2 — Banded Reverse-AD Cavity Belief Propagation**:
   Runs 20 damped sweeps (`damp = 0.35`) passing extrinsic row-to-column and column-to-row marginals while permanently committing exact AC-3 forced cells (`baseGrid`) and verifying the MAP candidate at every sweep.
3. **Stage 3 — Multi-Start Hard-Clamped 2N Viterbi Divide-and-Concur (RRR) + Exact LNS Repair**:
   Warm-started from Cavity-BP posterior beliefs (`2 * prior - 1`), alternating row and column projections via an $O(k \cdot (S+1))$ hard-clamped 1D-Slack Viterbi DP that strictly enforces `baseGrid`. When row/column projections converge within $\le 24$ disagreeing cells, a 2-mode reversible-trail AC-3 + DFS Large Neighborhood Search (`lnsRepair`) resolves local cycles.
4. **Stage 4 — Bounded Failed-Literal Probing (FP1) + Luby-Restart MRV Trail-DFS**:
   For smaller or adversarial puzzles (`unknowns <= 900`), runs 1-level failed-literal probing and Luby-restarting conflict-guided MRV backtracking using an in-place reversible trail.
5. **Two-Pass Deterministic Batch Scheduler**:
   Pass 1 solves all instances quickly with fixed deterministic work budgets and writes valid `solution.txt` outputs; Pass 2 redistributes a fixed `12,000`-iteration DnC pool across any remaining unsolved instances. Zero clock reads and zero `Math.random()` calls ensure identical byte-for-byte execution.

## Local Verification

```bash
node bench.ts ../nonogram-solver-01-run-20261202-kit/practice/input
```
