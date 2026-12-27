// A small reader of JSON Schema, for the one document that the engine writes itself (site/lib/openapi.ts). It knows the words below and refuses every other:
// a word that it passed over in silence would be a promise that nobody holds.
type Schema = Record<string, unknown>;
const WORDS = new Set(['$ref', 'type', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const', 'pattern', 'minLength', 'maxLength', 'minimum', 'maximum', 'minItems', 'maxItems', 'description', 'default']);

const typeOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
const fits = (type: string, v: unknown): boolean => typeOf(v) === type || (type === 'number' && typeof v === 'number');
const at = (root: unknown, ref: string): Schema => {
  let x = root as Record<string, unknown> | undefined;
  for (const part of ref.replace(/^#\//, '').split('/')) x = x?.[part] as Record<string, unknown> | undefined;
  if (!x) throw new Error(`${ref} leads nowhere`);
  return x;
};

/** What is wrong with a value, each with its place; the first 20. `root` is the document that a `$ref` points into. */
export function schemaFaults(schema: Schema, value: unknown, root: unknown, place = '$', out: string[] = []): string[] {
  if (out.length >= 20) return out;
  for (const word of Object.keys(schema)) if (!WORDS.has(word)) throw new Error(`the schema uses "${word}", which tools/check/json-schema.ts does not know`);
  const say = (what: string) => { out.push(`${place}: ${what}`); };
  if (typeof schema.$ref === 'string') return schemaFaults(at(root, schema.$ref), value, root, place, out);
  if ('const' in schema && value !== schema.const) say(`must be ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) say(`must be one of ${JSON.stringify(schema.enum)}`);
  if (schema.type !== undefined && ![schema.type].flat().some((x) => fits(x as string, value))) { say(`must be ${[schema.type].flat().join(' or ')}, not ${typeOf(value)}`); return out; }
  if (typeof value === 'string') {
    if (typeof schema.pattern === 'string' && !new RegExp(schema.pattern, 'u').test(value)) say(`"${value.slice(0, 80)}" does not have the form ${schema.pattern}`);
    if (value.length < Number(schema.minLength ?? 0) || value.length > Number(schema.maxLength ?? Infinity)) say('has a wrong length');
  }
  if (typeof value === 'number' && (value < Number(schema.minimum ?? -Infinity) || value > Number(schema.maximum ?? Infinity))) say('is outside its range');
  if (Array.isArray(value)) {
    if (value.length < Number(schema.minItems ?? 0) || value.length > Number(schema.maxItems ?? Infinity)) say(`has ${value.length} items`);
    if (schema.items) value.forEach((x, i) => schemaFaults(schema.items as Schema, x, root, `${place}[${i}]`, out));
  } else if (value && typeof value === 'object') {
    const props = (schema.properties ?? {}) as Record<string, Schema>;
    for (const key of (schema.required ?? []) as string[]) if (!Object.hasOwn(value, key)) say(`has no "${key}"`);
    for (const [key, x] of Object.entries(value)) {
      if (Object.hasOwn(props, key)) schemaFaults(props[key]!, x, root, `${place}.${key}`, out);
      else if (schema.additionalProperties === false) say(`has "${key}", which the description does not name`);
      else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') schemaFaults(schema.additionalProperties as Schema, x, root, `${place}.${key}`, out);
    }
  }
  return out;
}

type Operation = { operationId?: string; parameters?: { name?: string; in?: string; required?: boolean; schema?: Schema }[]; responses?: Record<string, { description?: string; content?: Record<string, { schema?: Schema }> }>; requestBody?: { content?: Record<string, { schema?: Schema }> } };
type Doc = { openapi?: string; info?: { title?: string; version?: string }; servers?: { url?: string }[]; paths?: Record<string, Record<string, Operation>>; components?: { schemas?: Record<string, Schema> } };

/** What is wrong with the form of an OpenAPI 3.1 document: what the specification asks for, every reference, every parameter of a path, and every word of a schema. */
export function openapiFaults(doc: Doc): string[] {
  const out: string[] = [];
  if (!/^3\.1\.\d+$/.test(doc.openapi ?? '')) out.push('"openapi" is not 3.1.x');
  if (!doc.info?.title || !doc.info.version) out.push('"info" needs a title and a version');
  const walk = (s: unknown, place: string): void => {
    if (!s || typeof s !== 'object') { out.push(`${place}: no schema`); return; }
    const schema = s as Schema;
    for (const word of Object.keys(schema)) if (!WORDS.has(word)) out.push(`${place}: the word "${word}" is not known`);
    if (typeof schema.$ref === 'string') try { at(doc, schema.$ref); } catch (e) { out.push(`${place}: ${(e as Error).message}`); }
    for (const [k, x] of Object.entries((schema.properties ?? {}) as object)) walk(x, `${place}.${k}`);
    for (const k of (schema.required ?? []) as string[]) if (!Object.hasOwn((schema.properties ?? {}) as object, k)) out.push(`${place}: "${k}" is required and not described`);
    if (schema.items) walk(schema.items, `${place}[]`);
    if (typeof schema.additionalProperties === 'object') walk(schema.additionalProperties, `${place}{}`);
  };
  for (const [name, s] of Object.entries(doc.components?.schemas ?? {})) walk(s, name);
  const seen = new Set<string>();
  for (const [path, methods] of Object.entries(doc.paths ?? {})) {
    if (!path.startsWith('/')) out.push(`${path}: a path begins with "/"`);
    for (const [method, op] of Object.entries(methods)) {
      const place = `${method} ${path}`;
      if (!op.operationId || seen.has(op.operationId)) out.push(`${place}: no operationId of its own`);
      seen.add(op.operationId ?? '');
      const named = [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]).sort();
      const given = (op.parameters ?? []).filter((p) => p.in === 'path');
      if (JSON.stringify(named) !== JSON.stringify(given.map((p) => p.name).sort()) || given.some((p) => p.required !== true)) out.push(`${place}: the parameters of the path are not those that it describes`);
      for (const p of op.parameters ?? []) walk(p.schema, `${place} ${p.name}`);
      if (!Object.keys(op.responses ?? {}).length) out.push(`${place}: no answer`);
      for (const [code, r] of Object.entries(op.responses ?? {})) { if (!r.description) out.push(`${place} ${code}: no description`); for (const c of Object.values(r.content ?? {})) walk(c.schema, `${place} ${code}`); }
      for (const c of Object.values(op.requestBody?.content ?? {})) walk(c.schema, `${place} body`);
    }
  }
  if (!Object.keys(doc.paths ?? {}).length) out.push('no path');
  return out;
}
