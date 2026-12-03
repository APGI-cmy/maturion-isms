/** Copy JSON metadata without invoking prototype setters or inheriting properties. */
export function mergeUploadMetadata(
  target: Record<string, unknown>, value: unknown,
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return target;
  for (const [key, item] of Object.entries(value)) {
    if (!['__proto__', 'constructor', 'prototype'].includes(key)) target[key] = item;
  }
  return target;
}
