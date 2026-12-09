"""Unexpected provider/parser diagnostics belong in server logs, not HTTP data."""
import importlib
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_parser_interface_does_not_return_internal_exception(test_client, monkeypatch):
    parsing = importlib.import_module('services.parsing')

    def unavailable(_url):
        raise RuntimeError('synthetic-private-diagnostic')

    monkeypatch.setattr(parsing, '_extract_document_text', unavailable)
    result = parsing.DocumentParser().parse('https://fixture.invalid/source.pdf', 'fixture-tenant')
    assert result['status'] == 'failed'
    assert result['needs_human_review'] is True
    assert result['error'] == 'Document parsing failed. Please contact support.'
    assert 'synthetic-private-diagnostic' not in str(result)


def test_upload_extraction_does_not_return_internal_exception(test_client, monkeypatch):
    routes = importlib.import_module('routers.kuc_routes')

    def unavailable(*_args):
        raise RuntimeError('synthetic-private-diagnostic')

    monkeypatch.setattr(routes, '_extract_text', unavailable)
    app = FastAPI()
    app.include_router(routes.router)
    with TestClient(app) as client:
        for url in ['/api/upload/framework-source', '/api/upload/evidence']:
            response = client.post(
                url,
                data={
                    'document_role': 'evidence',
                    'organisation_id': 'fixture-org',
                    'user_id': 'fixture-user',
                },
                files={'file': ('fixture.pdf', b'fixture', 'application/pdf')},
            )
            assert response.status_code == 200
            assert response.json()['metadata']['extraction_error'] == 'Document text extraction failed.'
            assert 'synthetic-private-diagnostic' not in response.text


def test_parser_http_does_not_return_internal_exception(test_client, monkeypatch):
    parsing = importlib.import_module('services.parsing')

    def unavailable(_url):
        raise RuntimeError('synthetic-private-diagnostic')

    monkeypatch.setattr(parsing, '_extract_document_text', unavailable)
    app = FastAPI()
    app.include_router(parsing.router)
    with TestClient(app) as client:
        response = client.post('/parse', json={
            'document_url': 'https://fixture.invalid/source.pdf',
            'tenant_id': 'fixture-tenant',
        })

    assert response.status_code == 500
    assert response.json() == {
        'detail': 'Document parsing failed. Please contact support.'
    }
    assert 'synthetic-private-diagnostic' not in response.text
