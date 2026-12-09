"""Render the system OpenCode config for one cloud from the shared policy.

  python3 -I render.py --cloud gcp   --model google-vertex/gemini-3.5-flash --project P --location global
  python3 -I render.py --cloud azure --model azure/claude-sonnet-5 --azure-resource my-ai

Prints JSON to stdout. Only the chosen cloud's provider is allowed by policy.
"""
import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]*$")


def strip_jsonc(text):
    """Remove // line comments (outside strings) and trailing commas."""
    out, in_str, esc, i = [], False, False, 0
    while i < len(text):
        c = text[i]
        if in_str:
            out.append(c)
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
            out.append(c)
        elif text.startswith("//", i):
            while i < len(text) and text[i] != "\n":
                i += 1
            continue
        else:
            out.append(c)
        i += 1
    return re.sub(r",(\s*[}\]])", r"\1", "".join(out))


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("--cloud", choices=["gcp", "azure"], required=True)
    p.add_argument("--model", required=True, help="provider/model, e.g. azure/<deployment-name>")
    p.add_argument("--project", help="GCP project ID")
    p.add_argument("--location", default="global", help="Vertex AI location")
    p.add_argument("--azure-resource", help="Azure AI Foundry / OpenAI resource name")
    p.add_argument("--policy", default=os.path.join(HERE, "policy.jsonc"))
    a = p.parse_args(argv)

    with open(a.policy) as f:
        cfg = json.loads(strip_jsonc(f.read()))

    if a.cloud == "gcp":
        if not a.project:
            p.error("--project is required for gcp")
        provider_id = "google-vertex"
        cfg["providers"] = {provider_id: {"settings": {"project": a.project, "location": a.location}}}
    else:
        if not a.azure_resource or not NAME.match(a.azure_resource):
            p.error("--azure-resource is required for azure (letters, digits, hyphens)")
        provider_id = "azure"
        cfg["providers"] = {provider_id: {"settings": {"resourceName": a.azure_resource}}}

    if not a.model.startswith(provider_id + "/"):
        p.error(f"--model must start with '{provider_id}/' for {a.cloud}")
    cfg["model"] = a.model
    cfg["policies"] += [
        {"action": "provider.use", "resource": "*", "effect": "deny"},
        {"action": "provider.use", "resource": provider_id, "effect": "allow"},
    ]
    if a.cloud == "azure":
        # Azure authenticates through an OpenCode connection ("Microsoft Entra ID (Azure CLI)").
        cfg["policies"].append({"action": "integration.connect", "resource": provider_id, "effect": "allow"})
    cfg = {"$schema": cfg.pop("$schema"), "model": cfg.pop("model"), "providers": cfg.pop("providers"), **cfg}
    json.dump(cfg, sys.stdout, indent=2)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
