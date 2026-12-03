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

SPEC=importlib.util.spec_from_file_location('free_checks',Path(__file__).with_name('run.py'))
check=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(check)
TOOLS=Path(os.environ['APGI_FREE_CHECKS_TOOLS']).resolve()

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
        self.assertEqual(check.semgrep(self.source,TOOLS,self.output,self.env,paths)['status'],'PASS')
        self.assertEqual(check.bandit(self.source,TOOLS,self.output,self.env,paths)['status'],'PASS')
        self.assertEqual(check.eslint(self.source,TOOLS,self.output,self.env,paths)['status'],'PASS')

    def test_js_and_python_injection_fixtures_are_detected(self):
        self.file('bad.js','export function unsafe(userInput) { return eval(userInput); }\n')
        self.file('bad.py','import subprocess\ndef unsafe(user_input):\n    subprocess.run(user_input, shell=True)\n')
        row=check.semgrep(self.source,TOOLS,self.output,self.env,['bad.js','bad.py'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertTrue(any(x['path']=='bad.js' for x in row['findings']),row)
        row=check.bandit(self.source,TOOLS,self.output,self.env,['bad.py'])
        self.assertEqual(row['status'],'FINDINGS',row)
        self.assertTrue(any(x['rule']=='B602' for x in row['findings']))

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
        secret='ghp_'+'aB3dE6gH9jK2mN5pQ8sT1vW4yZ7cD0fG3hJ6'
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

    def test_invalid_actual_semgrep_configuration_is_error(self):
        config=self.base/'invalid.yaml';config.write_text('rules: [not-a-rule]\n',encoding='utf-8')
        self.file('good.py','value = 1\n')
        code,stdout,stderr=check.execute([*check.semgrep_command(TOOLS),'scan','--json','--metrics=off','--disable-version-check','--strict','--config',config,self.source],self.source,self.env,120)
        body=check.parsed(stdout)
        self.assertNotEqual(code,0)
        self.assertEqual(check.status(code,len(body.get('results',[])) if body else 0,len(body.get('errors',[])) if body else 1,valid=bool(body)),'ERROR')

    def test_semgrep_parser_failure_cannot_report_pass(self):
        self.file('bad.py','def broken(:\n    pass\n')
        row=check.semgrep(self.source,TOOLS,self.output,self.env,['bad.py'])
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

if __name__=='__main__':unittest.main(verbosity=2)
