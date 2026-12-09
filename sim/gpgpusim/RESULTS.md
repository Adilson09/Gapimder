# gpgpu-sim results

All 63 runs (9 designs and 12 reference GPUs, three kernels each) finished with every result checked against the CPU (`check=ok`). Kernels: stream triad (4 M elements), tiled 16 × 16 SGEMM (512 × 512), shared-memory reduction (4 M); the 50 MHz ATC-1 test chips ran 8 K / 64 × 64 / 8 K. Rates are simulated cycles converted at the core clock.

| Configuration | Peak GB/s | Triad GB/s | Triad % of peak | SGEMM GFLOP/s | Reduce GB/s |
|---|---:|---:|---:|---:|---:|
| ATC-1 CGPU, revision A (4 clusters x 8 lanes) | 0.1 | 0.24 | – | 0.6 | 0.10 |
| ATC-1C CGPU-2, revision B (2 clusters x 8 lanes) | 0.1 | 0.19 | – | 0.4 | 0.08 |
| CGPU section 7 reference (128 x 128 lanes, 2.5 GHz) | 1,152.0 | 1,109.45 | 96 % | 3,625.3 | 934.29 |
| Game: Index G1 (opening product) (N7, GDDR6) | 576.0 | 527.44 | 92 % | 1,818.1 | 487.80 |
| Game: Gaming, mid-range (N5, GDDR7) | 960.0 | 851.20 | 89 % | 3,299.9 | 804.57 |
| Game: Gaming, flagship (N3, GDDR7) | 1,440.0 | 1,351.24 | 94 % | 3,941.1 | 1,123.14 |
| Game: Workstation (N5, GDDR7) | 1,440.0 | 1,335.24 | 93 % | 3,352.5 | 1,070.84 |
| Game: Data-centre accelerator (N3, HBM3E) | 9,600.0 | 10,132.65 | 106 % | 7,822.2 | 2,968.70 |
| Game: Edge module (N7, GDDR6) | 288.0 | 240.69 | 84 % | 444.0 | 166.75 |
| SM2_GTX480 | – | 88.96 | – | 201.6 | 84.94 |
| SM3_KEPLER_TITAN | – | 235.83 | – | 248.6 | 156.31 |
| SM6_TITANX | – | 366.53 | – | 914.4 | 401.13 |
| SM75_RTX2060 | – | 308.65 | – | 702.4 | 282.53 |
| SM75_RTX2060_S | – | 429.87 | – | 1,231.9 | 387.14 |
| SM7_GV100 | – | 722.27 | – | 2,135.5 | 699.27 |
| SM7_QV100 | – | 710.63 | – | 1,670.6 | 658.39 |
| SM7_TITANV | – | 362.74 | – | 1,771.5 | 403.05 |
| SM80_A100 | – | 1,951.91 | – | 1,976.8 | 1,301.35 |
| SM86_RTX3070 | – | 397.71 | – | 977.5 | 335.50 |
| SM90_H100 | – | 3,815.92 | – | 5,573.7 | 1,586.38 |
| SM90_H200 | – | 4,317.13 | – | 5,565.8 | 1,590.87 |

Notes:

- The naive tiled SGEMM is far from vendor-library speed on every GPU: compare configurations with each other, not with peak.
- The data-centre design's triad touches about 50 MB, less than its 80 MB L2, so the figure above its HBM peak most likely reflects cache rather than HBM bandwidth.
- The two 50 MHz ATC-1 test chips report more triad bandwidth than their modelled 0.1 GB/s SDR memory; the cause (caching in the small run or the memory model) is not yet resolved.
- The data-centre design first crashed in the interconnect: the Hopper crossbar template has 212 nodes; `designs.py` now sizes `k` to clusters + memory sub-partitions (544).
- ADAPT is a dataflow machine, not SIMT, and cannot be modelled in gpgpu-sim.
