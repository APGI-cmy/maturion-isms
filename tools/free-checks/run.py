"""Free, fail-closed ISMS diagnostics. PASS, FINDINGS and ERROR are distinct.

No fixes, baseline acceptance, SARIF upload, credentials or paid services.
Use an external tool cache and output directory; source is never rewritten.
"""
from __future__ import annotations
import argparse
import ast
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from html_sources import extract_html_sources

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent.parent
SCOPE=json.loads((HERE/'scope.json').read_text(encoding='utf-8'))
SAFE_ENV={'PATH','SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','PROGRAMFILES','PROGRAMFILES(X86)','TEMP','TMP','APPDATA','LOCALAPPDATA','HOME','USERPROFILE','HOMEDRIVE','HOMEPATH','LANG','LC_ALL','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','SSL_CERT_FILE','REQUESTS_CA_BUNDLE','CI'}

def environment(tools):
    env={k:v for k,v in os.environ.items() if k.upper() in SAFE_ENV}
    env.update({'APGI_FREE_CHECKS_TOOLS':str(tools),'SEMGREP_SEND_METRICS':'off','SEMGREP_ENABLE_VERSION_CHECK':'0','SEMGREP_ENABLE_CONTRIBUTION':'0','PYTHONIOENCODING':'utf-8','PYTHONUTF8':'1','PYTHONDONTWRITEBYTECODE':'1','CI':'true','NO_COLOR':'1'})
    return env

def execute(argv,cwd,env,timeout=300):
    """Capture privately. Callers publish only parsed, redacted metadata."""
    try:
        p=subprocess.run([str(x) for x in argv],cwd=cwd,env=env,capture_output=True,text=True,encoding='utf-8',errors='replace',timeout=timeout)
        return p.returncode,p.stdout,p.stderr
    except (OSError,subprocess.TimeoutExpired) as exc:
        return 125,'',type(exc).__name__

def parsed(text):
    try:return json.loads(text)
    except (ValueError,TypeError):return None

def status(code,findings,errors=0,valid=True):
    if not valid or errors or code not in (0,1):return 'ERROR'
    # A zero exit with findings or a findings exit without findings is inconsistent.
    if bool(findings)!=(code==1):return 'ERROR'
    return 'FINDINGS' if findings else 'PASS'

def aggregate(rows):
    if not rows or any(r['status']=='ERROR' for r in rows):return 'ERROR'
    return 'FINDINGS' if any(r['status']=='FINDINGS' for r in rows) else 'PASS'

def tracked(root):
    p=subprocess.run(['git','-C',str(root),'ls-files','-z'],capture_output=True,check=True)
    names=[x for x in p.stdout.decode('utf-8').split('\0') if x]
    result=[]
    excluded=[]
    for name in names:
        rel=Path(name)
        if any(part in SCOPE['excluded_directory_names'] for part in rel.parts):
            excluded.append(name);continue
        path=root/rel
        if path.is_symlink() or getattr(path,'is_junction',lambda:False)():
            raise RuntimeError('Source link requires explicit scope review: '+name)
        if path.is_file() and path.suffix.lower() in SCOPE['source_extensions']:result.append(name)
    if not result:raise RuntimeError('No first-party source was selected')
    return sorted(set(result)),excluded

def rule_integrity(tools):
    lock=json.loads((HERE/'tools.lock.json').read_text(encoding='utf-8'))['semgrep_rules']
    directory=tools/'community-rules'
    actual={p.relative_to(directory).as_posix() for p in directory.rglob('*.yaml')}|{p.relative_to(directory).as_posix() for p in directory.rglob('*.yml')}
    if actual!=set(lock['files']):raise RuntimeError('Cached rule set differs from pinned manifest')
    for relative,digest in lock['files'].items():
        if hashlib.sha256((directory/relative).read_bytes()).hexdigest()!=digest:raise RuntimeError('Cached rule hash mismatch: '+relative)
    return len(actual)

def clean_path(path,base):
    if not Path(path).is_absolute():return Path(path).as_posix().removeprefix('./')
    try:return Path(path).resolve().relative_to(base.resolve()).as_posix()
    except ValueError:return str(path).replace('\\','/')

def toolpaths(tools):
    scripts=tools/'tools-python'/('Scripts' if os.name=='nt' else 'bin')
    extension='.exe' if os.name=='nt' else ''
    node=os.environ.get('APGI_FREE_CHECKS_NODE') or shutil.which('node')
    return {'sast':tools/'opengrep'/('opengrep'+extension),'bandit':scripts/('bandit'+extension),'pip_audit':scripts/('pip-audit'+extension),'python':scripts/('python'+extension),'node':node or 'missing-node','eslint':tools/'tools-node/node_modules/eslint/bin/eslint.js','tsc':tools/'tools-node/node_modules/typescript/bin/tsc','gitleaks':tools/'gitleaks'/('gitleaks'+extension)}

def scanner_command(tools):
    return [toolpaths(tools)['sast']]

def sast(root,tools,out,env,paths=None):
    selected=paths or [p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p.suffix in SCOPE['source_extensions']]
    with tempfile.TemporaryDirectory(prefix='isms-html-source-') as directory:
        mapping,inventory,errors=extract_html_sources(root,[p for p in selected if p.endswith('.html')],Path(directory))
        return _sast(root,tools,out,env,selected,mapping,inventory,errors,Path(directory))


def _sast(root,tools,out,env,paths,mapping,html_inventory,html_errors,html_directory):
    count=rule_integrity(tools)
    selected=paths or [p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p.suffix in SCOPE['source_extensions']]
    syntax_errors=list(html_errors)
    for name in selected:
        if name.endswith('.py'):
            try:ast.parse((root/name).read_bytes(),filename=name)
            except (SyntaxError,ValueError) as exc:syntax_errors.append({'path':name,'line':getattr(exc,'lineno',None),'code':type(exc).__name__})
    js=[str(root/name) for name in selected if not name.endswith(('.py','.html'))]+list(mapping)
    aliases={clean_path(name,root):value for name,value in mapping.items()}
    def source_path(name):
        cleaned=clean_path(name,root)
        return aliases.get(cleaned,{}).get('path',cleaned)
    if js:
        syntax_input=out/'syntax-input-private.json';syntax_input.write_text(json.dumps(js),encoding='utf-8')
        sc,so,se=execute([toolpaths(tools)['node'],HERE/'syntax.cjs',syntax_input],root,env,120)
        syntax=parsed(so)
        if sc not in (0,1) or not isinstance(syntax,dict) or syntax.get('files')!=len(js):
            syntax_errors.append({'code':'Syntax checker failed'})
        else:
            syntax_errors.extend(dict(e,path=source_path(e['path'])) for e in syntax['errors'])
        syntax_input.unlink()
    args=[*scanner_command(tools),'scan','--strict','--error','--disable-nosem','--max-target-bytes=0','--timeout=20','--timeout-threshold=0','--json','--config',tools/'community-rules',root,*([html_directory] if mapping else [])]
    code,stdout,stderr=execute(args,root,env,600)
    body=parsed(stdout)
    valid=isinstance(body,dict) and isinstance(body.get('results'),list) and isinstance(body.get('errors'),list) and body.get('version')=='2.1.0'
    found=[]
    for r in body.get('results',[]) if valid else []:
        found.append({'path':source_path(r['path']),'line':r['start']['line'],'rule':r['check_id'],'severity':r['extra'].get('severity')})
    scanned=[clean_path(p,root) for p in body.get('paths',{}).get('scanned',[])] if valid else []
    errors=[{'type':e.get('type',[None])[0] if isinstance(e.get('type'),list) else e.get('type'),'code':e.get('code'),'path':source_path(e['path']) if e.get('path') else None} for e in body.get('errors',[]) if isinstance(e,dict)] if valid else []
    missing_inline=sorted(set(aliases)-set(scanned))
    covered_html={item['path'] for item in html_inventory
                  if not any(error.get('path')==item['path'] for error in html_errors)
                  and not any(aliases[name]['path']==item['path'] for name in missing_inline)}
    covered=(set(scanned)-set(aliases))|covered_html
    missing=sorted(set(paths)-covered)
    syntax_errors.extend({'path':aliases[name]['path'],'code':'Extracted executable context not scanned'} for name in missing_inline)
    skipped_rules=body.get('skipped_rules',[]) if valid else []
    skipped_count=len(skipped_rules) if isinstance(skipped_rules,list) else 1
    ignored=sum(bool(r.get('extra',{}).get('is_ignored')) for r in body.get('results',[])) if valid else 0
    # OpenGrep includes ignored matches in JSON but can exit zero. Our policy blocks
    # those matches too; other zero/findings contradictions remain errors.
    policy_code=1 if code==0 and found and ignored==len(found) else code
    row={'check':'sast','engine':'OpenGrep','engine_version':body.get('version') if valid else None,'status':status(policy_code,len(found),len(errors)+len(missing)+len(syntax_errors)+skipped_count,valid),'exit_code':code,'policy_exit_code':policy_code,'engine_ignored_matches_blocked':ignored,'findings':found,'errors':errors,'syntax_errors':syntax_errors,'rule_files':count,'skipped_rule_count':skipped_count,'scanned_files':len(scanned),'source_files_covered':len(set(paths)&covered),'html_documents':html_inventory,'extracted_executable_contexts':len(mapping),'unscanned_executable_contexts':len(missing_inline),'attribute_location':'containing HTML start tag','unscanned_expected_files':missing,'complete_expected_source':not missing and not syntax_errors and not errors and not skipped_count,'metadata_only_report':True}
    if not valid:row['diagnostic']='No valid complete OpenGrep JSON report; scanner output withheld from distributable report.'
    return row

def bandit(root,tools,out,env,paths=None):
    report=out/'bandit-private.json'
    targets=[root/p for p in paths if p.endswith('.py')] if paths else ['-r',root]
    # Bandit's default substring exclusion '.git' also excludes '.github'. Our exact
    # tracked-source inventory already excludes .git/dependencies, so override it.
    code,stdout,stderr=execute([toolpaths(tools)['bandit'],*targets,'--exclude','','-f','json','-o',report,'--ignore-nosec'],root,env)
    body=parsed(report.read_text(encoding='utf-8')) if report.exists() else None
    valid=isinstance(body,dict) and isinstance(body.get('results'),list) and isinstance(body.get('errors'),list)
    found=[{'path':clean_path(r['filename'],root),'line':r['line_number'],'rule':r['test_id'],'severity':r['issue_severity'],'confidence':r['issue_confidence']} for r in body.get('results',[])] if valid else []
    metrics=body.get('metrics',{}) if valid else {}
    scanned={clean_path(p,root) for p in metrics if p!='_totals'}
    missing=sorted({p for p in paths or [] if p.endswith('.py')}-scanned)
    row={'check':'bandit','status':status(code,len(found),len(body.get('errors',[]))+len(missing) if valid else 1,valid),'exit_code':code,'findings':found,'scanned_files':len(scanned),'unscanned_expected_files':missing,'errors_count':len(body.get('errors',[])) if valid else 1}
    if report.exists():report.unlink()  # Raw scanner output can include source lines; publish metadata only.
    return row

def eslint(root,tools,out,env,paths=None):
    t=toolpaths(tools)
    code,stdout,stderr=execute([t['node'],t['eslint'],'--no-config-lookup','--config',HERE/'eslint.config.cjs','--format','json','--max-warnings','0','--no-inline-config',root],root,env,300)
    body=parsed(stdout)
    valid=isinstance(body,list) and bool(body)
    found=[]
    for file in body if valid else []:
        for m in file.get('messages',[]):
            found.append({'path':clean_path(file['filePath'],root),'line':m.get('line'),'rule':m.get('ruleId') or 'parse-error','severity':m.get('severity')})
    scanned={clean_path(f['filePath'],root) for f in body} if valid else set()
    expected={p for p in paths or [] if not p.endswith(('.py','.html'))}
    missing=sorted(expected-scanned)
    return {'check':'eslint','status':status(code,len(found),len(missing),valid),'exit_code':code,'findings':found,'scanned_files':len(scanned),'unscanned_expected_files':missing}

def typecheck(root,tools,out,env,projects=None):
    rows=[];t=toolpaths(tools)
    for name in projects or SCOPE['typecheck_projects']:
        if not (root/name).is_file():
            rows.append({'project':name,'status':'ERROR','error':'Missing declared TypeScript project'});continue
        code,stdout,stderr=execute([t['node'],t['tsc'],'--noEmit','--pretty','false','--project',root/name],root,env,180)
        # Keep only diagnostic locations/codes, not echoed source or literal values.
        diagnostics=[]
        for line in (stdout+'\n'+stderr).splitlines():
            match=re.search(r'^(.*?)\((\d+),(\d+)\): error (TS\d+):',line)
            general=re.match(r'^error (TS\d+):',line)
            if match:diagnostics.append({'path':match[1].replace('\\','/'),'line':int(match[2]),'column':int(match[3]),'code':match[4]})
            elif general:diagnostics.append({'code':general[1]})
        # tsc has several nonzero diagnostic exit codes, distinct from a missing tool/timeout.
        state='ERROR' if code==125 or (code!=0 and not diagnostics) else 'FINDINGS' if diagnostics else 'PASS'
        rows.append({'project':name,'status':state,'exit_code':code,'diagnostics':diagnostics})
    return {'check':'typescript','status':aggregate(rows),'projects':rows,'diagnostic_count':sum(len(r.get('diagnostics',[])) for r in rows)}

def secrets(root,tools,out,env,mode='git'):
    report=out/'gitleaks-private.json'
    # Gitleaks always reads source/.gitleaksignore, even with an explicit
    # external --gitleaks-ignore-path. Refuse that unsupported baseline instead
    # of allowing a repository file to turn a real finding into PASS.
    ignore=root/'.gitleaksignore'
    if ignore.exists() or ignore.is_symlink():
        return {'check':'gitleaks','status':'ERROR','exit_code':None,'findings':[],
                'mode':mode,'redacted':True,'error':'Repository .gitleaksignore requires explicit scope review; suppression is not permitted'}
    # A repository .gitleaks.toml is not scanner policy. Extend only the default
    # rules embedded in the pinned binary and ignore inline allow comments.
    with tempfile.TemporaryDirectory(prefix='isms-gitleaks-policy-') as directory:
        policy=Path(directory)/'default.toml'
        policy.write_text('[extend]\nuseDefault=true\n',encoding='utf-8')
        args=[toolpaths(tools)['gitleaks'],mode,'--config',policy,'--ignore-gitleaks-allow',
              '--no-banner','--redact=100','--exit-code=1','--report-format=json','--report-path',report]
        if mode=='git':args+=['--log-opts=--all']
        args+=[root]
        code,stdout,stderr=execute(args,root,env,600)
    body=parsed(report.read_text(encoding='utf-8')) if report.exists() else None
    valid=isinstance(body,list)
    found=[{'path':r['File'],'line':r['StartLine'],'rule':r['RuleID'],'commit':r.get('Commit'),'fingerprint':r.get('Fingerprint')} for r in body] if valid else []
    row={'check':'gitleaks','status':status(code,len(found),valid=valid),'exit_code':code,'findings':found,'mode':mode,'redacted':True,'configuration':'pinned-tool-default-rules','inline_allow_comments':'ignored','repository_suppressions':'not permitted'}
    if mode=='git':
        _,shallow,_=execute(['git','rev-parse','--is-shallow-repository'],root,env)
        row['shallow_history']=shallow.strip()!='false'
        if row['shallow_history']:row['status']='ERROR';row['error']='Full-history secret scan requires an unshallow checkout'
    if report.exists():report.unlink()
    return row

def python_graph(rows):
    if not isinstance(rows,list) or not rows:return None
    graph=[];names=set()
    for item in rows:
        if not isinstance(item,dict):return None
        name,version=item.get('name'),item.get('version')
        if not isinstance(name,str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,199}',name):return None
        if not isinstance(version,str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9.!+_-]{0,199}',version):return None
        name=re.sub(r'[-_.]+','-',name).lower()
        if name in names:return None
        names.add(name);graph.append({'name':name,'version':version})
    return sorted(graph,key=lambda item:item['name'])


def node_audit_schema(body,pnpm):
    if not isinstance(body,dict) or 'error' in body:return False
    metadata=body.get('metadata')
    counts=metadata.get('vulnerabilities') if isinstance(metadata,dict) else None
    levels=('info','low','moderate','high','critical')
    if not isinstance(counts,dict) or any(type(counts.get(k)) is not int or counts[k]<0 for k in levels):return False
    total=sum(counts[k] for k in levels)
    if 'total' in counts and (type(counts['total']) is not int or counts['total']!=total):return False
    if pnpm:
        details=body.get('advisories')
        if not isinstance(body.get('actions'),list) or not isinstance(body.get('muted'),list) or body['muted']:return False
    else:
        details=body.get('vulnerabilities')
        if type(body.get('auditReportVersion')) is not int or body['auditReportVersion']!=2:return False
    if not isinstance(details,dict) or bool(details)!=bool(total):return False
    return all(isinstance(row,dict) and row.get('severity') in levels for row in details.values())


def python_audit_schema(body):
    if not isinstance(body,dict) or not isinstance(body.get('fixes'),list) or body['fixes']:return False
    dependencies=body.get('dependencies')
    if not isinstance(dependencies,list) or not dependencies:return False
    for dep in dependencies:
        if not isinstance(dep,dict) or not isinstance(dep.get('vulns'),list):return False
        for vuln in dep['vulns']:
            if not isinstance(vuln,dict) or not isinstance(vuln.get('id'),str) or not vuln['id']:return False
            versions=vuln.get('fix_versions')
            if not isinstance(versions,list) or any(not isinstance(v,str) for v in versions):return False
    return True


def dependencies(root,tools,out,env):
    rows=[]
    npm=shutil.which('npm.cmd' if os.name=='nt' else 'npm')
    pnpm=shutil.which('pnpm.cmd' if os.name=='nt' else 'pnpm')
    for name in SCOPE['node_lockfiles']:
        lock=root/name
        if not lock.is_file():rows.append({'input':name,'status':'ERROR','error':'Missing declared lockfile'});continue
        if lock.name=='pnpm-lock.yaml':
            args=[pnpm or 'missing-pnpm','audit','--json'];cwd=root
        else:
            args=[npm or 'missing-npm','audit','--package-lock-only','--ignore-scripts','--json'];cwd=lock.parent
        code,stdout,stderr=execute(args,cwd,env,180)
        body=parsed(stdout)
        valid=node_audit_schema(body,lock.name=='pnpm-lock.yaml')
        counts=body['metadata']['vulnerabilities'] if valid else None
        total=counts.get('total',sum(v for k,v in counts.items() if isinstance(v,int))) if valid else 0
        details=[]
        vulnerabilities=body.get('vulnerabilities',{}) if valid else {}
        for package,item in vulnerabilities.items():
            details.append({'package':package,'severity':item.get('severity'),'direct':item.get('isDirect'),'fix_available':bool(item.get('fixAvailable'))})
        if valid and not details:
            for item in body.get('advisories',{}).values():details.append({'package':item.get('module_name'),'severity':item.get('severity'),'id':item.get('id')})
        rows.append({'input':name,'status':status(code,total,valid=valid),'exit_code':code,'counts':counts,'packages':details})
    for name in SCOPE['python_requirements']:
        req=root/name
        resolution=out/(hashlib.sha256(name.encode()).hexdigest()[:10]+'-resolution-private.json')
        # Resolve wheels without installing/executing source distributions. These inputs are ranged,
        # so this measures a fresh possible installation, not undisclosed deployed versions.
        code,stdout,stderr=execute([toolpaths(tools)['python'],'-m','pip','install','--dry-run','--ignore-installed','--only-binary=:all:','--report',resolution,'-r',req,'--disable-pip-version-check'],root,env,240)
        body=parsed(resolution.read_text(encoding='utf-8')) if resolution.exists() else None
        graph=python_graph([item.get('metadata') if isinstance(item,dict) else None for item in body['install']]) if isinstance(body,dict) and isinstance(body.get('install'),list) else None
        valid=code==0 and graph is not None
        if not valid:
            rows.append({'input':name,'status':'ERROR','error':'Declared Python requirements could not be completely resolved as wheels; no clean audit claimed','exit_code':code});continue
        resolved=out/(resolution.stem+'.txt')
        packages=[f"{item['name']}=={item['version']}" for item in graph]
        graph_hash=hashlib.sha256(json.dumps(graph,sort_keys=True,separators=(',',':')).encode()).hexdigest()
        resolved.write_text('\n'.join(packages)+'\n',encoding='utf-8')
        code,stdout,stderr=execute([toolpaths(tools)['pip_audit'],'--disable-pip','--no-deps','--progress-spinner','off','--format','json','-r',resolved],root,env,240)
        audited=parsed(stdout)
        audited_graph=python_graph(audited.get('dependencies')) if isinstance(audited,dict) else None
        valid=python_audit_schema(audited) and audited_graph==graph
        findings=[];skipped=[]
        for dep in audited.get('dependencies',[]) if valid else []:
            if 'skip_reason' in dep:skipped.append(dep['name'])
            for vuln in dep.get('vulns',[]):findings.append({'package':dep['name'],'version':dep.get('version'),'id':vuln['id'],'fix_versions':vuln.get('fix_versions',[])})
        rows.append({'input':name,'status':status(code,len(findings),len(skipped),valid),'exit_code':code,'resolution':'Fresh wheel resolution of declared ranges; deployed Python versions not attested','resolved_packages':len(packages),'resolved_graph':graph,'resolved_graph_sha256':graph_hash,'audited_graph':audited_graph,'complete_resolved_graph_audited':valid and not skipped,'findings':findings,'unscanned_packages':skipped})
        resolution.unlink();resolved.unlink()
    return {'check':'dependencies','status':aggregate(rows),'inputs':rows,'advisory_network_required':True,'auto_fixes':False}

def functional(root,tools,out,env):
    executable=root/'node_modules/vitest/vitest.mjs'
    if not executable.is_file():return {'check':'functional','status':'ERROR','error':'Install the application frozen lockfile before running its existing tests'}
    private=out/'vitest-private.json'
    guarded=dict(env,NODE_OPTIONS='--require '+str(HERE/'network-guard.cjs'),VITE_LIVE_DEPLOYMENT_URL='')
    code,stdout,stderr=execute([toolpaths(tools)['node'],executable,'run','--config',root/'vitest.config.ts','--maxWorkers','2','--reporter=json','--outputFile',private],root,guarded,600)
    body=parsed(private.read_text(encoding='utf-8')) if private.exists() else None
    valid=isinstance(body,dict) and isinstance(body.get('testResults'),list)
    row={'check':'functional','status':'ERROR','exit_code':code,'external_node_network_blocked':True,'provider_credentials_supplied':False,'scope':'Existing root Vitest configuration, not every application test configuration or browser journey'}
    if valid:
        row.update(total=body.get('numTotalTests'),passed=body.get('numPassedTests'),failed=body.get('numFailedTests'),pending=body.get('numPendingTests'),todo=body.get('numTodoTests',0),test_files=[{'path':clean_path(r['name'],root),'status':r['status'],'collected':len(r.get('assertionResults',[])),'failed_assertions':sum(a.get('status')=='failed' for a in r.get('assertionResults',[]))} for r in body['testResults']])
        failures=[str(message) for r in body['testResults'] for assertion in r.get('assertionResults',[]) for message in assertion.get('failureMessages',[])]
        row['offline_network_failure_messages']=sum('APGI_OFFLINE_TEST' in message or 'External network disabled' in message for message in failures)
        row['reported_counter_gap']=body.get('numTotalTests',0)-sum(body.get(k,0) for k in ('numPassedTests','numFailedTests','numPendingTests','numTodoTests'))
        row['collected_assertions']=sum(len(r.get('assertionResults',[])) for r in body['testResults'])
        row['uncollected_failed_files']=[clean_path(r['name'],root) for r in body['testResults'] if r.get('status')=='failed' and not r.get('assertionResults')]
        if code in (0,1) and body.get('numTotalTests',0)>0:
            row['status']='FINDINGS' if body.get('numFailedTests') or body.get('numPendingTests') or body.get('numTodoTests') or code else 'PASS'
            if row['reported_counter_gap']:row['status']='ERROR'
            if row['collected_assertions']!=body['numTotalTests']:row['status']='ERROR'
            if row['uncollected_failed_files']:row['status']='ERROR'
    if private.exists():private.unlink()
    return row

def run(root,tools,out,suite):
    out.mkdir(parents=True,exist_ok=True)
    env=environment(tools)
    names,excluded=tracked(root)
    rows=[]
    from env_credentials import scan as credential_examples
    with tempfile.TemporaryDirectory(prefix='isms-free-source-',dir=out) as temporary:
        snapshot=Path(temporary)
        (snapshot/'.semgrepignore').write_text('',encoding='utf-8')
        for name in names:
            dest=snapshot/name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(root/name,dest)
        selected={'all','security'}
        calls=[]
        if suite in selected:calls+=[('sast',lambda:sast(snapshot,tools,out,env,names)),('bandit',lambda:bandit(snapshot,tools,out,env,names)),('gitleaks',lambda:secrets(root,tools,out,env)),('credential_examples',lambda:credential_examples(root))]
        if suite in ('all','quality','lint'):calls+=[('eslint',lambda:eslint(snapshot,tools,out,env,names))]
        if suite in ('all','quality','types'):calls+=[('typescript',lambda:typecheck(root,tools,out,env))]
        if suite in ('all','dependencies'):calls+=[('dependencies',lambda:dependencies(root,tools,out,env))]
        if suite in ('all','functional'):calls+=[('functional',lambda:functional(root,tools,out,env))]
        for name,call in calls:
            try:row=call()
            except Exception as exc:row={'check':name,'status':'ERROR','error_type':type(exc).__name__,'diagnostic':str(exc) if isinstance(exc,RuntimeError) else 'Unexpected tool/report error; no PASS claimed'}
            rows.append(row)
            (out/(name+'.json')).write_text(json.dumps(row,indent=2)+'\n',encoding='utf-8')
            print(name+': '+row['status'],flush=True)
    digest=hashlib.sha256()
    for name in names:digest.update(name.encode()+b'\0'+hashlib.sha256((root/name).read_bytes()).digest())
    commit=subprocess.check_output(['git','-C',str(root),'rev-parse','HEAD']).decode().strip()
    report={'issued_at_utc':datetime.now(timezone.utc).isoformat(),'status':aggregate(rows),'git_head':commit,'source_fingerprint':digest.hexdigest(),'source_files':len(names),'source_extensions':dict(Counter(Path(n).suffix for n in names)),'excluded_tracked_paths':len(excluded),'scope':SCOPE,'checks':rows,'settings_changed':False,'independent_assurance':False,'raw_secret_or_source_lines_published':False}
    (out/'summary.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    return 2 if report['status']=='ERROR' else 1 if report['status']=='FINDINGS' else 0

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=ROOT)
    p.add_argument('--tools',type=Path,default=os.environ.get('APGI_FREE_CHECKS_TOOLS',str(Path.home()/'Codex-Work/isms-free-checks-tools-v2')))
    p.add_argument('--output',type=Path,default=os.environ.get('APGI_FREE_CHECKS_OUTPUT',str(Path.home()/'Codex-Work/isms-free-checks-results'/datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S'))))
    p.add_argument('--suite',choices=['all','security','quality','lint','types','dependencies','functional'],default='all')
    a=p.parse_args()
    if not a.tools:p.error('--tools or APGI_FREE_CHECKS_TOOLS is required')
    tools=a.tools.resolve();out=a.output.resolve();root=a.root.resolve()
    if out==root or root in out.parents:p.error('Output must be outside the source checkout')
    sys.dont_write_bytecode=True
    sys.path.insert(0,str(HERE))
    from install import external
    external(tools);external(out)
    return run(root,tools,out,a.suite)

if __name__=='__main__':raise SystemExit(main())
