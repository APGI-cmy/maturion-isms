"""Prevent recurrence of the committed ISMS environment credential exposures.

This narrow current-tree check supplements the full-history Gitleaks scan.
It never validates a credential against a provider or publishes its value.
"""
import base64
import json
from pathlib import Path
import re
import shlex
import subprocess

PRIVATE_NAMES = {'SUPABASE_SERVICE_ROLE_KEY', 'AIMC_SERVICE_TOKEN', 'PIT_SERVICE_TOKEN'}
PLACEHOLDER = re.compile(r'(?:YOUR_[A-Z0-9_]+|REPLACE_ME|CHANGEME|<[^>\r\n]+>|\$\{[A-Z0-9_]+\})')
ASSIGNMENT = re.compile(r'(?:export\s+)?([A-Za-z_][A-Za-z_0-9]*)\s*=\s*(.*)')
JWT = re.compile(r'eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+')


def scan(root: Path, paths=None):
    if paths is None:
        result = subprocess.run(['git', '-C', str(root), 'ls-files', '-z'], check=True, capture_output=True)
        paths = [name for name in result.stdout.decode('utf-8').split('\0')
                 if name and Path(name).name.startswith('.env') and 'node_modules' not in Path(name).parts]
    findings = []
    errors = []
    for name in paths:
        path = root / name
        try:
            lines = path.read_text(encoding='utf-8-sig').splitlines()
        except (OSError, UnicodeError):
            errors.append({'path': name, 'code': 'unreadable_environment_file'})
            continue
        for number, line in enumerate(lines, 1):
            match = ASSIGNMENT.fullmatch(line.strip())
            if not match:
                continue
            key, raw = match.groups()
            try:
                value = ' '.join(shlex.split(raw, comments=True, posix=True))
            except ValueError:
                errors.append({'path': name, 'line': number, 'code': 'invalid_environment_quoting'})
                continue
            reason = None
            if key in PRIVATE_NAMES and value and not PLACEHOLDER.fullmatch(value):
                reason = 'literal_private_environment_credential'
            if value.startswith('sb_secret_'):
                reason = 'server_secret_key_in_tracked_environment'
            for token in JWT.finditer(value):
                payload = token.group(1)
                try:
                    claims = json.loads(base64.urlsafe_b64decode(payload + '=' * (-len(payload) % 4)))
                except (ValueError, TypeError, UnicodeError):
                    continue
                if isinstance(claims, dict) and claims.get('role') == 'service_role':
                    reason = 'service_role_jwt_in_tracked_environment'
            if reason:
                findings.append({'path': name, 'line': number, 'variable': key, 'reason': reason})
    return {'check': 'credential_examples', 'status': 'ERROR' if errors else 'FINDINGS' if findings else 'PASS',
            'files_checked': len(paths), 'findings': findings, 'errors': errors,
            'values_or_tokens_published': False, 'provider_requests': 0,
            'scope': 'Tracked environment files; three confirmed private variable names, service_role JWT claims and modern server-secret key prefix. Full-history Gitleaks remains separate.'}
