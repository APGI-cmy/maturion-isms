"""Bounded detector probe: retain misses as failures, never retry them into PASS."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import time

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('free_checks', HERE / 'run.py')
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--tools', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    tools, output = args.tools.resolve(), args.output.resolve()
    from install import external
    external(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    count = check.rule_integrity(tools)
    env = check.environment(tools)
    rows = []
    started = time.monotonic()
    profiles = [('default', []), ('serial', ['--jobs=1'])]
    fixture = {'bad.js': 'export function unsafe(userInput) { return eval(userInput); }\n',
               'bad.py': 'import subprocess\ndef unsafe(user_input):\n    subprocess.run(user_input, shell=True)\n'}
    for iteration in range(10):
        if time.monotonic() - started > 180:
            rows.append({'iteration': iteration, 'status': 'ERROR', 'reason': 'bounded_probe_deadline'})
            break
        with tempfile.TemporaryDirectory(prefix='free-check-fixture-', dir=tools) as directory:
            source = Path(directory) / 'source'
            source.mkdir()
            (source / '.semgrepignore').write_bytes(b'')
            for name, text in fixture.items():
                (source / name).write_bytes(text.encode('utf-8'))
            for profile, options in profiles:
                command = [*check.scanner_command(tools), 'scan', '--strict', '--error', '--disable-nosem', '--max-target-bytes=0',
                           '--timeout=20', '--timeout-threshold=0', '--json', '--config', tools / 'community-rules',
                           *options, source]
                code, stdout, stderr = check.execute(command, source, env, 60)
                body = check.parsed(stdout)
                valid = isinstance(body, dict) and isinstance(body.get('results'), list) and isinstance(body.get('errors'), list)
                findings = [{'path': check.clean_path(r['path'], source), 'rule': r['check_id']} for r in body['results']] if valid else []
                scanned = [check.clean_path(p, source) for p in body.get('paths', {}).get('scanned', [])] if valid else []
                missing = sorted(set(fixture) - set(scanned))
                detected = sorted(set(f['path'] for f in findings))
                errors = [{'code': e.get('code'), 'type': str(e.get('type', ''))[:100]} for e in body.get('errors', [])] if valid else [{'type': 'invalid_report'}]
                ok = valid and code == 1 and not missing and not errors and set(fixture) <= set(detected) and any(f['path']=='bad.js' and f['rule'].endswith('eval-detected') for f in findings)
                row = {'iteration': iteration, 'profile': profile, 'status': 'PASS' if ok else 'DETECTION_FAILURE',
                       'exit_code': code, 'engine_version': body.get('version') if valid else None,
                       'findings': findings, 'scanned': scanned, 'missing_expected': missing,
                       'errors': errors, 'skipped_rules': body.get('skipped_rules') if valid else None}
                rows.append(row)
                print(json.dumps(row), flush=True)
    complete = len(rows) == 20
    passed = complete and all(row['status'] == 'PASS' for row in rows)
    report = {'issued_at_utc': datetime.now(timezone.utc).isoformat(), 'status': 'PASS' if passed else 'ERROR',
              'fixed_attempts': 20, 'completed_attempts': len(rows), 'deadline_seconds': 180,
              'engine':'OpenGrep','engine_version':'2.1.0','rule_files': count, 'cpu_count': os.cpu_count(),
              'fixture_sha256': {name: hashlib.sha256(value.encode()).hexdigest() for name, value in fixture.items()},
              'no_failure_discarded_or_retried_into_pass': True, 'results': rows}
    output.write_bytes((json.dumps(report, indent=2) + '\n').encode('utf-8'))
    return 0 if passed else 1


if __name__ == '__main__':
    raise SystemExit(main())
