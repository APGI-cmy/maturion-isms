"""Install free scanners into an external cache, never into a OneDrive source tree."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import platform
import shutil
import subprocess
import sys
import tarfile
import urllib.request
import venv
import zipfile

HERE=Path(__file__).resolve().parent

def external(path):
    path=path.resolve()
    roots={Path.home()/'OneDrive'}
    roots.update(Path(v) for k,v in os.environ.items() if k.lower().startswith('onedrive') and v)
    for root in roots:
        if path==root.resolve() or root.resolve() in path.parents:
            raise ValueError('Dependency caches must be outside OneDrive: '+str(path))
    return path

def download(url,digest):
    data=urllib.request.urlopen(url,timeout=90).read()
    if hashlib.sha256(data).hexdigest()!=digest:raise ValueError('Pinned download hash mismatch')
    return data

def rules(tools,lock):
    dest=tools/'community-rules'
    files=lock['files']
    if dest.exists() and all((dest/p).is_file() and hashlib.sha256((dest/p).read_bytes()).hexdigest()==sha for p,sha in files.items()):
        return
    data=download(lock['archive_url'],lock['archive_sha256'])
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        prefix='semgrep-rules-'+lock['commit']+'/'
        for relative,sha in files.items():
            p=PurePosixPath(relative)
            if p.is_absolute() or '..' in p.parts:raise ValueError('Unsafe rule path')
            content=archive.read(prefix+relative)
            if hashlib.sha256(content).hexdigest()!=sha:raise ValueError('Pinned rule hash mismatch')
            target=dest/relative;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(content)
        (dest/'LICENSE').write_bytes(archive.read(prefix+'LICENSE'))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--tools',type=Path,default=Path.home()/'Codex-Work/isms-free-checks-tools-v2')
    a=p.parse_args();tools=external(a.tools);tools.mkdir(parents=True,exist_ok=True)
    lock=json.loads((HERE/'tools.lock.json').read_text(encoding='utf-8'))
    py=tools/'tools-python'/('Scripts/python.exe' if os.name=='nt' else 'bin/python')
    if not py.exists():venv.EnvBuilder(with_pip=True).create(tools/'tools-python')
    subprocess.run([str(py),'-m','pip','install','--disable-pip-version-check','-r',str(HERE/'requirements.txt'),'-c',str(HERE/'constraints.txt')],check=True)
    node_dir=tools/'tools-node';node_dir.mkdir(exist_ok=True)
    for name in ('package.json','package-lock.json'):shutil.copyfile(HERE/name,node_dir/name)
    npm=shutil.which('npm.cmd' if os.name=='nt' else 'npm')
    if not npm:raise RuntimeError('npm is required for the isolated quality tools')
    subprocess.run([npm,'ci','--prefix',str(node_dir),'--ignore-scripts','--no-audit','--no-fund'],check=True)
    rules(tools,lock['semgrep_rules'])
    if platform.machine().lower() not in ('amd64','x86_64'):raise RuntimeError('This pinned proposal supports x64 runners only')
    key='windows_x64' if os.name=='nt' else 'linux_x64' if sys.platform.startswith('linux') else None
    if not key:raise RuntimeError('This pinned proposal supports Windows/Linux only')
    native=lock['semgrep_native']['assets'][key]
    wheel=download(native['url'],native['sha256'])
    with zipfile.ZipFile(io.BytesIO(wheel)) as archive:
        for member in archive.infolist():
            rel=PurePosixPath(member.filename)
            native_file=rel.name in ('semgrep-core','semgrep-core.exe') or rel.suffix=='.dll' or '.so' in rel.name
            if not member.is_dir() and native_file:
                # manylinux wheels use $ORIGIN-relative semgrep.libs directories.
                # Preserve that native library layout instead of flattening it.
                anchor=next((i for i,part in enumerate(rel.parts) if part=='semgrep' or part.endswith('.libs')),None)
                if anchor is None:raise RuntimeError('Unexpected native wheel layout')
                relative=PurePosixPath(*rel.parts[anchor:])
                if '..' in relative.parts:raise RuntimeError('Unsafe native wheel path')
                target=tools/relative;target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(archive.read(member));target.chmod(0o755)
            elif '.dist-info/' in member.filename and ('/licenses/' in member.filename or rel.name.startswith('LICENSE')) and not member.is_dir():
                target=tools/'semgrep/licenses'/rel.name;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(archive.read(member))
    native_binary=tools/'semgrep/bin'/('semgrep-core.exe' if os.name=='nt' else 'semgrep-core')
    if not native_binary.is_file():raise RuntimeError('Pinned wheel did not provide the required native scanner')
    subprocess.run([str(native_binary),'-version'],check=True)
    asset=lock['gitleaks']['assets'][key]
    data=download(asset['url'],asset['sha256'])
    directory=tools/'gitleaks';directory.mkdir(exist_ok=True)
    binary=directory/('gitleaks.exe' if os.name=='nt' else 'gitleaks')
    if os.name=='nt':
        with zipfile.ZipFile(io.BytesIO(data)) as archive:binary.write_bytes(archive.read('gitleaks.exe'))
    else:
        with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as archive:
            member=archive.getmember('gitleaks')
            if not member.isfile():raise ValueError('Unexpected Gitleaks binary member')
            binary.write_bytes(archive.extractfile(member).read());binary.chmod(0o755)
    print(json.dumps({'tools':str(tools),'rule_files':len(lock['semgrep_rules']['files']),'no_paid_service':True,'required_environment':{'APGI_FREE_CHECKS_TOOLS':str(tools)},'windows_note':'Use Node22 through APGI_FREE_CHECKS_NODE if another Node version is your default.'},indent=2))

if __name__=='__main__':main()
