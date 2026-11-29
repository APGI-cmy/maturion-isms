"""Synthetic incident intake for the existing Render staging gateway."""
from dataclasses import dataclass
import hashlib
import hmac
import json
import os
import re

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
import httpx
from starlette.concurrency import run_in_threadpool

SHA = re.compile(r"^[a-f0-9]{64}$")
GATEWAY_PREFIX = "/api/v1/course-creator/incidents"
STAGING_SERVICE = "srv-d6ijosea2pns7396gkg0"
PRODUCTION_AMC = "icawesooswoqzepcdevg"
HUMAN_FIXTURE = "fixture_owner"
PROPOSAL = "Verify and reconnect the disposable staging incident fixture."
router = APIRouter(prefix=GATEWAY_PREFIX, tags=["Course Creator staging incident"])


def require(condition, status, message):
    if not condition:
        raise HTTPException(status, message)


def has_sha(value):
    return isinstance(value, str) and SHA.fullmatch(value) is not None


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()


def identity(value):
    return hashlib.sha256(canonical(value)).hexdigest()


def project_record(project_id):
    return {
        "id": project_id, "name": "AMC staging incident test",
        "owner": "Fixture", "mode": "elearning", "scope": "foundation",
    }


@dataclass(frozen=True)
class Settings:
    project: str
    ref: str
    sql_key: str
    token: str
    signing_key: str

    @classmethod
    def environment(cls):
        project = os.getenv("CC_STAGE_FIXTURE_PROJECT", "")
        ref = os.getenv("CC_STAGE_SUPABASE_REF", "")
        sql_key = os.getenv("CC_STAGE_SUPABASE_SERVICE_KEY", "")
        token = os.getenv("CC_SPECIALIST_CLIENT_TOKEN", "")
        signing_key = os.getenv("CC_SPECIALIST_RECEIPT_KEY", "")
        enabled = os.getenv("CC_INCIDENT_STAGING") == "true" and os.getenv("RENDER_SERVICE_ID") == STAGING_SERVICE
        valid = (
            re.fullmatch(r"cc-amc-stage-[A-Za-z0-9_-]{2,77}", project)
            and re.fullmatch(r"[a-z]{20}", ref) and ref != PRODUCTION_AMC
            and all(len(part) >= 32 for part in (sql_key, token, signing_key))
            and len({sql_key, token, signing_key}) == 3
        )
        require(enabled and valid, 503, "The synthetic specialist staging scope is disabled.")
        return cls(project, ref, sql_key, token, signing_key)


class Postgres:
    def __init__(self, cfg, http=httpx.request):
        self.cfg = cfg
        self.http = http
        self.root = f"https://{cfg.ref}.supabase.co/rest/v1/cc_stage_incidents"

    def send(self, method, query, body=None, prefer=None):
        headers = {"apikey": self.cfg.sql_key, "Authorization": "Bearer " + self.cfg.sql_key}
        if prefer:
            headers["Prefer"] = prefer
        try:
            r = self.http(method, self.root, params=query, headers=headers, json=body, timeout=8)
            r.raise_for_status()
            return r.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(503, "The staging incident ledger is unavailable.") from exc

    def scope(self, lane, case_id):
        return {"lane": "eq." + lane, "project_id": "eq." + self.cfg.project, "case_id": "eq." + case_id}

    def get(self, lane, case_id):
        rows = self.send("GET", {**self.scope(lane, case_id), "select": "*"})
        return rows[0] if rows else None

    def insert(self, row):
        rows = self.send("POST", {"on_conflict": "lane,project_id,case_id"}, row,
                         "resolution=ignore-duplicates,return=representation")
        return rows[0] if rows else self.get("specialist", row["case_id"])

    def authorize(self, case_id, approval_id):
        rows = self.send("PATCH", {**self.scope("specialist", case_id), "authorized_approval": "is.null"},
                         {"authorized_approval": approval_id}, "return=representation")
        return rows[0] if rows else self.get("specialist", case_id)


def authenticate(value, cfg):
    offered = (value or "").encode()
    expected = ("Bearer " + cfg.token).encode()
    require(hmac.compare_digest(offered, expected), 403, "An authenticated staging specialist handoff is required.")


def intake(body, auth, idempotency, cfg, db):
    authenticate(auth, cfg)
    require(isinstance(body, dict) and body.get("schema") == "course-creator-incident-handoff/1"
            and body.get("project_id") == cfg.project and body.get("qa_suite_mutation_authorized") is False
            and has_sha(body.get("case")) and has_sha(body.get("request_digest"))
            and isinstance(body.get("proposal"), dict), 422, "The synthetic staging incident must be bound.")
    case = body["case"]
    digest = body["request_digest"]
    proposal = body["proposal"]
    evidence = identity({"case": case, "request_digest": digest, "scope": "disposable staging fixture"})
    approval = identity({"case": case, "evidence": evidence, "proposal": PROPOSAL})
    if body.get("kind") == "specialist":
        require(idempotency == case and proposal.get("case_id") == case
                and proposal.get("request_digest") == digest and proposal.get("role") == "course-creator-agent"
                and proposal.get("unit") == "LU07" and proposal.get("operation") == "submit_work"
                and proposal.get("code") == "network", 422, "Only the disposable specialist test is enabled.")
        row = {"lane": "specialist", "project_id": cfg.project, "case_id": case, "request_digest": digest,
               "approval_id": approval, "proposal": PROPOSAL, "evidence_sha256": evidence}
        saved = db.insert(row)
        require(saved and all(saved.get(k) == v for k, v in row.items()), 409,
                "The staging case already belongs to different evidence.")
    elif body.get("kind") == "authorized_repair":
        saved = db.get("specialist", case)
        amc = db.get("amc", case)
        require(saved and amc and saved["request_digest"] == amc["request_digest"] == digest
                and saved["approval_id"] == amc["approval_id"] == idempotency == approval == proposal.get("id")
                and saved["evidence_sha256"] == amc["evidence_sha256"] == evidence == proposal.get("evidence_sha256")
                and proposal.get("status") == amc["decision"] == "approved"
                and proposal.get("actor") == HUMAN_FIXTURE and proposal.get("delivery") == "delivered"
                and proposal.get("basis") == amc["basis"] and proposal.get("decided_at") == amc["decided_at"],
                409, "The exact AMC staging approval must be recorded before fixture recovery.")
        approved = db.authorize(case, approval)
        require(approved and approved["authorized_approval"] == approval, 409, "The staging recovery is not bound.")
    else:
        raise HTTPException(422, "The incident handoff kind is unknown.")
    return {"tracking_ref": idempotency, "request_digest": digest}


def result(case, digest, auth, cfg, db):
    authenticate(auth, cfg)
    require(has_sha(case) and has_sha(digest), 422, "Exact incident references are required.")
    row = db.get("specialist", case)
    require(row and row["request_digest"] == digest, 404, "The staging incident does not exist.")
    payload = {
        "schema": "course-creator-incident-receipt/1", "project": project_record(cfg.project),
        "case": case, "request_digest": digest, "evidence_sha256": row["evidence_sha256"],
    }
    if row.get("authorized_approval"):
        payload.update(outcome="repair_ready", approval_id=row["authorized_approval"],
                       root_cause="The synthetic status failure was isolated to the test fixture.")
    else:
        payload.update(outcome="approval_required", proposal=row["proposal"],
                       root_cause="The synthetic incident requires a distinct AMC staging decision.")
    raw = canonical(payload)
    signature = hmac.new(cfg.signing_key.encode(), raw, hashlib.sha256).hexdigest()
    return {"body": raw.decode(), "signature": signature}


@router.post("/intake", status_code=201)
async def accept_incident(request: Request):
    cfg = Settings.environment()
    auth = request.headers.get("authorization")
    authenticate(auth, cfg)
    raw = bytearray()
    async for chunk in request.stream():
        raw.extend(chunk)
        require(len(raw) <= 8192, 413, "The staging incident payload is too large.")
    try:
        body = json.loads(raw)
    except (ValueError, UnicodeError) as exc:
        raise HTTPException(422, "A JSON incident is required.") from exc
    return await run_in_threadpool(intake, body, auth, request.headers.get("idempotency-key"), cfg, Postgres(cfg))


@router.get("/result")
async def read_incident_result(request: Request, case: str, request_digest: str, response: Response):
    response.headers["Cache-Control"] = "no-store"
    cfg = Settings.environment()
    return await run_in_threadpool(result, case, request_digest, request.headers.get("authorization"), cfg, Postgres(cfg))
