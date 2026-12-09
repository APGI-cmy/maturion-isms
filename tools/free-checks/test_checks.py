"""Real positive/negative tool tests. Fixtures are synthetic, outside the checkout."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import sys
sys.dont_write_bytecode=True

sys.path.insert(0,str(Path(__file__).resolve().parent))
SPEC=importlib.util.spec_from_file_location('free_checks',Path(__file__).with_name('run.py'))
check=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(check)
TOOLS=Path(os.environ['APGI_FREE_CHECKS_TOOLS']).resolve()

# Fixed invalid token used only in temporary scanner fixtures, never a provider key.
SYNTHETIC_SECRET='ghp_'+'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cD0fG3hJ6'

class FreeChecks(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix='free-check-fixture-',dir=TOOLS)
        self.addCleanup(self.temp.cleanup)
        self.base=Path(self.temp.name);self.source=self.base/'source';self.source.mkdir()
        self.output=self.base/'output';self.output.mkdir()
        self.env=check.environment(TOOLS)
        (self.source/'.semgrepignore').write_text('',encoding='utf-8')

    def file(self,name,content):
        p=self.source/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(content,encoding='utf-8');return p

    def test_clean_js_ts_python_pass_real_security_tools(self):
        self.file('good.js','export function add(a,b) { return a + b; }\n')
        self.file('good.ts','export const enabled: boolean = true;\n')
        self.file('good.py','def add(a: int, b: int) -> int:\n    return a + b\n')
        paths=['good.js','good.ts','good.py']
        self.assertEqual(check.sast(self.source,TOOLS,self.output,self.env,paths)['status'],'PASS')
        self.assertEqual(check.bandit(self.source,TOOLS,self.output,self.env,paths)['status'],'PASS')
        self.assertEqual(check.eslint(self.source,TOOLS,self.output,self.env,paths)['status'],'PASS')

    def test_js_and_python_injection_fixtures_are_detected(self):
        self.file('bad.js','export function unsafe(userInput) { return eval(userInput); }\n')
        self.file('bad.py','import subprocess\ndef unsafe(user_input):\n    subprocess.run(user_input, shell=True)\n')
        row=check.sast(self.source,TOOLS,self.output,self.env,['bad.js','bad.py'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertTrue(any(x['path']=='bad.js' and x['rule'].endswith('eval-detected') for x in row['findings']),row)
        row=check.bandit(self.source,TOOLS,self.output,self.env,['bad.py'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertTrue(any(x['rule']=='B602' for x in row['findings']))

    def test_inline_sast_ignore_cannot_hide_injection(self):
        self.file('bad.js','export function unsafe(input) { return eval(input); } // nosemgrep\n')
        row=check.sast(self.source,TOOLS,self.output,self.env,['bad.js'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertTrue(any(r['rule'].endswith('eval-detected') for r in row['findings']),row)

    def test_lint_rejects_undefined_symbol(self):
        self.file('bad.js','export const value = neverDefined;\n')
        row=check.eslint(self.source,TOOLS,self.output,self.env,['bad.js'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertTrue(any(x['rule']=='no-undef' for x in row['findings']))

    def test_python_inside_github_is_not_silently_excluded(self):
        self.file('.github/scripts/check.py','import subprocess\ndef unsafe(command):\n    subprocess.run(command, shell=True)\n')
        row=check.bandit(self.source,TOOLS,self.output,self.env,['.github/scripts/check.py'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertEqual(row['unscanned_expected_files'],[])
        self.assertTrue(row['scanned_files']>0)

    def test_real_typecheck_pass_and_failure(self):
        self.file('tsconfig.json',json.dumps({'compilerOptions':{'strict':True,'types':[]},'include':['sample.ts']}))
        self.file('sample.ts','export const value: number = 42;\n')
        self.assertEqual(check.typecheck(self.source,TOOLS,self.output,self.env,['tsconfig.json'])['status'],'PASS')
        self.file('sample.ts','export const value: number = "incorrect";\n')
        row=check.typecheck(self.source,TOOLS,self.output,self.env,['tsconfig.json'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertEqual(row['projects'][0]['diagnostics'][0]['code'],'TS2322')

    def test_secret_detection_redaction_and_deleted_history(self):
        # Fixed, deliberately invalid scanner fixture, never a provider credential.
        # Writing it into temporary Git history is the behavior under test (CodeQL alert 28).
        secret=SYNTHETIC_SECRET
        self.file('config.txt','token='+secret+'\n')
        row=check.secrets(self.source,TOOLS,self.output,self.env,'dir')
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertNotIn(secret,json.dumps(row))
        subprocess.run(['git','init','-q',str(self.source)],check=True,capture_output=True)
        subprocess.run(['git','-C',str(self.source),'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','add','.'],check=True,capture_output=True)
        for message in ('add synthetic fixture','remove synthetic fixture'):
            if message.startswith('remove'):
                (self.source/'config.txt').unlink()
                subprocess.run(['git','-C',str(self.source),'add','-u'],check=True,capture_output=True)
            subprocess.run(['git','-C',str(self.source),'-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm',message],check=True,capture_output=True)
        row=check.secrets(self.source,TOOLS,self.output,self.env,'git')
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertFalse(row['shallow_history'])
        self.assertNotIn(secret,json.dumps(row))

    def test_repository_gitleaks_configuration_cannot_suppress_findings(self):
        self.file('config.txt', 'token='+SYNTHETIC_SECRET+'\n')
        self.file('.gitleaks.toml', '[extend]\nuseDefault=true\n[[allowlists]]\npaths=[".*"]\n')
        row=check.secrets(self.source,TOOLS,self.output,self.env,'dir')
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertNotIn(SYNTHETIC_SECRET,json.dumps(row))

    def test_inline_gitleaks_allow_cannot_suppress_findings(self):
        self.file('config.txt', 'token='+SYNTHETIC_SECRET+' # gitleaks:allow\n')
        row=check.secrets(self.source,TOOLS,self.output,self.env,'dir')
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertNotIn(SYNTHETIC_SECRET,json.dumps(row))

    def test_root_gitleaksignore_cannot_report_pass(self):
        self.file('config.txt', 'token='+SYNTHETIC_SECRET+'\n')
        first=check.secrets(self.source,TOOLS,self.output,self.env,'dir')
        self.assertEqual(first['status'],'FINDINGS',first)
        self.file('.gitleaksignore',first['findings'][0]['fingerprint']+'\n')
        for content in [first['findings'][0]['fingerprint']+'\n','']:
            self.file('.gitleaksignore',content)
            row=check.secrets(self.source,TOOLS,self.output,self.env,'dir')
            self.assertEqual(row['status'],'ERROR',row)
            self.assertNotIn(SYNTHETIC_SECRET,json.dumps(row))
        (self.source/'.gitleaksignore').unlink()
        self.assertEqual(check.secrets(self.source,TOOLS,self.output,self.env,'dir')['status'],'FINDINGS')

    def test_clean_secret_fixture(self):
        self.file('settings.txt','display_name=example\n')
        self.assertEqual(check.secrets(self.source,TOOLS,self.output,self.env,'dir')['status'],'PASS')

    def test_missing_scanner_is_error(self):
        row=check.secrets(self.source,self.base/'no-tools',self.output,self.env,'dir')
        self.assertEqual(row['status'],'ERROR')

    def test_cache_tampering_is_rejected_before_scan(self):
        fake=self.base/'bad-cache';(fake/'community-rules').mkdir(parents=True)
        (fake/'community-rules/unpinned.yaml').write_text('rules: []\n',encoding='utf-8')
        with self.assertRaises(RuntimeError):check.rule_integrity(fake)

    def test_invalid_actual_sast_configuration_is_error(self):
        config=self.base/'invalid.yaml';config.write_text('rules: [not-a-rule]\n',encoding='utf-8')
        self.file('good.py','value = 1\n')
        code,stdout,stderr=check.execute([*check.scanner_command(TOOLS),'scan','--json','--strict','--config',config,self.source],self.source,self.env,120)
        body=check.parsed(stdout)
        self.assertNotEqual(code,0)
        self.assertEqual(check.status(code,len(body.get('results',[])) if body else 0,len(body.get('errors',[])) if body else 1,valid=bool(body)),'ERROR')

    def test_sast_parser_failure_cannot_report_pass(self):
        self.file('bad.py','def broken(:\n    pass\n')
        row=check.sast(self.source,TOOLS,self.output,self.env,['bad.py'])
        self.assertEqual(row['status'],'ERROR',row)

    def test_actual_timeout_cannot_report_pass(self):
        code,stdout,stderr=check.execute([check.toolpaths(TOOLS)['python'],'-c','import time; time.sleep(5)'],self.source,self.env,0.1)
        self.assertEqual(code,125)
        self.assertEqual(check.status(code,0),'ERROR')

    def test_advisory_service_failure_cannot_report_pass(self):
        self.file('package.json','{"name":"fixture","version":"1.0.0"}\n')
        self.file('package-lock.json',json.dumps({'name':'fixture','version':'1.0.0','lockfileVersion':3,'packages':{'':{'name':'fixture','version':'1.0.0','dependencies':{'lodash':'4.17.11'}},'node_modules/lodash':{'version':'4.17.11','resolved':'https://registry.npmjs.org/lodash/-/lodash-4.17.11.tgz'}}}))
        env=dict(self.env,npm_config_registry='http://127.0.0.1:1',npm_config_fetch_retries='0',npm_config_fetch_timeout='1000')
        with patch.dict(check.SCOPE,{'node_lockfiles':['package-lock.json'],'python_requirements':[]}):
            row=check.dependencies(self.source,TOOLS,self.output,env)
        self.assertEqual(row['status'],'ERROR',row)

    def test_contradictory_empty_or_incomplete_results_fail_closed(self):
        for args in ((0,1),(1,0),(0,0,1),(2,0),(125,0)):
            self.assertEqual(check.status(*args),'ERROR')
        self.assertEqual(check.aggregate([]),'ERROR')
        self.assertEqual(check.aggregate([{'status':'PASS'},{'status':'ERROR'}]),'ERROR')
        self.assertEqual(check.aggregate([{'status':'PASS'},{'status':'FINDINGS'}]),'FINDINGS')

    def test_functional_todo_empty_and_incomplete_counters_cannot_pass(self):
        self.file('node_modules/vitest/vitest.mjs','// synthetic existence fixture; never executed\n')
        body={'numTotalTests':2,'numPassedTests':1,'numFailedTests':0,'numPendingTests':0,'numTodoTests':1,'testResults':[{'name':str(self.source/'sample.test.ts'),'status':'passed','assertionResults':[{'status':'passed'},{'status':'todo'}]}]}
        def fake_execution(*args,**kwargs):
            (self.output/'vitest-private.json').write_text(json.dumps(body),encoding='utf-8')
            return 0,'',''
        with patch.object(check,'execute',side_effect=fake_execution):
            self.assertEqual(check.functional(self.source,TOOLS,self.output,self.env)['status'],'FINDINGS')
            body['numTodoTests']=0
            self.assertEqual(check.functional(self.source,TOOLS,self.output,self.env)['status'],'ERROR')
            body.update(numTotalTests=0,numPassedTests=0)
            self.assertEqual(check.functional(self.source,TOOLS,self.output,self.env)['status'],'ERROR')

    def test_html_script_handler_and_url_are_scanned_with_original_locations(self):
        for html in [
            '<h1>Fixture</h1>\n<script>\nfunction unsafe(input){return eval(input)}\n</script>',
            '<h1>Fixture</h1>\n<button onclick="return eval(event.value)">Go</button>',
            '<h1>Fixture</h1>\n<a href="javascript:eval(location.hash)">Go</a>',
        ]:
            self.file('bad.html',html)
            row=check.sast(self.source,TOOLS,self.output,self.env,['bad.html'])
            self.assertEqual(row['status'],'FINDINGS',row)
            self.assertEqual(row['unscanned_expected_files'],[])
            self.assertEqual(row['extracted_executable_contexts'],1)
            self.assertTrue(any(f['path']=='bad.html' and f['line']>=2 and f['rule'].endswith('eval-detected') for f in row['findings']),row)

    def test_html_inert_and_external_scripts_are_not_executed_as_inline_code(self):
        self.file('clean.html','<script type="application/json">not JavaScript</script><script src="/selected-elsewhere.js">not executed</script><script type="module">export const safe = 1;</script>')
        row=check.sast(self.source,TOOLS,self.output,self.env,['clean.html'])
        self.assertEqual(row['status'],'PASS',row)
        self.assertEqual(row['html_documents'][0]['external_scripts'],1)
        self.assertEqual(row['html_documents'][0]['inert_scripts'],1)
        self.assertEqual(row['extracted_executable_contexts'],1)

    def test_html_unsupported_or_invalid_executable_contexts_fail_closed(self):
        for html in ['<iframe srcdoc="&lt;script>eval(x)&lt;/script>"></iframe>',
                     '<iframe src="data:text/html,anything"></iframe>',
                     '<script>function broken( {</script>', '<script>eval(x)',
                     '<script src="data:text/javascript,eval(location.hash)"></script>',
                     '<iframe src="data:image/svg+xml,embedded-script"></iframe>',
                     '<iframe src="data: text/html,embedded-script"></iframe>',
                     '<iframe src="data:;base64,ZmFrZQ=="></iframe>']:
            self.file('bad.html',html)
            row=check.sast(self.source,TOOLS,self.output,self.env,['bad.html'])
            self.assertEqual(row['status'],'ERROR',row)

    def test_html_extracted_context_coverage_cannot_be_replaced_by_raw_html_coverage(self):
        self.file('bad.html','<script>function unsafe(input){return eval(input)}</script>')
        real=check.execute
        def omitted(argv,*args,**kwargs):
            code,stdout,stderr=real(argv,*args,**kwargs)
            if str(argv[0])==str(check.toolpaths(TOOLS)['sast']):
                body=json.loads(stdout);body['paths']['scanned']=[str(self.source/'bad.html')]
                return code,json.dumps(body),stderr
            return code,stdout,stderr
        with patch.object(check,'execute',side_effect=omitted):
            row=check.sast(self.source,TOOLS,self.output,self.env,['bad.html'])
        self.assertEqual(row['status'],'ERROR',row)
        self.assertEqual(row['unscanned_executable_contexts'],1)

    def test_python_audit_requires_and_retains_exact_resolved_package_graph(self):
        self.file('requirements.txt','alpha==1.2\nBeta_Package==2.0\n')
        expected=[{'name':'alpha','version':'1.2'},{'name':'beta-package','version':'2.0'}]
        audited={'dependencies':[dict(row,vulns=[]) for row in expected],'fixes':[]}
        def fake_execution(argv,*args,**kwargs):
            if '--report' in argv:
                Path(argv[argv.index('--report')+1]).write_text(json.dumps({'install':[{'metadata':row,'download_info':{'url':'https://private.invalid/not-for-export'}} for row in expected]}),encoding='utf-8')
                return 0,'',''
            return 0,json.dumps(audited),''
        with patch.dict(check.SCOPE,{'node_lockfiles':[],'python_requirements':['requirements.txt']}), patch.object(check,'execute',side_effect=fake_execution):
            row=check.dependencies(self.source,TOOLS,self.output,self.env)
            self.assertEqual(row['status'],'PASS',row)
            result=row['inputs'][0]
            self.assertEqual(result['resolved_graph'],expected)
            self.assertEqual(len(result['resolved_graph_sha256']),64)
            self.assertTrue(result['complete_resolved_graph_audited'])
            self.assertNotIn('private.invalid',json.dumps(row))
            for dependencies in [[],[dict(expected[0],vulns=[])],
                                 [dict(expected[0],vulns=[])]*2,
                                 [dict(expected[0],version='9.9',vulns=[]),dict(expected[1],vulns=[])],
                                 [dict(expected[0],skip_reason='fixture',vulns=[]),dict(expected[1],vulns=[])],
                                 [{'name':'alpha','vulns':[]}], [None], [dict(row) for row in expected]]:
                audited['dependencies']=dependencies
                self.assertEqual(check.dependencies(self.source,TOOLS,self.output,self.env)['status'],'ERROR')

    def test_node_audit_rejects_malformed_or_inconsistent_clean_reports(self):
        self.file('package-lock.json','{}')
        counts=dict(info=0,low=0,moderate=0,high=0,critical=0,total=0)
        supported={'auditReportVersion':2,'vulnerabilities':{},'metadata':{'vulnerabilities':counts}}
        body=dict(supported)
        def fake_execution(*args,**kwargs):return 0,json.dumps(body),''
        with patch.dict(check.SCOPE,{'node_lockfiles':['package-lock.json'],'python_requirements':[]}), patch.object(check,'execute',side_effect=fake_execution):
            self.assertEqual(check.dependencies(self.source,TOOLS,self.output,self.env)['status'],'PASS')
            for bad in [ {'metadata':{'vulnerabilities':{}}},
                         dict(supported,metadata={'vulnerabilities':dict(counts,high=-1)}),
                         dict(supported,metadata={'vulnerabilities':dict(counts,high=True)}),
                         dict(supported,metadata={'vulnerabilities':dict(counts,total=1)}),
                         dict(supported,auditReportVersion=99),
                         dict(supported,vulnerabilities={'fixture':{'severity':'high'}}) ]:
                body=bad
                self.assertEqual(check.dependencies(self.source,TOOLS,self.output,self.env)['status'],'ERROR')

    def test_pnpm_audit_accepts_supported_zero_report_and_rejects_muted_advisories(self):
        self.file('pnpm-lock.yaml','lockfileVersion: 9.0')
        counts=dict(info=0,low=0,moderate=0,high=0,critical=0)
        body={'actions':[],'advisories':{},'muted':[],'metadata':{'vulnerabilities':counts}}
        def fake_execution(*args,**kwargs):return 0,json.dumps(body),''
        with patch.dict(check.SCOPE,{'node_lockfiles':['pnpm-lock.yaml'],'python_requirements':[]}), patch.object(check,'execute',side_effect=fake_execution):
            self.assertEqual(check.dependencies(self.source,TOOLS,self.output,self.env)['status'],'PASS')
            body['muted']=['synthetic-advisory-id']
            self.assertEqual(check.dependencies(self.source,TOOLS,self.output,self.env)['status'],'ERROR')
            body['muted']=[];body['actions']=None
            self.assertEqual(check.dependencies(self.source,TOOLS,self.output,self.env)['status'],'ERROR')

    def test_provider_credentials_are_not_inherited(self):
        with patch.object(check.os,'environ',{'SYSTEMROOT':'C:/Windows','OPENAI_API_KEY':'synthetic-secret','SEMGREP_APP_TOKEN':'synthetic-secret','GITHUB_TOKEN':'synthetic-secret'}):
            env=check.environment(TOOLS)
        self.assertIn('SYSTEMROOT',env)
        self.assertNotIn('OPENAI_API_KEY',env)
        self.assertNotIn('SEMGREP_APP_TOKEN',env)
        self.assertNotIn('GITHUB_TOKEN',env)

    def test_failed_collection_cannot_hide_behind_passing_counters(self):
        self.file('node_modules/vitest/vitest.mjs','// synthetic existence fixture; never executed\n')
        body={'numTotalTests':1,'numPassedTests':1,'numFailedTests':0,'numPendingTests':0,'numTodoTests':0,'testResults':[{'name':str(self.source/'failed.test.ts'),'status':'failed','assertionResults':[]}]}
        def fake_execution(*args,**kwargs):
            (self.output/'vitest-private.json').write_text(json.dumps(body),encoding='utf-8')
            return 1,'',''
        with patch.object(check,'execute',side_effect=fake_execution):
            row=check.functional(self.source,TOOLS,self.output,self.env)
        self.assertEqual(row['status'],'ERROR')
        self.assertEqual(row['uncollected_failed_files'],['failed.test.ts'])

    def test_public_anon_keys_and_private_placeholders_are_valid_examples(self):
        from env_credentials import scan
        import base64
        payload=base64.urlsafe_b64encode(json.dumps({'role':'anon'}).encode()).decode().rstrip('=')
        self.file('.env.example','SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY\nAIMC_SERVICE_TOKEN=""\nPIT_SERVICE_TOKEN=${PIT_TOKEN}\nVITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiJ9.'+payload+'.signature\n')
        self.assertEqual(scan(self.source,['.env.example'])['status'],'PASS')

    def test_privileged_key_and_interservice_literals_are_blocked_without_value_export(self):
        from env_credentials import scan
        import base64
        payload=base64.urlsafe_b64encode(json.dumps({'role':'service_role'}).encode()).decode().rstrip('=')
        token='eyJhbGciOiJIUzI1NiJ9.'+payload+'.syntheticSignature'
        self.file('.env.example','VITE_SUPABASE_ANON_KEY='+token+'\nAIMC_SERVICE_TOKEN='+('ab12'*8)+'\nPIT_SERVICE_TOKEN='+('cd34'*8)+'\n')
        row=scan(self.source,['.env.example'])
        self.assertEqual(row['status'],'FINDINGS')
        self.assertEqual(len(row['findings']),3)
        self.assertNotIn(token,json.dumps(row))
        self.assertNotIn('ab12'*8,json.dumps(row))

    def test_modern_server_key_and_malformed_environment_cannot_pass(self):
        from env_credentials import scan
        self.file('.env.production','VITE_PUBLIC_KEY=sb_secret_syntheticFixtureOnly\n')
        self.assertEqual(scan(self.source,['.env.production'])['status'],'FINDINGS')
        self.file('.env.production','AIMC_SERVICE_TOKEN="unterminated\n')
        self.assertEqual(scan(self.source,['.env.production'])['status'],'ERROR')

if __name__=='__main__':unittest.main(verbosity=2)
