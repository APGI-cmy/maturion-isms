"""Read-only deployment metadata refresh. Never requests environment or key endpoints.

Writes only allowlisted fields into a NEW evidence file; no apply mode exists.
Render dashboard observations must be collected separately through the UI.
"""
import argparse
import datetime
import json
import subprocess
from pathlib import Path

TEAM = 'team_KOQzed54bA9hTgta0YarblZq'
REPO = 'repos/APGI-cmy/maturion-isms'
PROJECTS = [
    'prj_QYcvc2vw7kHZvZ1ufyyZOk9UnvB1',
    'prj_qXjiQgVulIY8AC13NEPVOeuY9oXu',
    'prj_yGerwVGg4exiB9RRWu7ce3tOdfwS',
    'prj_Qzz18TtgeQuzGNcFAc6MYVbfN9Hz',
]


def selected(value, names):
    return {name: value[name] for name in names if name in value}


def deployment(value):
    result = selected(value, ['id', 'url', 'readyState', 'target', 'createdAt'])
    result['git'] = selected(value.get('meta') or {}, [
        'githubCommitSha', 'githubCommitRef', 'githubCommitRepo', 'githubCommitOrg',
    ])
    return result


def project(value, expected_id):
    if value.get('id') != expected_id:
        raise ValueError('Wrong Vercel project identity')
    link = value.get('link') or {}
    if link.get('repoId') != 1108482416 or link.get('org') != 'APGI-cmy':
        raise ValueError('Unexpected linked repository')
    result = selected(value, [
        'id', 'name', 'rootDirectory', 'buildCommand', 'installCommand',
        'outputDirectory', 'framework', 'previewDeploymentsDisabled',
        'sourceFilesOutsideRootDirectory', 'commandForIgnoringBuildStep',
    ])
    result['ignored_build_command_field_present'] = 'commandForIgnoringBuildStep' in value
    result['gitProviderOptions'] = selected(value.get('gitProviderOptions') or {}, ['createDeployments'])
    result['link'] = selected(link, ['type', 'repo', 'repoId', 'org', 'productionBranch'])
    result['production_target'] = deployment((value.get('targets') or {}).get('production') or {})
    result['latest_preview_target'] = deployment((value.get('targets') or {}).get('preview') or {})
    result['deploy_hook_count'] = len(link.get('deployHooks') or [])
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--node', required=True)
    parser.add_argument('--vercel-cli', required=True)
    parser.add_argument('--gh', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    if args.output.exists():
        parser.error('Refusing to replace frozen evidence')

    def command(argv):
        result = subprocess.run(argv, capture_output=True, text=True, encoding='utf-8', timeout=60)
        if result.returncode:
            raise RuntimeError('Read-only metadata command failed; raw output discarded')
        return json.loads(result.stdout)

    def github(suffix):
        return command([args.gh, 'api', REPO + suffix])

    result = {'checked_at_utc': datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'read_only': True, 'provider_writes': False,
              'environment_values_or_digests_exported': False, 'team_id': TEAM}
    result['vercel'] = []
    for identifier in PROJECTS:
        raw = command([args.node, args.vercel_cli, 'api',
                       '/v9/projects/' + identifier + '?teamId=' + TEAM,
                       '--method', 'GET', '--raw'])
        result['vercel'].append(project(raw, identifier))
    workflows = github('/actions/workflows?per_page=100')
    rows = workflows.get('workflows')
    if not isinstance(rows, list) or workflows.get('total_count') != len(rows):
        raise ValueError('Incomplete workflow inventory')
    result['github_deployment_workflows'] = [selected(row, ['id', 'name', 'path', 'state'])
                                              for row in rows if row.get('path', '').startswith('.github/workflows/deploy-')
                                              or row.get('path') == '.github/workflows/mmm-live-dashboard-diagnosis.yml']
    pr = github('/pulls/2090')
    if pr.get('number') != 2090:
        raise ValueError('Wrong PR')
    result['pr2090'] = {'state': pr.get('state'), 'draft': pr.get('draft'),
                        'head_sha': pr.get('head', {}).get('sha'),
                        'base_sha': pr.get('base', {}).get('sha'),
                        'merged': pr.get('merged')}
    reviews = github('/pulls/2090/reviews?per_page=100')
    if not isinstance(reviews, list) or len(reviews) >= 100:
        raise ValueError('Incomplete review inventory')
    result['pr2090']['reviews'] = [selected(row, ['id', 'state', 'commit_id', 'submitted_at']) for row in reviews]
    result['completed_at_utc'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    with args.output.open('x', encoding='utf-8', newline='\n') as handle:
        json.dump(result, handle, indent=2)
        handle.write('\n')
    print(json.dumps({'read_only': True, 'projects': len(result['vercel']),
                      'deployment_workflows': len(result['github_deployment_workflows']),
                      'reviews': len(reviews), 'output': str(args.output)}))


if __name__ == '__main__':
    main()
