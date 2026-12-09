/**
 * MMM Subject Knowledge Helpers
 *
 * Shared helpers for DMC subject-knowledge edge functions:
 * - superuser role boundary checks
 * - document-role normalization
 * - text chunking + hashing for ai_knowledge inserts
 */

import JSZip from 'https://esm.sh/jszip@3.10.1';
import { jsonResponse } from './mmm-auth.ts';

export const SUBJECT_SUPERUSER_ROLES = new Set([
  'ADMIN',
  'OWNER',
  'SUPERUSER',
  'BACKOFFICE_ADMIN',
  'LEAD_AUDITOR',
]);

export const SUBJECT_DOCUMENT_ROLES = new Set([
  'criteria_source',
  'evidence',
  'knowledge_source',
  'guidance',
  'template',
]);

export function requireSubjectKnowledgeSuperuser(role: string): void {
  const normalized = role.trim().toUpperCase();
  if (!SUBJECT_SUPERUSER_ROLES.has(normalized)) {
    throw jsonResponse(
      {
        error: 'Insufficient role for subject knowledge operation',
        required_any_of: [...SUBJECT_SUPERUSER_ROLES],
        actual: role,
      },
      403,
    );
  }
}

export function normalizeSubjectDocumentRole(input: string | null | undefined): string {
  if (!input) return 'knowledge_source';
  const normalized = input.trim().toLowerCase();
  if (!SUBJECT_DOCUMENT_ROLES.has(normalized)) {
    return 'knowledge_source';
  }
  return normalized;
}

export function isTextLikeMimeType(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase();
  return (
    normalized.startsWith('text/') ||
    normalized.includes('json') ||
    normalized.includes('xml') ||
    normalized.includes('csv') ||
    normalized.includes('markdown')
  );
}

function isDocxMimeType(mimeType: string): boolean {
  return mimeType.toLowerCase().includes('officedocument.wordprocessingml.document');
}

function isPptxMimeType(mimeType: string): boolean {
  const n = mimeType.toLowerCase();
  return n.includes('officedocument.presentationml') || n.includes('vnd.ms-powerpoint');
}

function isXlsxMimeType(mimeType: string): boolean {
  const n = mimeType.toLowerCase();
  return n.includes('officedocument.spreadsheetml') || n.includes('vnd.ms-excel');
}

/**
 * Extract readable text from a PPTX file (ZIP with ppt/slides/slide*.xml).
 * Captures <a:t> text runs from every slide in order.
 */
async function extractPptxText(fileBlob: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await fileBlob.arrayBuffer());
  const slidePaths = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const numA = Number.parseInt(a.replace(/\D/g, ''), 10);
      const numB = Number.parseInt(b.replace(/\D/g, ''), 10);
      return numA - numB;
    });
  const parts: string[] = [];
  for (const path of slidePaths) {
    const file = zip.file(path);
    if (!file) continue;
    const xml = await file.async('text');
    const textRuns = [...xml.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)]
      .map((m) => decodeXmlEntities(m[1] ?? '').trim())
      .filter((t) => t.length > 0);
    if (textRuns.length > 0) parts.push(textRuns.join(' '));
  }
  return sanitizeForPostgresText(parts.join('\n\n')).trim();
}

/**
 * Extract readable text from an XLSX file (ZIP with xl/sharedStrings.xml + xl/worksheets/sheet*.xml).
 * Reads shared-string table first, then resolves <v>/<is><t> references from each sheet.
 */
async function extractXlsxText(fileBlob: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await fileBlob.arrayBuffer());

  // Parse shared strings
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await ssFile.async('text');
    const siMatches = [...ssXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)];
    for (const si of siMatches) {
      const tRuns = [...(si[1] ?? '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)]
        .map((m) => decodeXmlEntities(m[1] ?? '').trim())
        .join(' ');
      sharedStrings.push(tRuns.trim());
    }
  }

  const sheetPaths = Object.keys(zip.files)
    .filter((p) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(p))
    .sort((a, b) => {
      const numA = Number.parseInt(a.replace(/\D/g, ''), 10);
      const numB = Number.parseInt(b.replace(/\D/g, ''), 10);
      return numA - numB;
    });

  const sheetParts: string[] = [];
  for (const path of sheetPaths) {
    const file = zip.file(path);
    if (!file) continue;
    const xml = await file.async('text');
    const rowTexts: string[] = [];
    const rows = [...xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)];
    for (const row of rows) {
      const cells = [...(row[1] ?? '').matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)];
      const cellValues: string[] = [];
      for (const cell of cells) {
        const attrs = cell[1] ?? '';
        const inner = cell[2] ?? '';
        // t="s" → shared string; t="inlineStr" → inline; else numeric/raw
        const typeMatch = attrs.match(/\bt="([^"]*)"/);
        const cellType = typeMatch?.[1] ?? '';
        let value = '';
        if (cellType === 's') {
          const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
          const idx = Number.parseInt(vMatch?.[1] ?? '', 10);
          value = Number.isFinite(idx) ? (sharedStrings[idx] ?? '') : '';
        } else if (cellType === 'inlineStr') {
          const tMatch = inner.match(/<is\b[^>]*>[\s\S]*?<t\b[^>]*>([\s\S]*?)<\/t>/);
          value = decodeXmlEntities(tMatch?.[1] ?? '').trim();
        } else {
          const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
          value = (vMatch?.[1] ?? '').trim();
        }
        if (value.length > 0) cellValues.push(value);
      }
      if (cellValues.length > 0) rowTexts.push(cellValues.join('\t'));
    }
    if (rowTexts.length > 0) sheetParts.push(rowTexts.join('\n'));
  }
  return sanitizeForPostgresText(sheetParts.join('\n\n')).trim();
}

function decodeXmlEntities(input: string): string {
  // One pass: decoding &amp; must not expose a second entity to a later replace.
  const entities: Record<string, string> = {lt: '<', gt: '>', amp: '&', quot: '"', apos: "'"};
  return input.replace(/&(lt|gt|amp|quot|apos);/g, (_entity, name: string) => entities[name]);
}

function wordXmlToText(xml: string): string {
  const paragraphs = [...xml.matchAll(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g)]
    .map((paragraph) =>
      [...(paragraph[1] ?? '').matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)]
        .map((match) => decodeXmlEntities(match[1] ?? ''))
        .join('')
        .trim(),
    )
    .filter((text) => text.length > 0);
  if (paragraphs.length > 0) {
    return sanitizeForPostgresText(paragraphs.join('\n')).trim();
  }

  const textRuns = [...xml.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g)]
    .map((match) => decodeXmlEntities(match[1] ?? '').trim())
    .filter((text) => text.length > 0);
  return sanitizeForPostgresText(textRuns.join('\n')).trim();
}

async function extractDocxText(fileBlob: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await fileBlob.arrayBuffer());
  const xmlPaths = Object.keys(zip.files)
    .filter((path) =>
      path === 'word/document.xml' ||
      /^word\/(?:header|footer|footnotes|endnotes)\d*\.xml$/i.test(path),
    )
    .sort((a, b) => (a === 'word/document.xml' ? -1 : b === 'word/document.xml' ? 1 : a.localeCompare(b)));
  const parts: string[] = [];
  for (const path of xmlPaths) {
    const file = zip.file(path);
    if (!file) continue;
    const text = wordXmlToText(await file.async('text'));
    if (text) parts.push(text);
  }
  return sanitizeForPostgresText(parts.join('\n\n')).trim();
}

function toObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function collectKucTextSegments(input: unknown, acc: string[]): void {
  if (!input) return;
  if (typeof input === 'string') {
    const text = sanitizeForPostgresText(input).trim();
    if (text.length > 0) acc.push(text);
    return;
  }
  if (Array.isArray(input)) {
    for (const item of input) collectKucTextSegments(item, acc);
    return;
  }
  const obj = toObject(input);
  if (!obj) return;

  const textKeys = [
    'text',
    'content',
    'extracted_text',
    'raw_text',
    'markdown',
    'parsed_text',
  ];
  for (const key of textKeys) {
    const value = obj[key];
    if (typeof value === 'string') {
      const text = sanitizeForPostgresText(value).trim();
      if (text.length > 0) acc.push(text);
    }
  }

  const nestedKeys = ['chunks', 'pages', 'segments', 'sections', 'results', 'data'];
  for (const key of nestedKeys) {
    collectKucTextSegments(obj[key], acc);
  }
}

export function extractBestEffortText(params: {
  mimeType: string;
  fileBlob: Blob;
  fallbackText: string;
  kucClassification?: unknown;
  aiParsedText?: string | null;
}): Promise<string> {
  const { mimeType, fileBlob, fallbackText, kucClassification, aiParsedText } = params;
  return (async () => {
    if (isDocxMimeType(mimeType)) {
      const docxText = await extractDocxText(fileBlob);
      if (docxText.length > 0) return docxText;
    }

    if (isPptxMimeType(mimeType)) {
      const pptxText = await extractPptxText(fileBlob);
      if (pptxText.length > 0) return pptxText;
    }

    if (isXlsxMimeType(mimeType)) {
      const xlsxText = await extractXlsxText(fileBlob);
      if (xlsxText.length > 0) return xlsxText;
    }

    const aiText = sanitizeForPostgresText(aiParsedText ?? '').trim();
    if (aiText.length > 0) return aiText;

    if (isTextLikeMimeType(mimeType)) {
      const rawText = sanitizeForPostgresText(await fileBlob.text()).trim();
      if (rawText.length > 0) return rawText;
    }

    const kucSegments: string[] = [];
    collectKucTextSegments(kucClassification, kucSegments);
    const kucText = sanitizeForPostgresText(kucSegments.join('\n\n')).trim();
    if (kucText.length > 0) return kucText;

    return sanitizeForPostgresText(fallbackText).trim();
  })();
}

export function buildKnowledgeTextFromAiParseResult(parseResult: unknown): string {
  const root = toObject(parseResult);
  if (!root) return '';

  const parts: string[] = [];
  const domains = Array.isArray(root.domains) ? root.domains : [];
  for (const domain of domains) {
    const d = toObject(domain);
    if (!d) continue;
    const name = sanitizeForPostgresText(String(d.name ?? '')).trim();
    if (name) parts.push(`Domain: ${name}`);
  }

  const mps = Array.isArray(root.mini_performance_standards) ? root.mini_performance_standards : [];
  for (const item of mps) {
    const row = toObject(item);
    if (!row) continue;
    const number = sanitizeForPostgresText(String(row.number ?? '')).trim();
    const name = sanitizeForPostgresText(String(row.name ?? '')).trim();
    const intent = sanitizeForPostgresText(String(row.intent_statement ?? '')).trim();
    const guidance = sanitizeForPostgresText(String(row.guidance ?? '')).trim();
    if (number || name) parts.push(`MPS ${number}${name ? ` - ${name}` : ''}`.trim());
    if (intent) parts.push(`Intent: ${intent}`);
    if (guidance) parts.push(`Guidance: ${guidance}`);
  }

  const criteria = Array.isArray(root.criteria) ? root.criteria : [];
  for (const item of criteria) {
    const row = toObject(item);
    if (!row) continue;
    const number = sanitizeForPostgresText(String(row.number ?? '')).trim();
    const mpsNumber = sanitizeForPostgresText(String(row.mps_number ?? '')).trim();
    const title = sanitizeForPostgresText(String(row.title ?? '')).trim();
    const description = sanitizeForPostgresText(String(row.description ?? '')).trim();
    const intent = sanitizeForPostgresText(String(row.intent_statement ?? '')).trim();
    const guidance = sanitizeForPostgresText(String(row.guidance ?? '')).trim();
    if (number || title) parts.push(`Criteria ${number}${title ? ` - ${title}` : ''}`.trim());
    if (mpsNumber) parts.push(`Criteria MPS: ${mpsNumber}`);
    if (description) parts.push(`Description: ${description}`);
    if (intent) parts.push(`Intent: ${intent}`);
    if (guidance) parts.push(`Guidance: ${guidance}`);
  }

  return sanitizeForPostgresText(parts.join('\n\n')).trim();
}

export function chunkText(content: string, chunkSize = 2000, chunkOverlap = 200): string[] {
  const trimmed = sanitizeForPostgresText(content).trim();
  if (!trimmed) return [];
  if (trimmed.length <= chunkSize) return [trimmed];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < trimmed.length) {
    const end = Math.min(cursor + chunkSize, trimmed.length);
    chunks.push(trimmed.slice(cursor, end));
    if (end >= trimmed.length) break;
    cursor = Math.max(0, end - chunkOverlap);
  }
  return chunks;
}

/**
 * Remove characters that Postgres text/jsonb rejects (notably NULL) and normalize line endings.
 * This is required for DMC ingestion/reprocess paths that may receive binary-adjacent text payloads.
 */
export function sanitizeForPostgresText(input: string): string {
  if (!input) return '';
  const normalized = input
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  return typeof normalized.toWellFormed === 'function'
    ? normalized.toWellFormed()
    : normalized;
}

export function sanitizeForPostgresJson<T>(value: T): T {
  if (value === undefined) {
    return null as T;
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return null as T;
  }
  if (typeof value === 'symbol' || typeof value === 'function') {
    return null as T;
  }
  if (typeof value === 'string') {
    return sanitizeForPostgresText(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForPostgresJson(item)) as T;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, sanitizeForPostgresJson(v)]);
    return Object.fromEntries(entries) as T;
  }
  return value;
}

export function sanitizeKnowledgeInsertPayload(payload: Record<string, unknown>): Record<string, unknown> {
  return {
    organisation_id: sanitizeForPostgresText(String(payload.organisation_id ?? '')),
    content: sanitizeForPostgresText(String(payload.content ?? '')),
    source: sanitizeForPostgresText(String(payload.source ?? '')),
    domain: sanitizeForPostgresText(String(payload.domain ?? '')),
    module: sanitizeForPostgresText(String(payload.module ?? '')),
    approval_status: sanitizeForPostgresText(String(payload.approval_status ?? 'approved')),
    chunk_index: Number.isFinite(Number(payload.chunk_index)) ? Number(payload.chunk_index) : 0,
    chunk_size: Number.isFinite(Number(payload.chunk_size)) ? Number(payload.chunk_size) : 2000,
    chunk_overlap: Number.isFinite(Number(payload.chunk_overlap)) ? Number(payload.chunk_overlap) : 200,
    source_document_name: sanitizeForPostgresText(String(payload.source_document_name ?? '')),
    document_id: sanitizeForPostgresText(String(payload.document_id ?? '')),
    content_hash: sanitizeForPostgresText(String(payload.content_hash ?? '')),
    metadata: sanitizeForPostgresJson(payload.metadata ?? {}),
  };
}

export function omitKnowledgeMetadataColumn(payload: Record<string, unknown>): Record<string, unknown> {
  const sanitized = sanitizeKnowledgeInsertPayload(payload);
  delete sanitized.metadata;
  return sanitized;
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(hashBuffer));
}

export async function buildChunkPayloads(params: {
  organisationId: string;
  documentId: string;
  sourceDocumentName: string;
  source: string;
  content: string;
  documentRole: string;
  domain?: string;
  module?: string;
  metadata?: Record<string, unknown>;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  chunkSize?: number;
  chunkOverlap?: number;
}): Promise<Array<Record<string, unknown>>> {
  const {
    organisationId,
    documentId,
    sourceDocumentName,
    source,
    content,
    documentRole,
    domain = 'subject_knowledge',
    module = 'mmm',
    metadata = {},
    approvalStatus = 'approved',
    chunkSize = 2000,
    chunkOverlap = 200,
  } = params;

  const chunks = chunkText(content, chunkSize, chunkOverlap);
  const safeDocumentRole = sanitizeForPostgresText(documentRole);
  const safeSourceDocumentName = sanitizeForPostgresText(sourceDocumentName);
  const safeSource = sanitizeForPostgresText(source);
  const safeDomain = sanitizeForPostgresText(domain);
  const safeModule = sanitizeForPostgresText(module);
  const safeMetadata = sanitizeForPostgresJson(metadata);
  const payloads: Array<Record<string, unknown>> = [];
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const contentHash = await sha256Hex(`${documentId}:${index}:${chunk}`);
    payloads.push(sanitizeKnowledgeInsertPayload({
      organisation_id: organisationId,
      content: chunk,
      source: safeSource,
      domain: safeDomain,
      module: safeModule,
      approval_status: approvalStatus,
      chunk_index: index,
      chunk_size: chunkSize,
      chunk_overlap: chunkOverlap,
      source_document_name: safeSourceDocumentName,
      document_id: documentId,
      content_hash: contentHash,
      metadata: {
        ...safeMetadata,
        document_role: safeDocumentRole,
      },
    }));
  }

  return payloads;
}
