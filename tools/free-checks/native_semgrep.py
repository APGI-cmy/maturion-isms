"""Invoke the pinned vendor OSS executable without installing its Python MCP stack.

The vendor entrypoint selects osemgrep through argv[0]. Its experimental native CLI
switch avoids fallback to pysemgrep. This packaging choice is part of the proposal,
not an assertion of production equivalence or independent security acceptance.
"""
import argparse
import os
from pathlib import Path
import subprocess
import sys

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--tools',type=Path,required=True)
    args,rest=p.parse_known_args()
    if not rest or rest[0]!='scan' or any(x.startswith('--pro') for x in rest):
        p.error('Only local OSS scans are permitted by this launcher')
    binary=args.tools.resolve()/'semgrep/bin'/('semgrep-core.exe' if os.name=='nt' else 'semgrep-core')
    if not binary.is_file():raise SystemExit('Pinned native Semgrep executable is missing')
    result=subprocess.run(['osemgrep','scan','--experimental','--oss-only',*rest[1:]],executable=binary)
    return result.returncode

if __name__=='__main__':raise SystemExit(main())
