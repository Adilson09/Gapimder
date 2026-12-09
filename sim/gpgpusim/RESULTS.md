# gpgpu-sim results

Runs that finished with every result checked against the CPU (`check=ok`). Kernels: stream triad (4 M elements), tiled 16 × 16 SGEMM (512 × 512), shared-memory reduction (4 M); the 50 MHz ATC-1 test chips ran 8 K / 64 × 64 / 8 K. Bandwidth and FLOP rates are simulated cycles converted at the core clock.

| Configuration | Triad GB/s | SGEMM GFLOP/s | Reduce GB/s | Triad cycles |
|---|---:|---:|---:|---:|
| atc1_cgpu_revA | 0.24 | 0.62 | 0.10 | 20,835 |
| atc1c_cgpu2_revB | 0.19 | 0.44 | 0.08 | 25,429 |
| cgpu_sec7 | 1,109.45 | 3,625.27 | 934.29 | 113,416 |
| game_edge_module | 240.69 | 443.96 | 166.75 | 313,671 |
| game_gaming_flagship | 1,351.24 | 3,941.12 | 1,123.14 | 100,571 |
| game_gaming_mid_range | 851.20 | 3,299.86 | 804.57 | 147,825 |
| game_index_g1_opening_product | 527.44 | 1,818.08 | 487.80 | 200,395 |
| game_workstation | 1,335.24 | 3,352.49 | 1,070.84 | 86,698 |
| ref_SM2_GTX480 | 88.96 | 201.63 | 84.94 | 396,067 |
| ref_SM3_KEPLER_TITAN | 235.83 | 248.55 | 156.31 | 178,636 |
| ref_SM6_TITANX | 366.53 | 914.38 | 401.13 | 194,579 |
| ref_SM75_RTX2060 | 308.65 | 702.35 | 282.53 | 222,591 |
| ref_SM75_RTX2060_S | 429.87 | 1,231.91 | 387.14 | 223,049 |
| ref_SM7_GV100 | 722.27 | – | 699.27 | 100,835 |
| ref_SM7_QV100 | 710.63 | – | 658.39 | 80,176 |

Not yet complete: the game data-centre accelerator (its first runs crashed because the Hopper crossbar template is sized for 212 nodes; `designs.py` now sizes `k` to clusters + memory sub-partitions = 544), the TITAN V, A100, RTX 3070, H100 and H200 references, and SGEMM on GV100 and QV100.

The ATC-1 test chips report more triad bandwidth than their modelled 0.1 GB/s SDR memory; the cause is not yet resolved. ADAPT is not SIMT and cannot be modelled in gpgpu-sim.
