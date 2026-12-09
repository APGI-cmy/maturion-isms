/** Server-side Supabase key selection for a staged migration.
 * Modern dictionaries are provided by Supabase's Edge runtime. Existing JWT
 * keys remain a compatibility fallback only when the modern dictionary is absent.
 * This changes database client configuration, never caller authentication.
 */
type ReadEnvironment = (name: string) => string | undefined;

function selectKey(
  dictionaryName: string,
  selectionName: string,
  legacyName: string,
  prefix: string,
  read: ReadEnvironment,
): string {
  const encoded = read(dictionaryName);
  if (encoded === undefined) return read(legacyName) ?? '';

  // Never log the dictionary, selected name or parser exception. Misconfigured
  // modern keys must not silently restore a potentially compromised JWT key.
  let dictionary: unknown;
  try {
    dictionary = JSON.parse(encoded);
  } catch {
    throw new Error('Invalid Supabase key configuration');
  }
  const name = read(selectionName) ?? 'default';
  if (dictionary === null || typeof dictionary !== 'object' || Array.isArray(dictionary)
      || !Object.prototype.hasOwnProperty.call(dictionary, name)) {
    throw new Error('Invalid Supabase key configuration');
  }
  const key = (dictionary as Record<string, unknown>)[name];
  if (typeof key !== 'string' || !key.startsWith(prefix) || key.length <= prefix.length) {
    throw new Error('Invalid Supabase key configuration');
  }
  return key;
}

export function getSupabaseServerKey(read: ReadEnvironment = name => Deno.env.get(name)): string {
  return selectKey('SUPABASE_SECRET_KEYS', 'APGI_SUPABASE_SECRET_KEY_NAME',
    'SUPABASE_SERVICE_ROLE_KEY', 'sb_secret_', read);
}

export function getSupabasePublicKey(read: ReadEnvironment = name => Deno.env.get(name)): string {
  return selectKey('SUPABASE_PUBLISHABLE_KEYS', 'APGI_SUPABASE_PUBLISHABLE_KEY_NAME',
    'SUPABASE_ANON_KEY', 'sb_publishable_', read);
}
