"""Convergence chart of the recursive particle fill (reads output/particle_passes.json)."""
import json, os, sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d = json.load(open(os.path.join(root, "output", "particle_passes.json")))
P = [p for p in d["passes"] if p["pass_"] != "final"]
x = list(range(len(P)))
labels = [str(p["pass_"]).replace("pass ", "").replace("close ", "c") for p in P]
empty = [max(p["empty_fraction"] * 100, 1e-4) for p in P]
count = [p["particles"] / 1000 for p in P]
radius = [p["mean_radius_mm"] for p in P]
BLUE, INK, INK2, GRID = "#257de0", "#191919", "#666666", "#e6e6e6"
plt.rcParams.update({"font.size": 10, "axes.edgecolor": GRID, "axes.labelcolor": INK2,
                     "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False,
                     "axes.spines.right": False})
fig, ax = plt.subplots(1, 3, figsize=(15, 4.2), dpi=130)
for a, y, t, log in [(ax[0], empty, "Empty space left in the car volume (%)", True),
                     (ax[1], count, "Particles (thousands)", False),
                     (ax[2], radius, "Mean particle radius (mm)", False)]:
    a.plot(x, y, color=BLUE, lw=2, marker="o", ms=4.5, mec="white", mew=1)
    a.set_title(t, loc="left", color=INK, fontsize=11)
    a.grid(axis="y", color=GRID, lw=0.8); a.set_axisbelow(True)
    a.set_xticks(x, labels, fontsize=8)
    a.set_xlabel("refinement pass  (c = closing pass after the surface layer)")
    if log:
        a.set_yscale("log")
    s = next(i for i, p in enumerate(P) if str(p["pass_"]).startswith("close"))
    a.axvline(s - 0.5, color=INK2, lw=0.8, ls=":")
ax[0].annotate("0 % (exactly 0 empty voxels)", (x[-1], empty[-1]), textcoords="offset points",
               xytext=(-150, 12), color=INK, fontsize=9)
ax[1].annotate("surface layer added", (s, count[s]), textcoords="offset points", xytext=(-120, -4),
               color=INK, fontsize=9)
fig.tight_layout()
out = os.path.join(root, "output", "renders", "Particle_Convergence.png")
fig.savefig(out); print(out)
