# Adaptive Leakage-Annealing Gauss-Seidel Nonogram Solver

Deterministic, dependency-free Node.js 22 solver built for [`nonogram-solver-01-run-20261202`](https://make.fun/bounty/nonogram-solver-01-run-20261202).

- **Practice Score**: `1,000,000 / 1,000,000` (`10/10` instances, ~2.0 s local grading wall time)
- **Submission Footprint (`submission` branch)**: `1,858 bytes` counted size (`main.ts` 1,851 B + 7 B path; `LICENSE` matches starter)

## Architecture

1. **Gauss-Seidel 2N Divide-and-Concur (DnC) with Recomputed Mean**:
   Updates row and column continuous state arrays sequentially within each iteration (`project(rv) -> update(rv^1) -> project(rv^1) -> update(rv)`), recomputing the concur midpoint `(X[0][i] + X[1][i]) / 2` on-the-fly after the perpendicular update.
2. **Exact $O(k \cdot (S+1))$ Slack-Space Viterbi Line Projection**:
   Solves the exact maximum-weight block placement for each row/column using prefix sums (`P`), one-dimensional slack DP (`D`), and bounded backtracking (`T`), supporting boards up to $79 \times 79$.
3. **Self-Restoring Adaptive Band & Leakage Annealing**:
   Applies an adaptive soft clamp `bd = 2.2 + 24 / (cd + 4)` (restoring excess magnitude by `0.80`) combined with monotone leakage decay `lk = 0.992 -> 0.997` across `4,500` iterations per start.
4. **Chaotic Logistic $\beta$ & Alternating Sweep Order**:
   Drives each step via a deterministic logistic map (`c = 3.99 * c * (1 - c)`) modulating start-specific base rates (`'QJBUF>N:'` = `[0.81..0.58]`) and alternating sweep polarity (`rv = s & 1`).
5. **Dual-Regime Stagnation Escalation & Two-Pass Scheduler**:
   Tracks best disagreement `md`; after `40` iterations without improvement, applies targeted noise kicks either strictly on disagreeing cells or across full offending rows/columns (`diffKick` / `badLineKick`). Pass 1 runs up to `4` starts per puzzle; Pass 2 allocates up to `6` extra deterministic restarts (`max(2, min(6, floor(6 / q.length)))`) across any unresolved puzzles.
6. **Strict Determinism**:
   Uses seeded `xorshift32` PRNG and deterministic iteration bounds only—zero clock reads, zero `Math.random()`.

## Local Verification

```bash
node bench.ts ../nonogram-solver-01-run-20261202-kit/practice/input
```
