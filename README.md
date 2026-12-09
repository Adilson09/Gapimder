# Threshold Engineering Agent

A private, self-hosted coding agent for game engineering work (C++/Unreal, Blender assets),
built on **[OpenCode](https://github.com/anomalyco/opencode)** (open source, MIT). It runs on a
cloud VM you own: **Azure** (primary, Azure AI Foundry models such as Claude and GPT) or
**Google Cloud** (Vertex AI). Each task runs on a fresh git branch, under a hard timeout, with push
and credential access blocked, and leaves a report for you to review.

> **Status: not deployed.** Everything that can be tested without a real cloud account, a real
> model or Unreal Engine has been tested (see [What has been verified](#what-has-been-verified)).
> Nothing here has run against real Azure or GCP yet.

```
 your laptop ──Entra ID SSH (your IP only) or Bastion──▶  VM "threshold-engineering"  (Canada Central)
                                                          ├─ OpenCode 2.5.0 (pinned)
 deploy/azure/bootstrap.sh   creates everything            │   └─ /etc/opencode/opencode.json  hard policies
 deploy/azure/connect.sh     installs (Run Command) + SSH  ├─ threshold-agent   branch · timeout · report
                                                          ├─ mesh-audit        headless Blender checks
                                                          ├─ ue-build / ue-test  UBT, UAT, automation tests
                                                          └─ idle auto-deallocate
          VM managed identity ──Cognitive Services User on one resource──▶ Azure AI Foundry (East US 2)
```

## Why OpenCode
- Reads `AGENTS.md` natively. Here it's installed as every user's global instructions.
- Has a **system-level policy layer** (`/etc/opencode`) that user and repository configs cannot
  override. This enforces "never push, never touch credentials" even in unattended `--auto` mode.
- Its Azure provider gets **Entra ID tokens from the Azure CLI**. On the VM, that's the managed
  identity (`az login --identity`), so no API key exists anywhere. It serves both GPT deployments
  and Claude in Foundry. On GCP it uses the VM's service account through ADC the same way.

## Azure

### Prerequisites
- An Azure subscription, and the Azure CLI on your machine (`az login`) with the `ssh` extension:
  `az extension add -n ssh` (add `bastion` too for Bastion mode).
- Rights to create resources **and role assignments** in the subscription: Owner, or
  Contributor plus User Access Administrator. A custom role is also created, which needs
  `Microsoft.Authorization/roleDefinitions/write`.
- vCPU quota for the VM size in Canada Central (`Standard_D8s_v5` = 8 DSv5 vCPUs).
- Access to the model you want in the AI resource's region. Claude in Foundry is offered in East
  US 2 and Sweden Central, so model traffic leaves Canada even though the VM is in Toronto.

### Quick start
```bash
cp deploy/azure/config.env.example deploy/azure/config.env
#   set AI_NAME (globally unique), OPERATOR_IP (your public IPv4), OPERATOR (your Entra UPN)
DRY_RUN=1 deploy/azure/bootstrap.sh      # read every command it will run; changes nothing
deploy/azure/bootstrap.sh                # create (asks once to confirm)
```
Next, in the [Foundry portal](https://ai.azure.com), open your AI resource and **deploy a model**.
Name the deployment after the model ID: for example `claude-sonnet-5` → `AGENT_MODEL="azure/claude-sonnet-5"`.
Claude needs its marketplace terms accepted there. Then:
```bash
deploy/azure/connect.sh install          # installs the worker via Run Command (no SSH needed)
deploy/azure/connect.sh ssh              # Entra ID login; no SSH keys
threshold-agent --doctor --live          # on the VM: identity, connection, one tiny real model call
```

### What gets created (one resource group)
| Resource | Notes |
|---|---|
| Azure AI Foundry resource (`AIServices`, S0) | **Key auth disabled**: Entra ID only. |
| VNet + subnet + NSG | `ip` mode: one inbound rule, SSH from `OPERATOR_IP/32`. `bastion` mode: SSH only from the Bastion subnet. |
| VM (Ubuntu 24.04, Trusted Launch) | System-assigned managed identity. Entra ID SSH login extension. The required SSH key is generated and its private half deleted, so login is Entra ID only, with Run Command as the break-glass path. |
| Role assignments | VM identity: `Cognitive Services User`, `Cognitive Services OpenAI User` and `Reader` **on the AI resource only**, plus a custom role that can only read and **deallocate this one VM**. You: VM login on this VM, Reader on the group. |
| Auto-shutdown | Daily deallocation at `AUTO_SHUTDOWN_UTC`. |
| `bastion` mode only | Azure Bastion **Standard** (needed for CLI SSH; billed hourly while it exists) and a NAT gateway for egress. |

`ip` mode is the cheap default, with one SSH port open to your IP only. If your IP changes, update
`OPERATOR_IP` and re-run `bootstrap.sh`. Pick `bastion` if you want no open ports at all.

## Google Cloud (alternative)
Same agent, different deployment: `deploy/gcp/`. It uses a VM with no public IP, SSH over IAP,
Cloud NAT, and a service account with only `roles/aiplatform.user`.
```bash
cp deploy/gcp/config.env.example deploy/gcp/config.env   # set PROJECT_ID
DRY_RUN=1 deploy/gcp/bootstrap.sh && deploy/gcp/bootstrap.sh
deploy/gcp/connect.sh install && deploy/gcp/connect.sh ssh
```

## Using the agent (both clouds)
```bash
git clone <your repo> ~/workspace/game && cd ~/workspace/game
threshold-agent "Fix the failing InventoryTest and add a regression test"
threshold-agent -t 30m -m azure/gpt-deployment-name "..."
threshold-agent --interactive            # OpenCode TUI on a fresh branch
```
Each run creates `agent/<task>-<timestamp>`, disables `git push` for the clone, runs
`opencode run --auto` under `timeout`, and writes `~/threshold-runs/<run>/`:
`prompt.md`, `output.log`, `changes.patch`, `report.md` (status, exit code, commits, diffstat,
review/push commands, rollback) and `restore-push.sh`. **You** review and push.

Unreal and Blender (the agent is told to use these through `AGENTS.md`):
```bash
UE_ROOT=/opt/UnrealEngine /opt/threshold/tools/unreal/ue-build.sh Game.uproject              # UBT
UE_ROOT=/opt/UnrealEngine /opt/threshold/tools/unreal/ue-build.sh --cook Game.uproject Shipping
UE_ROOT=/opt/UnrealEngine /opt/threshold/tools/unreal/ue-test.sh  Game.uproject Project.Inventory
mesh-audit Content/Raw/crate.fbx --out generated/audit/crate     # JSON + glb/fbx round trip
```
Unreal Engine itself is **not** installed: it needs an Epic-linked GitHub account and its license.
Build it from source on the VM, then set `UE_ROOT`. Use a bigger disk (≥300 GB) and VM (≥16 vCPU).

## Security model
| Layer | What it does |
|---|---|
| Identity | The VM's identity can call models on **one** AI resource (Azure) or Vertex AI (GCP), plus deallocate itself on Azure, and nothing else. No API keys, service-account keys or client secrets are created. |
| Network | Azure `ip`: SSH from your IP only, Entra ID login. Azure `bastion` / GCP: no public IP, SSH through Bastion / IAP. Never expose agent or editor ports. `connect.sh tunnel` binds to localhost. |
| Agent policy | `/etc/opencode/opencode.json` (highest precedence), rendered from `worker/opencode/policy.jsonc`: only this cloud's model provider. Hard-denies `git push`/`remote`/`config`, `az`/`gcloud`/`gsutil`/`bq`/`gh`, `sudo`, both clouds' metadata endpoints, `~/.azure`, `~/.ssh`, gcloud credentials, `.env`/`.pem`/`.key`, edits to `/etc`, git hooks and `originals/`. Policies apply under `--auto` and a repository's config cannot relax them. |
| Runner | Fresh branch per task. `remote.*.pushurl` set to an invalid URL. Hard timeout (default 2h). Commits authored as "Threshold Agent". |
| Instructions | `AGENTS.md` is installed as each user's global OpenCode instructions on first run. |

These policies match command strings. They are a strong guardrail, **not a sandbox**: a
determined agent could obfuscate a command. The boundaries that hold no matter what are the VM
identity's narrow roles, the absence of push credentials on the VM, and your review before pushing.
Don't put GitHub write tokens or other secrets on the VM.

## Cost controls
- **Idle auto-stop**: after `IDLE_MINUTES` (default 45) with no SSH session, no agent/build/Blender
  process and low load. On Azure the VM **deallocates itself** through its managed identity,
  because an in-OS shutdown leaves an Azure VM billed. On GCP it powers off.
- **Daily stop**: Azure auto-shutdown (`AUTO_SHUTDOWN_UTC`) / GCP instance schedule.
- **Per-task timeout**: `RUN_TIMEOUT` / `-t`.
- Still billed while stopped: the OS disk, the public IP (Azure `ip` mode), and Bastion plus the NAT
  gateway (Azure `bastion` mode, around the clock), or Cloud NAT (GCP). Teardown removes everything.
- Budgets: set one in Cost Management (Azure) or with `BILLING_ACCOUNT` (GCP). These are **alerts
  only**. There is no hard spending cap, and model tokens aren't metered per task here.

## Operations
```bash
deploy/azure/vm.sh status|start|stop          # stop = deallocate
deploy/azure/connect.sh tunnel 4096 4096      # e.g. `opencode serve` on the VM, on your localhost only
DRY_RUN=1 deploy/azure/teardown.sh && deploy/azure/teardown.sh   # deletes the resource group
```
(`deploy/gcp/` has the same commands.) To update OpenCode or the Azure CLI, review the release,
change `OPENCODE_VERSION` / `AZURE_CLI_VERSION` in `worker/install-worker.sh`, re-run
`connect.sh install`, and re-run `tests/run-all.sh` with `OPENCODE_BIN_REAL` set.

## What has been verified
`tests/run-all.sh` passed **130/130** in an Ubuntu 24.04 container, the same OS as both VM images:
- shellcheck clean on every script.
- **Azure dry runs**: region, AI resource with key auth disabled, SSH open only to the operator IP,
  Trusted Launch, system identity, Entra login extension, VM-identity roles scoped to the AI
  resource / the VM only, a custom role scoped to the resource group, auto-shutdown, the bastion
  mode (Standard + tunneling, NAT, no VM public IP), input validation, teardown + purge. Every `az`
  flag was checked against the real `azure-cli 2.94.1` help, and the `ssh`/`bastion` extension
  flags against their source.
- **GCP dry runs** (unchanged from before).
- **Guardrails with the real OpenCode 2.5.0** and a local mock model sending real tool calls,
  through the **real Azure provider**:
  - OpenCode connects with `--method azure-cli`, and every request carries the managed-identity
    bearer token (scope `cognitiveservices.azure.com`) and never an API key.
  - Blocked under `--auto`: `git push`/`push --force`/`remote set-url`, `az account
    get-access-token`, `az vm run-command`, `/usr/local/bin/az`, reading `~/.azure` token caches,
    the Azure IMDS token endpoint, `~/.ssh`, `sudo`, `gh`, `gcloud`, and the GCP metadata server.
    `git status` and `echo` still run.
- Azure self-deallocation against a mock IMDS + ARM: it uses its own resource ID and MI token, and
  fails cleanly without IMDS. Idle logic picks `azure-deallocate` vs `poweroff` correctly.
- The runner: branch, push blocked, report and rollback, timeout, dirty tree refused. On Azure the
  first run does `az login --identity` and connects OpenCode exactly once.
- Unreal wrappers against a stub engine, and the Blender audit (8 cases on Blender 4.0.2 and bpy 5.3.1).

Also checked by hand on Ubuntu 24.04:
- `deploy/azure/connect.sh install` ran end to end as root, with a stub executing the exact Run
  Command script (24.5 KB). It installed pinned azure-cli 2.94.1 and the Azure policy and set idle
  to deallocate.
- The GCP installer still works.
- A fresh user's first `threshold-agent` run installs the instructions.

**Not verified:** any real Azure or GCP call; whether `AIServices` + the Foundry portal deployment
flow matches your tenant; Claude/GPT availability and quota in your subscription; Entra SSH login;
Bastion; real systemd idle behaviour; the Unreal wrappers against a real engine. The CI workflow
hasn't run yet. Start with `DRY_RUN=1`, then `threshold-agent --doctor --live` on the VM.

## Not included
GPU VMs, an MCP bridge into the Unreal editor, multi-agent orchestration, persistent memory across
runs, and a per-token cost cap.

## Layout
```
AGENTS.md                       policy, installed as the agent's global instructions
deploy/common.sh                shared helpers (dry-run, config loading, worker bundle)
deploy/azure/  config.env.example · lib.sh · bootstrap.sh · connect.sh · vm.sh · teardown.sh
deploy/gcp/    config.env.example · lib.sh · bootstrap.sh · connect.sh · vm.sh · teardown.sh
worker/        install-worker.sh · threshold-agent · idle-shutdown.sh · azure-deallocate-self.sh
               systemd/ · opencode/policy.jsonc · opencode/render.py
tools/         blender/mesh-audit, mesh_audit.py · unreal/ue-build.sh, ue-test.sh
tests/         run-all.sh · mock_llm.py · point_at_mock.py · check_auth.py · make_fixtures.py · test_mesh_audit.py
```
