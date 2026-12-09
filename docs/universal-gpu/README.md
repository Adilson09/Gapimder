# Universal GPU Engineering — baseline specification
Scope: NVIDIA and AMD architecture families; independent reconstruction, not original proprietary manufacturing documentation.

## Architecture index
NVIDIA: NV1, RIVA, Celsius, Kelvin, Rankine, Curie, Tesla, Fermi, Kepler, Maxwell, Pascal, Volta, Turing, Ampere, Ada Lovelace, Hopper, Blackwell.
ATI/AMD: Rage, R100–R500, TeraScale 1–3, GCN 1–5, RDNA 1–4 (including 3.5), CDNA 1–4.
This is not an exhaustive SKU or 2026 release inventory.

## Universal architecture
Host → command processor → compute clusters → on-chip interconnect → L2 → memory controllers → GDDR/HBM. Each cluster contains scheduling, registers, vector ALUs, matrix units, load/store and local memory. Additional graphics, display, media and ray tracing blocks are architecture dependent.

## Logic hierarchy
CMOS → NAND/NOR → multiplexers and arithmetic → registers/SRAM → ALUs → pipelined cores → clusters → GPU.
NAND(A,B)=NOT(A AND B); NOT(A)=NAND(A,A). AND and OR can be constructed entirely from NAND. Logical completeness does not establish physical performance.

## Manufacturing sequence
Wafer preparation; FEOL transistor formation; MOL contacts; BEOL interconnect; wafer probing; dicing; packaging; board assembly; qualification and binning.
Foundry-specific recipes, masks, netlists and PDKs are not supplied. No fabrication readiness is claimed.

## Public reference links (not bundled or independently verified in this turn)
- NVIDIA PTX: https://docs.nvidia.com/cuda/parallel-thread-execution/
- AMD ISA: https://gpuopen.com/amd-isa-documentation/
- MIAOW: https://github.com/VerticalResearchGroup/miaow
- Vortex: https://github.com/vortexgpgpu/vortex
- SKY130: https://skywater-pdk.readthedocs.io/
- OpenROAD: https://openroad.readthedocs.io/

## Models
Peak FP32 TFLOPS = 2 × clusters × lanes × GHz / 1000 (one FMA per lane per cycle).
Memory bandwidth GB/s = bus bits × Gbps per pin / 8.
Dynamic power ≈ activity × capacitance × voltage² × frequency.
Gross dies ≈ π(D/2)²/A − πD/√(2A); functional dies = gross dies × yield; silicon cost = wafer cost / functional dies.
All cost inputs are hypothetical; excludes R&D, masks, licensing, logistics and warranty.
