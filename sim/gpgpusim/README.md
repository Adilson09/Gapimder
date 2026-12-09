# Running the designs in gpgpu-sim

[gpgpu-sim](https://github.com/gpgpu-sim/gpgpu-sim_distribution) is pinned as a submodule in
`third_party/gpgpu-sim_distribution` (BSD licence, see its `COPYRIGHT`). Fetch it with
`git submodule update --init third_party/gpgpu-sim_distribution`.

| File | Purpose |
|---|---|
| `designs.py` | Writes a gpgpu-sim config for every design in this repository (ATC-1 CGPU revisions A and B, the CGPU section 7 reference, the game's opening product and five presets) plus the 12 unmodified tested configs as a baseline. |
| `kernels.cu` | STREAM triad (bandwidth), shared-memory tiled SGEMM (compute) and a tree reduction, each checked against a CPU result. |
| `run_all.py` | Runs every kernel on every config and writes `results.json` (cycles from gpgpu-sim's log, GB/s, GFLOP/s). |

```bash
sudo apt-get install nvidia-cuda-toolkit flex bison libglu1-mesa-dev xutils-dev zlib1g-dev   # CUDA 12.0 on Ubuntu 24.04
(cd third_party/gpgpu-sim_distribution && export CUDA_INSTALL_PATH=/usr && source setup_environment release && make -j4)
nvcc -O2 -cudart shared -Xfatbin=-compress=false -gencode arch=compute_70,code=compute_70 -o build/kernels sim/gpgpusim/kernels.cu
python3 sim/gpgpusim/designs.py build/configs
python3 sim/gpgpusim/run_all.py --gpgpusim-lib <gpgpu-sim>/lib/<config> --kernels build/kernels --configs build/configs
```

`site/tools/import_gpgpusim.py` turns the tested configs into `site/js/game/gpgpusim.js` for the game.
The ADAPT dataflow core is not a SIMT GPU, so gpgpu-sim cannot model it.
