---
title: "Simulations of the Firm: Engineering the Computational Enterprise"
subtitle: "Aurivane integration, GPU computing and the Threshold Virtual GPU"
date: "8 December 2026 — Revision 3.0"
lang: en-CA
---

# Preface

This technical manuscript explores a unified industrial simulation in which engineering, manufacturing, finance and economic decisions share a common state. It extends the Aurivane integration review into a research programme for reusable GPU-accelerated middleware. The objective is to connect practical executive education with computational engineering, while distinguishing tested behaviour from proposed capabilities. The intended audience includes software engineers, technical artists, accountants and researchers.

The existing archive is the primary evidence for the audit; the public Saguenay page and technical documentation provide context. The GPU architecture is a design proposal, not a measured implementation. No live application has been modified.

Revision 3 adds a proposed universal computational machine, with an iPhone as both an execution device and a portable engineering workstation. It establishes a research path from NAND logic to portable kernels, industrial simulation and game development. The new architecture is a specification, not a deployed product.

**Severity legend:** 🟢 Existing capability · 🔴 Critical · 🟠 High · 🟡 Medium · 🔵 Proposed

# Table of contents

- Preface
- Part I — The computational enterprise
  - Executive conclusion
  - Chapter 1. Package inventory
  - Chapter 2. Findings and remediation
  - Chapter 3. Engineering data contract
  - Chapter 4. Resource–Event–Agent accounting
  - Chapter 5. Computational architecture
  - Chapter 6. Executive training portfolio
  - Chapter 7. Delivery roadmap
  - Chapter 8. Release acceptance gates
  - Chapter 9. Deployment structure
  - Chapter 10. Evidence and limitations
- Part II — GPU computing and simulation middleware
  - Chapter 11. HIP and ROCm foundations
  - Chapter 12. Generative motion and modular physics
  - Chapter 13. Numerical foundations and kernel example
  - Chapter 14. Frame budgets and experimental design
  - Chapter 15. Reusable SDK and deployment
  - Chapter 16. Research milestones and commercial direction
- Part III — The Threshold Virtual GPU
  - Chapter 17. From NAND to programmable parallel computation
  - Chapter 18. Virtual instruction set and execution semantics
  - Chapter 19. Runtime, compiler and memory architecture
  - Chapter 20. iPhone as a portable engineering workstation
  - Chapter 21. AMD, NVIDIA and remote execution
  - Chapter 22. Computational laboratory and roofline model
  - Chapter 23. Application integration
  - Chapter 24. Prototype milestones and verification
  - Chapter 25. From virtual machine to hardware research
- Appendices
  - Appendix A. Computational verification
  - Appendix B. Glossary
- Works cited
- Subject index

# Part I — The computational enterprise

![Unified enterprise architecture](architecture.png)

## Executive conclusion
Combine the [Saguenay configurator](https://mathematical-index.ample.run/aurivane/saguenay.html) and Simulations of the Firm into one economically responsive virtual enterprise. Engineering choices should determine BOM, procurement, manufacturing, product cost, cash flow and market outcomes. Preserve existing URLs and the aircraft case as a separate scenario. One enterprise, one authoritative state, multiple specialized interfaces.

**Scope:** uploaded `Simulations of the Firm.zip`, nine files, 162,268 uncompressed bytes; public Saguenay page [2] as described in the preceding review. The live configurator source and assets are absent from the archive. This is a review and proposed integration design, not a deployed merger. No full browser interoperability certification is possible yet.

## Chapter 1. Package inventory
| File | Responsibility | Priority |
|---|---|---|
| index.html | Portal | 🟠 High |
| enterprise.html | Factory, engineering, distribution | 🔴 Critical |
| play.html | Management simulation | 🔴 Critical |
| theory.html | Accounting and economics | 🟠 High |
| notes.html | GPU architecture | 🟡 Medium |
| assets/models.js | Pure computational models | 🔴 Critical |
| assets/sim-worker.js | Counterfactual worker | 🟠 High |
| assets/site.js | Utilities and storage | 🟠 High |
| assets/site.css | Presentation | 🟡 Medium |

🟢 Preserve deterministic seeded random streams, double-entry validation, background workers, and separation of simulation time from frame rate.

## Chapter 2. Findings and remediation
| ID | Severity | Finding | Remediation / acceptance |
|---|---|---|---|
| F01 | 🔴 | Aircraft stations and costs hardcoded | Scenario-specific routing and cost data; preserve aircraft baseline |
| F02 | 🔴 | No live vehicle catalogue or shared state | Versioned catalogue and adapter; round-trip configuration across pages |
| F03 | 🟠 | Production cost paid and expensed at delivery | Record receipts, WIP, finished goods, AP and settlement separately |
| F04 | 🟠 | `wip` equals outstanding orders | Separate backlog, physical inventory and stage queues |
| F05 | 🔴 | Model uses millions while component contract uses CAD | Explicit currency and integer minor units; checked conversions |
| F06 | 🟠 | No cash constraint | Credit limits, financing and insolvency rules |
| F07 | 🔴 | Demonstration component contract not wired to production | Validate BOM, routing and costing on configuration commit |
| F08 | 🟠 | Cash-flow tags optional and unchecked | Validate categories; reconcile opening and closing cash |
| F09 | 🟡 | Storage writes silently fail | Surface errors; export and recovery path; IndexedDB |
| F10 | 🟠 | No test suite included | Ship reproducible unit, integration and browser tests |
| F11 | 🟠 | Multiplicative Poisson algorithm unsuitable for large rates | Validated large-rate sampler; distribution tests |
| F12 | 🟠 | Counterfactual horizons differ for incomplete player runs | Same horizon and common random numbers for all policies |
| F13 | 🟠 | Worker responses lack request IDs | Correlate results and discard stale replies |
| F14 | 🟠 | Fingerprint excludes full state | Canonical versioned serialization; stronger replay digest |
| F15 | 🟠 | Ledger accepts simultaneous debit/credit on a line; inadequate finite-value validation | Reject invalid amounts, accounts and classifications |
| F16 | 🟡 | Acceleration timeout can be mistaken for successful 0–100 result | Explicit reached-target flag and timeout status |
| F17 | 🟠 | Component compatibility identifiers need reconciliation | Validate exact catalogue IDs against live source; do not infer from engine names |

## Chapter 3. Engineering data contract
The existing `aurivane.component/1` demonstration includes a seven-speed DCT (`SAG-DRV-7DCT`), CAD 11,800 unit cost and CAD 2.4 million tooling. Extend this contract to engines, transmission, suspension, brakes, body, interior, electronics and fasteners. Each component needs version, quantity, mass, physical constraints, supplier, lead time, tooling, unit cost, currency, assembly routing, quality and lifecycle data. Validate units and compatibility before committing a configuration.

Illustrative procurement: at 1,000 units annually, CAD 11.8 million annual spend, CAD 2,400 tooling allocation per unit (assuming allocation over one year's volume), and approximately 230 units of lead-time demand at 84 days. Pipeline inventory value approximately CAD 2.72 million. Uniform demand assumed; excludes safety stock, freight, financing and tax. These are illustrative calculations, not actual supplier quotes.

## Chapter 4. Resource–Event–Agent accounting
Following the REA conceptual framework [9], use economic events as the authoritative record; derive journals and statements from event mappings. Resources: cash, parts, WIP, finished vehicles, plant. Agents: customer, supplier, dealer, firm. Events: order, receipt, consumption, assembly, transfer of control, payment. Commit state and journal atomically; enforce event IDs and idempotency.

| Event | Debit | Credit |
|---|---|---|
| Customer deposit | Cash | Contract liability |
| Receipt on credit | Raw materials | AP |
| Issue parts | WIP | Raw materials |
| Direct labour incurred | WIP | Wages payable |
| Completion | Finished goods | WIP |
| Transfer of control | Cash / AR / contract liability | Revenue |
| Derecognition | Cost of sales | Finished goods |
| Supplier settlement | AP | Cash |

Trace each journal to its economic event, order, vehicle, component, agent and decision. Model overhead allocation, abnormal waste, warranty provisions, tax and depreciation as separately governed policies. Reconcile subledgers and statements every simulation period.

## Chapter 5. Computational architecture
| Layer | Proposed technology |
|---|---|
| Business rules | TypeScript / JavaScript, deterministic reducer |
| Counterfactuals | Web Workers, request IDs, seeded streams |
| Physics | C++ / WebAssembly, fixed timestep |
| Graphics and parallel approximations | WebGPU / WGSL, WebGL 2 fallback |
| Local persistence | IndexedDB, schema migration and export |
| Optional multiplayer | Server API and PostgreSQL, authorization and concurrency controls |
| Optional native research | HIP / ROCm; never a browser prerequisite |

The existing longitudinal model includes torque, gear ratios, drag, rolling resistance and braking; it is a concept model, not validated vehicle dynamics. Add suspension, load transfer, traction, thermal limits, mass distribution and telemetry incrementally. Calibrate against reference data before making performance claims. Keep authoritative accounting independent of rendering and GPU precision.

## Chapter 6. Executive training portfolio
Preserve the aircraft bottleneck case; add Saguenay configuration profitability, supplier failure, recall, capital expansion, liquidity crisis, wholesale versus consignment, recession, FX shock, annual audit, acquisition and powertrain R&D. Each case should provide briefing, exhibits, decisions, constraints, stochastic outcomes, statements and counterfactual debrief. Assess decisions across a distribution of outcomes, not one lucky seed.

## Chapter 7. Delivery roadmap
| Phase | Scope | Indicative weeks |
|---|---|---:|
| 🔵 1 | Shared state, catalogue and navigation | 2 |
| 🔵 2 | BOM, engineering validation and costing | 3 |
| 🔵 3 | REA, inventory and reporting | 3 |
| 🔵 4 | Production routing and procurement | 3 |
| 🔵 5 | Physics, telemetry and GPU | 4 |
| 🔵 6 | Training scenarios and debrief | 3 |
| 🔵 7 | Regression, compatibility and deployment | 2 |

20 sequential weeks is a planning assumption, not a delivery commitment. Re-estimate after source discovery.

## Chapter 8. Release acceptance gates
- [ ] Configurations persist across applications and reloads.
- [ ] Catalogue IDs are unique, versioned and compatible.
- [ ] BOM, pricing and manufacturing cost reconcile.
- [ ] Orders generate production and procurement requirements.
- [ ] Physical inventory reconciles to subledgers; journals and cash flows reconcile.
- [ ] Telemetry reflects selected configuration; timeout is explicit.
- [ ] Counterfactual horizons and seeds match; stale worker responses are rejected.
- [ ] Replay is deterministic and independent of rendering frame rate.
- [ ] Save migration and failure recovery work.
- [ ] WebGPU fallback and desktop/iOS/Android browser tests pass.
- [ ] Existing URLs and aircraft scenario remain operational.

## Chapter 9. Deployment structure
```text
aurivane/
  index.html  saguenay.html  drive.html  bespoke.html
  enterprise.html  play.html  theory.html  notes.html
  core/          # state, event bus, clock, persistence
  engineering/   # catalogue, configuration, BOM, physics
  operations/    # production, procurement, inventory
  finance/       # REA, ledger, costing, consolidation
  economics/     # demand, market, Monte Carlo
  workers/  assets/  tests/
```
Use feature flags, versioned migrations and staging deployment; preserve rollback. Avoid replacing live assets until the integration suite passes.

## Chapter 10. Evidence and limitations
Primary source [1]: uploaded archive, especially `assets/models.js` (version 2.0.0), `assets/sim-worker.js`, `assets/site.js`, and `enterprise.html` component example. The preceding review reported 1,000 policy runs and zero ledger balance failures; this report package does not include that prior test log. See the accompanying fresh computational check for independently reproduced results. The live source, asset licences, browser execution, server configuration and catalogue compatibility remain unverified. No application code was modified. Obtain the complete Aurivane source before implementation.


# Part II — GPU computing and simulation middleware

## Chapter 11. HIP and ROCm foundations

AMD HIP is a C++ runtime and kernel programming model for heterogeneous CPU/GPU computing [3]. It provides explicit device memory, asynchronous streams, events, kernel launches and synchronization. HIPify can assist CUDA migration but does not eliminate platform-specific tuning. ROCm libraries include hipBLAS for linear algebra and hipFFT for spectral transforms; profiling and debugging tools support performance investigation [4]. Hardware, operating system and driver support must be verified against the installed ROCm release before implementation.

| Technology | Proposed responsibility |
|---|---|
| HIP kernels | Parallel physics, spatial queries and numerical integration |
| hipBLAS / hipFFT | Matrix operations, vibration and spectral analysis |
| Streams and graphs | Overlapping independent workloads and repeated execution |
| rocprofv3 / rocgdb | Profiling and debugging, subject to platform support |
| HIPify | Source migration assistance, followed by validation |

## Chapter 12. Generative motion and modular physics

The earlier discussion interpreted Komodo as NVIDIA Kimodo, a motion-generation research system [5]. That identification is provisional. Brickyards remains unidentified; no feature parity is claimed. NVIDIA Warp and Newton provide architectural reference points for programmable simulation [6, 7], not evidence that an AMD implementation already exists.

A proposed motion pipeline accepts text, keyframes and trajectories; generates skeletal motion using a trained model; applies inverse kinematics, contact constraints and foot locking; and exports poses to Unreal Engine Control Rig, MetaHuman and Pose Search. HIP can accelerate tensor and constraint operations, but does not supply a trained model, motion-capture corpus, licences or production-quality retargeting. Training and inference require separate validation.

| Proposed module | Foundation | Application |
|---|---|---|
| Threshold Motion | Neural inference, IK | Character animation |
| Threshold Dynamics | Newtonian mechanics, XPBD | Rigid/deformable bodies |
| Threshold Cloth | Constraint mechanics | Robes, capes and collision |
| Threshold Fracture | Continuum mechanics | Structural destruction |
| Threshold Fluids | SPH, fluid equations | Water, smoke and atmosphere |
| Threshold Automotive | Multibody dynamics | Saguenay suspension and drivetrain |
| Threshold Foundry | Discrete-event models | Factory operations |
| Threshold Economics | Monte Carlo, optimization | Firm and market scenarios |
| Threshold Geometry | Computational geometry | Procedural worlds |
| Threshold Intelligence | Learning and planning | Autonomous agents |

## Chapter 13. Numerical foundations and kernel example

For object i, acceleration is force divided by mass. Semi-implicit Euler updates velocity first, then position:

$$a_i=F_i/m_i$$

$$v_i^{t+1}=v_i^t+a_i^t\Delta t$$

$$x_i^{t+1}=x_i^t+v_i^{t+1}\Delta t$$

Independent elements can be assigned to GPU threads. Interacting bodies require spatial indexing, contact generation and constraint resolution; parallel writes must be coordinated. The following illustrative kernel is not compiled or benchmarked.

```cpp
#include <hip/hip_runtime.h>
__global__ void IntegratePhysics(float3* position, float3* velocity,
    const float3* acceleration, float dt, int count) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i >= count) return;
    velocity[i].x += acceleration[i].x * dt;
    velocity[i].y += acceleration[i].y * dt;
    velocity[i].z += acceleration[i].z * dt;
    position[i].x += velocity[i].x * dt;
    position[i].y += velocity[i].y * dt;
    position[i].z += velocity[i].z * dt;
}
```

Use a CPU reference, finite-value checks, timestep convergence tests and tolerance-based comparisons. Profile host-device transfer, synchronization, kernel occupancy and memory bandwidth. Do not infer a speedup from thread count alone.

## Chapter 14. Frame budgets and experimental design

| Target FPS | Total frame budget (ms) | Physics at 20% (ms) |
|---:|---:|---:|
| 120 | 8.333 | 1.667 |
| 500 | 2.000 | 0.400 |
| 1020 | 0.980 | 0.196 |

At 100,000 elements and one update per frame, 500 FPS requires 50 million element updates per second; 1,020 FPS requires 102 million. These are workload requirements, not performance predictions. Rendering, physics, AI and display refresh can operate at different rates. Measure median and tail latency, numerical error, memory use and end-to-end frame time, including transfers and contention. Compare serial CPU, multithreaded CPU, HIP and Unreal compute shaders using identical inputs and tolerances.

## Chapter 15. Reusable SDK and deployment

![Proposed multi-backend computational SDK](gpu-architecture.png)

Use a C++ backend interface for buffers, dispatch, synchronization and profiling. Keep CPU fallback and a portable data contract. Unreal Engine should initially consume specialized workloads through a plugin, rather than replacing Chaos [8]. Native HIP requires compatible hardware and runtime; browser execution requires WGSL/WebGPU, WebAssembly or a remote GPU service. Preserve deterministic authoritative accounting on the CPU. Do not assume zero-copy graphics interoperation: verify the graphics API, device and synchronization mechanism first.

Saguenay is the automotive testbed; ThresholdCinematics tests cloth and motion; Geonosis tests spatial queries and crowds; Simulations of the Firm tests independent Monte Carlo scenarios; the Mathematical Index tests economic numerical methods. These are proposed applications, not deployed integrations.

## Chapter 16. Research milestones and commercial direction

| Phase | Deliverable | Acceptance evidence |
|---|---|---|
| 1 | Runtime and benchmark harness | CPU/GPU correctness and reproducible timings |
| 2 | Particles and spatial indexing | Neighbour-query accuracy and scaling |
| 3 | Cloth and collision | Stable contacts and bounded constraint error |
| 4 | Automotive solver | Reference manoeuvres and timestep convergence |
| 5 | Unreal plugin | Lifecycle, threading and packaged-build tests |
| 6 | Monte Carlo engine | Distribution checks and reproducible seeds |
| 7 | Generative motion | Licensed data, contact and retargeting metrics |
| 8 | SDK release | API stability, documentation and compatibility matrix |

Commercial differentiation could arise from reusable numerical libraries, middleware and applications. Licensing requires an intellectual-property audit, dependency licence compliance and evidence of performance. The original 20-week Aurivane roadmap is separate from this open-ended GPU research programme. No GPU benchmark or equivalence to commercial software has been demonstrated.

# Part III — The Threshold Virtual GPU

![Proposed portable execution architecture](tvgpu-architecture.png)

## Chapter 17. From NAND to programmable parallel computation

NAND is functionally complete: NOT(a) = NAND(a,a); AND(a,b) = NOT(NAND(a,b)). Compose gates into adders, registers and control logic, then model a scalar processor before introducing parallel lanes. The virtual machine is an abstraction, not a physical circuit. Use Vortex and GPGPU-Sim as architectural references [13–14].

## Chapter 18. Virtual instruction set and execution semantics

Define TVIR v0.1 as a typed, versioned intermediate representation. Initial types: u32, i32, f32 and bounded storage buffers. Instructions: constants, global invocation ID, load, store, add, multiply, compare, conditional branch and return. Workgroup barriers and atomics are deferred until their memory semantics are specified. Reject out-of-bounds accesses, invalid types, unbounded loops and unsupported capabilities. Define f32 rounding and tolerances; do not promise bitwise agreement across devices.

## Chapter 19. Runtime, compiler and memory architecture

Separate validation, CPU reference interpretation, backend lowering, allocation and dispatch. Use buffer handles rather than raw pointers in portable programs. Each dispatch declares input/output access, grid size and resource limits. Track dependencies and completion fences. Cache compiled kernels by IR hash, backend and device capabilities. Consider MLIR and SPIR-V as precedents rather than mandatory dependencies [11–12].

## Chapter 20. iPhone as a portable engineering workstation

A native SwiftUI application can host a C++ runtime and Metal compute pipelines [10]. A browser prototype can use WebGPU/WGSL where supported [12], with a CPU fallback. Provide a kernel editor, input buffer inspector, execution controls, numerical results, profiling and export. Detect device capabilities at runtime; enforce memory and dispatch budgets, monitor thermal state and avoid sustained background computation. Native deployment requires Apple build/signing tooling and a supported device. No iPhone execution has been verified.

## Chapter 21. AMD, NVIDIA and remote execution

Lower portable operations to HIP on supported AMD hardware and CUDA on NVIDIA hardware [15]. For remote jobs use an authenticated HTTPS service with job IDs, cancellation, quotas, timeouts and bounded payloads. Never execute arbitrary untrusted native code. Validate TVIR server-side; isolate workers and restrict filesystem/network access. Return results, backend identity, timings and error status. Local execution is preferred for small jobs; remote execution is justified when measured compute savings exceed serialization, queue and network overhead.

## Chapter 22. Computational laboratory and roofline model

For C compute units, L arithmetic lanes per unit, frequency f in GHz and one FMA per lane per cycle, peak FP32 throughput is 2CLf/1000 TFLOP/s. With bandwidth B in GB/s and arithmetic intensity I in FLOP/byte, the roofline upper bound is min(peak, BI/1000) TFLOP/s. Example: 64 units × 64 lanes × 2.5 GHz gives 20.48 TFLOP/s; at 512 GB/s and 16 FLOP/byte the bound is 8.192 TFLOP/s. These hypothetical parameters are not iPhone specifications or measured performance. Virtual capacity does not create physical resources.

## Chapter 23. Application integration

Saguenay: batch suspension and drivetrain sensitivity tests; keep authoritative financial postings on a deterministic CPU path. ThresholdCinematics: cloth, particles and animation constraints via asynchronous Unreal plugin interfaces; compare against native compute shaders before introducing transfers. Simulations of the Firm: independent Monte Carlo trials with explicit seeds and reproducible aggregation. Mathematical Index: numerical demonstrations and matrix workloads. Generative motion additionally requires licensed data, trained models and inference validation.

## Chapter 24. Prototype milestones and verification

Gate 1: versioned IR and CPU interpreter with bounds/type tests. Gate 2: WebGPU vector addition and integration with CPU fallback. Gate 3: native Metal backend and iPhone device tests. Gate 4: HIP/CUDA backends and authenticated remote jobs. Gate 5: Saguenay and Unreal integration. Gate 6: profiling and publication. Compare outputs against CPU reference with declared tolerances, test malformed inputs and cancellation, record device/OS/driver, cold and warm latency, transfer time, memory, sustained thermal performance and numerical error. No speedup or frame-rate claim is accepted without measured evidence.

## Chapter 25. From virtual machine to hardware research

After functional validation, investigate cycle-level simulation, scheduling and cache models, then SystemVerilog and FPGA prototypes. ASIC design requires separate verification, physical design, fabrication and substantial capital. A portable compute runtime is not a virtual graphics adapter, a hypervisor, or a replacement for a physical GPU. GPU passthrough and SR-IOV are separate infrastructure research tracks.

# Appendices

## Appendix A. Computational verification

{
  runs: 1000,
  months: 12000,
  unbalancedClosingStatements: 0,
  runsWithNegativeMonthlyCash: 0
}
Baseline seed 42: {
  net: 303,
  cash: 464.1,
  delivered: 138,
  onTimeRate: 1,
  lateOpen: 0,
  backlog: 39,
  bays: 6,
  hash: '3e4e2be0'
}


The check is limited to the existing computational models; it does not establish browser integration or GPU performance.

## Appendix B. Glossary

| Term | Meaning |
|---|---|
| BOM | Bill of materials |
| HIP | Heterogeneous-Compute Interface for Portability |
| IK | Inverse kinematics |
| REA | Resource–Event–Agent accounting model |
| ROCm | AMD GPU computing software platform |
| WIP | Work in progress |
| WGSL | WebGPU Shading Language |
| XPBD | Extended position-based dynamics |

# Works cited

[1] *Simulations of the Firm.zip*. User-supplied source archive, reviewed 8 December 2026. Primary evidence for Chapters 1–10.

[2] Aurivane. [Saguenay configurator](https://mathematical-index.ample.run/aurivane/saguenay.html). Public application referenced in the integration review; complete source unavailable.

[3] AMD. [What is HIP?](https://rocm.docs.amd.com/projects/HIP/en/latest/what_is_hip.html). ROCm documentation.

[4] AMD. [HIP examples](https://github.com/ROCm/hip-examples). Source examples and development reference.

[5] NVIDIA. Kimodo motion-generation research. Provisional identification from preceding discussion; exact publication metadata requires verification before formal publication.

[6] NVIDIA. [Warp](https://github.com/NVIDIA/warp). Programmable simulation framework.

[7] NVIDIA. [Newton Physics](https://developer.nvidia.com/newton-physics). Physics framework reference.

[8] Epic Games. [Physics in Unreal Engine](https://dev.epicgames.com/documentation/en-us/unreal-engine/physics-in-unreal-engine). Engine integration reference.

[9] McCarthy, William E. “The REA Accounting Model: A Generalized Framework for Accounting Systems in a Shared Data Environment.” *The Accounting Review*, vol. 57, no. 3, 1982, pp. 554–578. Foundational conceptual reference; not independently reopened for this revision.

[10] Apple. [Metal documentation](https://developer.apple.com/documentation/metal).

[11] LLVM Project. [MLIR](https://mlir.llvm.org/).

[12] W3C. [WebGPU specification](https://www.w3.org/TR/webgpu/).

[13] Vortex project. [Vortex GPGPU](https://github.com/vortexgpgpu/vortex).

[14] GPGPU-Sim project. [GPGPU-Sim](https://github.com/gpgpu-sim/gpgpu-sim_distribution).

[15] NVIDIA. [CUDA programming guide](https://docs.nvidia.com/cuda/cuda-c-programming-guide/).

These added references are development resources; their current versions and bibliographic metadata have not been independently checked in this revision.

## Pending research source — Claude artifact

[Claude artifact SSq2r2tyu6Q9kdhe4UrByS](https://claude.ai/artifact/SSq2r2tyu6Q9kdhe4UrByS). Retrieval attempted 8 December 2026 using the supplied URL and public artifact URL format; neither returned accessible content. Title, authorship, technical claims and relevance remain unverified. This is a source awaiting review, not a work cited or evidence for any chapter. Obtain an exported copy before incorporating its contents, updating chapter locators or drawing technical conclusions.

# Subject index

Chapter locators are stable across Markdown and Word pagination; page-number indexing can be added during final typesetting.

| Subject | Locator |
|---|---|
| Accounting, REA | 2, 4 |
| Animation, generative | 12, 16 |
| Apple Metal | 20, 24 |
| Bill of materials | 2, 3, 8 |
| Cash flow | 2, 4 |
| Cloth simulation | 12, 16 |
| Compiler and IR | 18–19 |
| Counterfactual analysis | 2, 6, 8, 15 |
| CUDA migration | 11 |
| Deployment | 9, 15 |
| Determinism | 2, 5, 8, 15 |
| FPGA | 25 |
| Frame rate | 14 |
| GPU computing | 5, 11–16 |
| HIP | 11, 13, 15 |
| Inventory | 2–4 |
| iPhone | 20–24 |
| Kimodo | 12 |
| Monte Carlo | 5, 12, 15–16 |
| NAND logic | 17 |
| Numerical integration | 13 |
| Procurement | 3, 4 |
| Remote execution | 21, 24 |
| ROCm | 11, 15 |
| Roofline model | 22 |
| Saguenay | 1–3, 15 |
| Threshold Virtual GPU | 17–25 |
| Unreal Engine | 12, 15–16 |
| Vehicle dynamics | 5, 12, 16 |
| Virtual memory | 19 |
| WebGPU | 5, 8, 15 |
