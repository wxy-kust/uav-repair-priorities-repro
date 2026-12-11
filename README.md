# Supplementary Material S1

## Repair priorities under backup data age limits in simulated drone service networks

This archive contains the two experiments used in the manuscript. The data-age experiment pairs identical physical networks, capacities and requests across limits. The online comparisons and the smaller exact checks use separate workloads. All networks and incidents are synthetic. All code and inputs required to regenerate the numerical results are included. The scripts do not access a network or a third-party data service.

## Reproduction

Use Node.js 18 or later for simulation. The archived statistical analysis uses Python 3.12 with NumPy 2.3.5, pandas 2.2.3 and Matplotlib 3.10.8. Keep the original extracted files intact. Use new directory names for recalculated simulation outputs. From the directory containing this README run

```bash
python verify_release.py
node source/paper3_recovery_v2.cjs recalculated_policy
node run_study.cjs recalculated_validity
node verify_inputs.cjs recalculated_validity/source_audit.json
python analyze.py recalculated_validity recalculated_validity/analysis
python verify_release.py --compare results/main recalculated_validity
python figures_for_paper.py recalculated_policy recalculated_validity/analysis regenerated_figures
```

For a fresh Python environment, `python -m pip install -r requirements.txt` installs the analysis and plotting dependencies. The simulation uses the Node.js standard library. The initial integrity check uses only the Python standard library. The validity runner accepts an optional `PAPER3_WORKERS` environment variable to limit concurrent worker processes. Use `python verify_policy.py recalculated_policy` after regenerating the policy results. This compares tabulated outputs and JSON results to the packaged run, with compressed tables compared as uncompressed data. Different numeric libraries can give negligible differences in the last decimals of bootstrap intervals.

## Contents

| Location | Contents and use |
|---|---|
| `supplementary_notes.md` | Extended numerical comparisons, stream numbers, data provenance, input construction, and the relation between the two experiments. |
| `source/paper3_recovery_v2.cjs` | Standalone simulator, policy benchmark, static two-job exchange experiment, cost sensitivity, exact benchmark and generators. |
| `source/engine.cjs` | Hash-checked interface to the identical simulation core for the validity contrast, replay and forced-first optimality tests. |
| `protocol.json`, `run_study.cjs` | Frozen validity contrast specification and execution entry point. The specification was recorded before these event streams were used. |
| `inputs/` | Network edge lists and provider triples, the continuous-data grid, operational boundary and worked scenario inputs. The labels in the two original scenario inventories are retained in Chinese. |
| `results/policy/` | Estimate and comparison tables, 33,264 policy runs, 10,368 cost and sampling runs, 48 exact small cases, static exchange results, and machine-readable parameter sets. |
| `results/main/sweep.csv.gz` | 15,552 rows, one per network, event stream, crew count and age limit. Six new streams per network, two crew counts and nine tested limits. |
| `results/main/pairs.csv.gz` | 1,728 matched incidents across the two crew conditions. Repair batch indicators and losses at all four replay stages. |
| `results/main/requests.csv.gz` | 20,736 matched request rows. Arrival, promise, hard deadline, providers, profile attributes, decisions, start and finish times. Each of the two crew conditions reuses the same underlying 10,368 requests. |
| `results/main/plans.jsonl.gz` | Per-incident repair plans, dispatch modes and executed repair/service events under the four replay stages. |
| `results/main/exact.csv.gz` | 768 paired small incidents, exact objective values under both enumeration methods, online losses and forced-first losses for one crew. |
| `results/main/analysis/` | Clustered interval estimates, request transition matrices, selected event traces, exact-solve summaries, original-input checks and a numerical replay audit. |
| `figures/` | Vector PDF files for the three manuscript figures. The plotting script also exports PNG versions. |
| `SHA256SUMS.txt` | SHA-256 of all supplied files except the manifest itself. |

## Table conventions

`network` identifies a realized graph. `tape` is the event-stream number. Node, repair and request identifiers start at zero. Source ticks apply to stream timing. Minutes apply to dispatch, resource occupancy, repair and verification. In validity outputs `S` denotes the short-limit adaptive run, `F` the long-limit replay of the short repair plan and dispatch rule, `C` the long-limit replay of the short repair plan with a newly selected dispatch rule, and `L` the long-limit joint adaptive run. `on` and `served` are counts, `J` is the number of requests, `alt` counts assignments to backups, and `rmax` is the time of the last repair verification. In `plans.jsonl.gz` a service event records `[start, "serve", request_id, provider, finish, standby_flag]`. Paired gains equal the reference loss less the comparison loss.

The endpoints in the policy benchmark (`off`, `mix`, `on`) specify disabled, profile-qualified and universally eligible backups. They have different semantics from the imposed age limits in `sweep.csv.gz`. All arrivals, work times and loss weights are designed scenarios. The separate experiments share the test graphs and use distinct event-stream families, so their rows should not be pooled as independent observations.
