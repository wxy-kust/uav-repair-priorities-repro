# Supplementary design and numerical results

## Input provenance and repair evaluation

The topology and provider generator was previously used for *Task-Loss Assessment and Budgeted Protection in Cascading Service-Dependency Networks: A Synthetic UAV Mission Study*. The source grids were used in *UAV mission vulnerability and protection planning under temporal service dependencies*. These are companion manuscripts. No publication status is assumed for either. The current paper uses their inputs and independently generates post-disruption repair and dispatch outcomes. The originating materials are identified in `inputs/source_fingerprints.json`. The inputs needed to run the experiments are included here, so neither companion manuscript nor an external database is needed for reproduction.

The previous network inventory contains graph-specific edge counts and single- and double-failure controls for 160 instances. The other 80 graphs were recovered from the original generator and its seeds. An independent reconstruction compared all 240 realized edge sets and all 5,760 stage-provider triples to `inputs/networks_archive.json`. The test set contains 144 of these graphs, with network replicate numbers 08 through 19 in each family and size. The policy benchmark uses streams 0–2, the independent cost/sampling comparison 200–202, and the validity study 300–305. The exact age comparison uses eight separate streams numbered 390–397 on replicates 08, 11, 14 and 17. Development uses replicates 00–07. The 48 smaller exact checks in the policy benchmark are separate from the 768 paired small instances in the validity study.

Requests within a minute are dispatched in order of promised completion, then decreasing delay weight, then request ID. At a repair decision epoch the policy tries ordered first-two starts and schedules the remaining jobs by nominal duration. It compares immediate backup admission and a rule that waits for a soon-ready primary. The forecast makes successive feasible reservations in due-date order. The dispatch rule executes against the actual queue one minute at a time. All requests reserve exactly one provider, and a backup also reserves the shared handover slot for setup and processing. The oracle knows realized demand and work times, can select any feasible assignment, and evaluates all repair orders. Its difference from online loss therefore includes future knowledge and restrictions of the online search and dispatch policy. The original workbook example has a 30-minute demonstration horizon; the expanded stochastic incidents are followed to completion or cancellation against their individual deadlines.

In the single-age contrast, a source profile is attached to each stage interface, shared by its two backup candidates. Conditional on a fresh last primary record at failure, the stream's initial and steady-state coverage conditions are checked separately. When both hold, data-age admissibility is constant for the incident. There is no extra penalty for accepting information within its admissible age. Eligibility alone does not ensure that either provider or the shared slot is free. The 48 historical profile rows include duplicated combinations after a uniform lifetime is imposed and the fault time is aligned. Thus the eight qualifying rows at 380 ticks are a proportion of the test grid, not an operational frequency estimate.

## Table S1. Online performance by scenario

Period and source latency use source ticks. Each row below represents 432 paired incidents with the same two methods compared within each incident. Percentage outcomes use all stage requests. The original six-cell policy benchmark also includes the other five methods in the electronic tables.

| Scenario | Joint 12-path loss | On time (%) | Completed (%) | Single forecast minus joint 12 paths [95% interval] |
|---|---:|---:|---:|---:|
| One crew, backups disabled | 77.30 | 58.91 | 76.74 | 1.28 [0.28, 2.28] |
| One crew, profile-qualified | 72.73 | 61.27 | 78.74 | 2.08 [1.19, 2.97] |
| One crew, all eligible | 56.09 | 67.80 | 86.63 | 1.53 [0.64, 2.41] |
| Two crews, backups disabled | 45.22 | 70.04 | 90.62 | 2.04 [1.34, 2.77] |
| Two crews, profile-qualified | 43.24 | 71.60 | 91.38 | 1.78 [1.04, 2.52] |
| Two crews, all eligible | 35.67 | 76.89 | 94.68 | 1.23 [0.51, 1.92] |
| Four-minute backup setup | 73.80 | 60.47 | 78.34 | 1.59 [0.62, 2.51] |
| Early arrivals | 87.42 | 54.05 | 72.88 | 2.09 [1.18, 3.03] |
| Three-minute repair overrun | 111.64 | 50.12 | 64.47 | 1.56 [0.47, 2.70] |
| Combined stress, 18 requests | 183.41 | 41.49 | 57.75 | 1.22 [-0.13, 2.59] |
| Five repairs | 82.19 | 58.12 | 76.23 | 3.30 [2.35, 4.31] |

## Table S2. Cost weights and matched sampling budgets

Each row represents 864 paired incidents over two conditions (one crew with profile-qualified backup, two crews with all interfaces eligible). Each policy is reoptimized under each cost pair. Pointwise intervals use intact networks as resampling clusters. With stratified sampling, each dimension uses the midpoints of 12 equiprobable strata permuted independently. This is a matched path-count comparison, not a measured wall-clock runtime comparison.

| Cancellation cost | Backup cost | Comparator | 12 independent paths, mean loss | Comparator minus independent paths [95% interval] |
|---:|---:|---|---:|---:|
| 20 | 1 | Single forecast | 55.49 | 2.48 [1.86, 3.14] |
| 20 | 1 | 12 stratified paths | 55.49 | 0.11 [-0.19, 0.41] |
| 10 | 1 | Single forecast | 39.23 | 1.50 [1.13, 1.86] |
| 10 | 1 | 12 stratified paths | 39.23 | 0.05 [-0.13, 0.24] |
| 40 | 1 | Single forecast | 87.86 | 4.87 [3.57, 6.25] |
| 40 | 1 | 12 stratified paths | 87.86 | 0.52 [-0.19, 1.24] |
| 20 | 3 | Single forecast | 57.30 | 2.96 [2.34, 3.60] |
| 20 | 3 | 12 stratified paths | 57.30 | 0.16 [-0.13, 0.47] |

## Table S3. Request-level changes and access to the request's own backup

Each crew stratum contains the same underlying 10,368 requests. A change in a focal request without any change to its backup flag can be mediated by another request, a different repair plan, or altered contention. Counts in different outcome rows can include the same request.

| Crews | Transition | Requests | Own interface newly eligible | Own interface eligibility unchanged |
|---:|---|---:|---:|---:|
| 1 | Became on time | 173 | 139 | 34 |
| 1 | Lost on-time status | 64 | 5 | 59 |
| 1 | Became completed | 136 | 104 | 32 |
| 1 | Became cancelled | 39 | 4 | 35 |
| 2 | Became on time | 124 | 102 | 22 |
| 2 | Lost on-time status | 26 | 3 | 23 |
| 2 | Became completed | 60 | 40 | 20 |
| 2 | Became cancelled | 15 | 4 | 11 |

## Interpreting the strict-reversal example

The one-crew instance shown in Table 5 uses network `SERIAL_N32_R14` and event stream 392. With first repairs R0, R1 and R2, the forced-first optimal losses are respectively 20, 51, 30 at 180 ticks and 13, 32, 11 at 380 ticks. Every value includes all repair work. Optimal first sets are obtained by retaining all first jobs that attain the unrestricted optimum. Equality of optimal values is insufficient to identify such a set. All candidate first jobs were checked by both exact request schedulers. In the larger online incidents, `changed_first` compares the set of repairs started at minute zero; `changed_sequence` compares the complete timed sequence of start batches.

The static two-job comparison in the article uses the preincident graph set and both assignments of repair durations 5 and 8. The outcome is cumulative unavailable stage count using 24 equally weighted interfaces, with no arrivals or slot competition. If the cost differences between AB and BA at two backup endpoints are D₀ and D₁, the expected difference at hypothetical endpoint probability π is (1−π)D₀ + πD₁. A strict sign reversal gives π* = D₀/(D₀−D₁). The quantiles in the article condition on strict reversals. The values in `switch_thresholds.csv` are hypothetical crossover probabilities.
