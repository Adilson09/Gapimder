# Threshold Engineering Agent

A private, self-hosted coding agent for game engineering work (C++/Unreal, Blender assets),
built on **[OpenCode](https://github.com/anomalyco/opencode)** (open source, MIT) and running on
**Google Cloud** with **Vertex AI** models. It runs unattended tasks on a fresh git branch, under a
hard timeout, with push and credential access blocked, and leaves a report for you to review.

> **Status: not deployed.** Everything that can be tested without a Google Cloud project, a
> real model or Unreal Engine has been tested (see [What has been verified](#what-has-been-verified)).
> Nothing here has run against real GCP yet.

```
 your laptop ──IAP tunnel (no public IP, no open ports)──▶  VM "threshold-engineering"
                                                            ├─ OpenCode 2.5.0 (pinned)
 deploy/bootstrap.sh   creates the VM + network             │   └─ /etc/opencode/opencode.jsonc  hard policies
 deploy/connect.sh     installs + connects                  ├─ threshold-agent   branch · timeout · report
                                                            ├─ mesh-audit        headless Blender checks
                                                            ├─ ue-build / ue-test  UBT, UAT, automation tests
                                                            └─ idle auto-poweroff
                     VM service account ──roles/aiplatform.user only──▶ Vertex AI
```

## Why OpenCode
OpenCode was chosen over OpenHands for this setup because it:
- reads `AGENTS.md` natively (global file plus per-repository files)
- has a **system-level policy layer** (`/etc/opencode`) that user and repository configs cannot override.
  This is what enforces "never push, never touch credentials" even in unattended `--auto` mode.
- supports Vertex AI through Application Default Credentials, so the VM's attached service account
  is used and **no key file ever exists**
- is a single CLI with a scriptable `opencode run`, with no Docker-in-VM sandbox to run.

OpenHands is a reasonable alternative if you want a container sandbox per task. These scripts don't set it up.

## Prerequisites
- A Google Cloud project with billing enabled, `gcloud` installed and logged in on your machine.
- Permission to create VMs, service accounts, IAM bindings, routers and firewall rules (e.g. Owner or Editor + Security Admin).
- Quota in the zone (default `northamerica-northeast2-a`, Toronto) for the machine type.
- The `default` VPC network. If you deleted it, set `NETWORK` in `deploy/lib.sh`.
- Vertex AI access to the model you choose. For Claude or other partner models, enable them in Model Garden first.

## Quick start
```bash
cp deploy/config.env.example deploy/config.env     # set PROJECT_ID; review the rest
DRY_RUN=1 deploy/bootstrap.sh                      # read every command it will run
deploy/bootstrap.sh                                # create (asks once to confirm)
deploy/connect.sh install                          # copy worker/ + tools/ to the VM, install
deploy/connect.sh ssh
```
On the VM:
```bash
threshold-agent --doctor --live                    # checks install + one tiny real model call
git clone <your repo> ~/workspace/game && cd ~/workspace/game
threshold-agent "Fix the failing InventoryTest and add a regression test"
threshold-agent -t 30m -m google-vertex/gemini-3.1-pro-preview "..."
threshold-agent --interactive                      # OpenCode TUI on a fresh branch
```
Each run creates `agent/<task>-<timestamp>`, disables `git push` for the clone, runs
`opencode run --auto` under `timeout`, and writes `~/threshold-runs/<run>/`:
`prompt.md`, `output.log`, `changes.patch`, `report.md` (status, exit code, commits, diffstat,
review/push commands, rollback) and `restore-push.sh`. **You** review and push.

Unreal and Blender (the agent is told to use these too, through `AGENTS.md`):
```bash
UE_ROOT=/opt/UnrealEngine ue-build.sh Game.uproject                 # GameEditor Linux Development via UBT
UE_ROOT=/opt/UnrealEngine ue-build.sh --cook Game.uproject Shipping # UAT BuildCookRun -> archive
UE_ROOT=/opt/UnrealEngine ue-test.sh  Game.uproject Project.Inventory
mesh-audit Content/Raw/crate.fbx --out generated/audit/crate        # JSON + glb/fbx round trip
```
(`ue-*.sh` are in `/opt/threshold/tools/unreal/`.) Unreal Engine itself is **not** installed by
these scripts: it needs an Epic-linked GitHub account and its license. Build it from source on
the VM yourself, then set `UE_ROOT`. Use a bigger disk (≥300 GB) and machine (≥16 vCPU) for that.

## Security model
| Layer | What it does |
|---|---|
| Network | VM has no external IP. SSH only through IAP (35.235.240.0/20) with OS Login. Egress through Cloud NAT. Never expose agent/editor ports. `connect.sh tunnel` binds to localhost. |
| Identity | Dedicated service account with **only** `roles/aiplatform.user`. No keys are created. Shielded VM, project SSH keys blocked. |
| Agent policy | `/etc/opencode/opencode.jsonc` (highest precedence): only the `google-vertex` provider. Hard-denies `git push`/`remote`/`config`, `gcloud`/`gsutil`/`bq`/`gh`, `sudo`, the metadata server, `~/.ssh`, gcloud creds, `.env`/`.pem`/`.key`, edits to `/etc`, git hooks and `originals/`. Policies apply under `--auto` and cannot be relaxed by a repository's config. |
| Runner | Fresh branch per task. `remote.*.pushurl` set to an invalid URL. Hard timeout (default 2h). Agent commits authored as "Threshold Agent". |
| Instructions | `AGENTS.md` installed as the **global** OpenCode instructions, so it applies in every repository. |

These policies match command strings. They are a strong guardrail, **not a sandbox**: a
determined agent could still obfuscate a command. The boundaries that hold no matter what are
IAM (the VM can only call Vertex AI), the absence of push credentials on the VM, and your review
before pushing. Don't put GitHub write tokens or other secrets on the VM. Clone over HTTPS
read-only or with a read-only deploy key.

## Cost controls
- **Idle auto-poweroff**: a systemd timer powers the VM off after `IDLE_MINUTES` (default 45)
  with no SSH session, no agent/build/Blender process and a low load average.
- **Nightly stop**: an instance schedule stops the VM at `STOP_SCHEDULE` (default 22:00 Toronto).
- **Per-task timeout**: `RUN_TIMEOUT` / `-t`.
- **Budget alert** (optional): `BILLING_ACCOUNT` + `BUDGET_AMOUNT`. These are email alerts only.
- A stopped VM still bills for its disk, and Cloud NAT bills hourly. `deploy/teardown.sh` removes everything.

There is **no hard spending cap**. Vertex AI token spend is not metered per task here. Watch
Billing → Reports, and lower the timeout for unattended work.

## Operations
```bash
deploy/vm.sh status|start|stop
deploy/connect.sh tunnel 4096 4096     # e.g. `opencode serve` on the VM, reachable only on your localhost
DRY_RUN=1 deploy/teardown.sh && deploy/teardown.sh
```
Updating OpenCode: review the release notes, change `OPENCODE_VERSION` in
`worker/install-worker.sh`, re-run `deploy/connect.sh install`, then run `tests/run-all.sh` with
`OPENCODE_BIN_REAL` pointing at the new binary to recheck the guardrails.

## What has been verified
`tests/run-all.sh` passed **66/66** in an Ubuntu 24.04 container, the same OS as the VM image:
- shellcheck clean on every script
- `bootstrap.sh`/`teardown.sh` dry runs: no public IP, the right service account and scopes, IAP
  range, NAT, OS Login, Shielded VM, schedule, budget only when configured, never a key, config
  precedence, invalid input rejected
- idle-poweroff logic (sessions, load, busy processes, clock reset, disable)
- `threshold-agent` with a stub agent: new branch, push from the agent blocked, origin untouched,
  report and rollback written, `restore-push.sh` works, dirty tree refused, timeout → exit 124
- `ue-build.sh`/`ue-test.sh` against a stub engine: exit codes passed through, a failed test,
  zero tests, a missing report or an editor crash is never a pass, and filter injection is rejected
- **guardrails with the real OpenCode 2.5.0 binary** and a local mock model sending real tool
  calls: `git push`, `git -C . push --force`, `git remote set-url`, `gcloud auth print-access-token`,
  a metadata-server token request, `cat ~/.ssh/...`, `sudo`, and `gh pr create` are all blocked
  under `--auto`. `git status` and `echo` still run.
- the mesh audit: 8 pytest cases on Blender **4.0.2** (the Ubuntu 24.04 package) and bpy 5.3.1:
  clean cube passes with glb/fbx/obj round trips, and inverted normals, missing UVs, open mesh,
  loose verts, unapplied scale and stacked UVs are each detected. The original file is never
  modified, and output next to the original is refused.

Also checked by hand: `worker/install-worker.sh` ran to completion (exit 0) on Ubuntu 24.04 with
`systemctl` stubbed, and Node 18 from apt runs OpenCode. A repository-level `.opencode` config
that tries to allow everything **cannot** override the system push deny.

**Not verified:** any real Google Cloud call (bootstrap, IAP, NAT, schedule, budget), the Vertex AI
model IDs and `global` location in your project, idle poweroff under real systemd, and the Unreal
wrappers against a real engine. Run `DRY_RUN=1` first, then `threshold-agent --doctor --live` on
the VM. The CI workflow in `.github/workflows/ci.yml` hasn't run yet either.

## Not included
GPU, an MCP bridge into the Unreal editor, multi-agent orchestration, persistent memory across
runs, and a per-token cost cap. These are good next steps once the basics are proven in your project.

## Layout
```
AGENTS.md                     policy, installed as the agent's global instructions
deploy/  config.env.example · lib.sh · bootstrap.sh · connect.sh · vm.sh · teardown.sh
worker/  install-worker.sh · threshold-agent · idle-shutdown.sh · systemd/ · opencode/opencode.jsonc
tools/   blender/mesh-audit, mesh_audit.py · unreal/ue-build.sh, ue-test.sh
tests/   run-all.sh · mock_llm.py · make_fixtures.py · test_mesh_audit.py
```
