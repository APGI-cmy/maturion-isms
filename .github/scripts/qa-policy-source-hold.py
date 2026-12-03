#!/usr/bin/env python3
"""Inspect the canonical snapshot before admitting automatic governance alignment."""
import json
import re
import subprocess
import sys

CANONICAL = "repos/APGI-cmy/maturion-foreman-governance"
BASELINE_MASTER = "b338ed57d498719500333a4b3bc669a61dc95dfe"


def read(path):
    data = subprocess.check_output(
        ["gh", "api", "--method", "GET", CANONICAL + path], timeout=30, text=True
    )
    return json.loads(data)


def main():
    source = read("/commits/main")
    reference = source["sha"]
    if not re.fullmatch("[a-f0-9]{40}", reference):
        raise ValueError("Invalid canonical revision")
    files = read("/contents/governance/policy?ref=" + reference)
    if not isinstance(files, list) or any(not isinstance(f, dict) for f in files):
        raise ValueError("Invalid policy directory readback")
    entries = {entry["name"]: entry for entry in files}
    if len(entries) != len(files):
        raise ValueError("Ambiguous policy directory readback")
    master = entries.get("QA_POLICY_MASTER.md", {})
    if (
        master.get("type") != "file"
        or master.get("sha") != BASELINE_MASTER
        or "QA_FINDING_CLOSURE_AND_RETEST_POLICY.md" in entries
    ):
        return 75
    print(reference)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (KeyError, TypeError, ValueError, OSError, subprocess.SubprocessError):
        sys.exit("Canonical snapshot could not be verified. Keep automatic alignment held.")
