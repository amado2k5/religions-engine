import assert from 'node:assert/strict';
import { test } from 'node:test';
import { licenceProblems } from '../tools/check/media.ts';
import { asksMore, COPY, DATA_ONLY, licenceDisagreements, normaliseLicence, ownLicenceFaults, statementsOf } from '../tools/ingest/lib/licence.ts';
import { mergeSchema, schema } from '../tools/lib/schema.ts';

const classes = schema('licences').classes as Record<string, { copy: boolean }>;

const cases: [string, string, boolean][] = [
  ['CC0 1.0 (The Met Open Access, isPublicDomain=true)', 'cc0', true],
  ['Public domain', 'pd', true],
  ['Public Domain Mark', 'pd', true],
  ['Public domain (published before 1931; US)', 'pd', true],
  ['CC BY-SA 4.0', 'cc-by-sa', true],
  ['CC BY-SA 3.0 igo', 'cc-by-sa', true],
  ['CC BY 3.0 IGO', 'cc-by', true],
  ['Creative Commons Attribution 3.0 IGO', 'cc-by', true],
  ['CC BY-NC-SA 3.0 IGO', 'nc', false],
  // Without a version nobody knows which licence of an intergovernmental organisation is meant.
  ['CC BY-IGO', 'unknown', false],
  ['CC-BY-IGO', 'unknown', false],
  ['CC BY IGO', 'unknown', false],
  ['IGO licence', 'unknown', false],
  ['Attribution 4.0 International (CC BY 4.0)', 'cc-by', true],
  ['cc-by-4.0 (Zenodo record 15806808, DOI 10.5281/zenodo.15806808)', 'cc-by', true],
  ['CC-BY', 'cc-by', true],
  // On Wikimedia Commons this is the short name of "no known copyright restrictions".
  ['No restrictions', 'no-known-restrictions', false],
  ['gov-work', 'pd', true],
  ['OGL', 'ogl', true],
  ['ODbL 1.0 (OpenStreetMap contributors)', 'odbl', false],
  // Sentences as the manifests of a harvest write them.
  ['Official text, excluded from protection by the law of Testland, Art. 8', 'official', true],
  ['Official document, excluded from protection by the law of Testland, Art. 8', 'official', true],
  // The text of a law, as a state published it.
  ['Official text of a law', 'law-text', true],
  ['Official text of the Constitution of Testland (Official Gazette 12)', 'law-text', true],
  ['Official French text of the treaty', 'law-text', true],
  ['Official translation of the official text of a law', 'law-text', true],
  ['Official text of a law, in the translation of a private person', 'read-only', false],
  ['Official text of a law; non-commercial use only', 'nc', false],
  ['Official text of the Constitution of the Republic of Testland, 5 May 1991', 'law-text', true],
  ['Official text of Law No. 28 of 2014 on Copyright', 'law-text', true],
  ['Official text of the 1950 Treaty, published in the Official Gazette of Testland, no. 12 of 1951', 'law-text', true],
  ['Official text of a law, excluded from protection by the law of Testland, Art. 8', 'law-text', true],
  ['Texte officiel de la constitution du Testland', 'law-text', true],
  // The statement is the phrase and nothing else: what somebody made of the law is theirs.
  ...['Official text of the Acts of the Apostles', 'Official text of the law on copyright reworded Jane Doe', 'English version of the official text of the constitution, by Jane Doe', 'English rendering by Jane Doe of the official text of the constitution', 'Rendering of the official text of the law', 'Annotated edition of the official text of the constitution with commentary by Jane Doe',
    'Not the official text of the law', 'This is not the official text of a law', 'Unofficial text of the law; see the official text of the law', 'Official text of the constitution, Jane Doe', 'Official text of the constitution (Jane Doe)', 'Official text of the constitution by Jane Doe',
    'Official text of the constitution of Testland by Jane Doe', 'Official text of the constitution, version of Jane Doe', 'Official text of the annotated constitution', 'Official text of a law, edited', 'Official student text of the law', 'Based on the official text of the law', 'Official text of a law; ترجمة',
    'traducción de Jane Doe: Official text of the constitution', 'Übersetzung von Jane Doe: official text of the constitution', 'Official text of the constitution, vertaling Jane Doe', 'Official text of the constitution, terc\u00fcme Jane Doe',
    'Version anglaise du texte officiel de la constitution', 'Texte officiel de la constitution, par Jane Doe', 'Official text of the law, excluded from protection by the law of Testland, Art. 8; rendering Jane Doe'].map((s): [string, string, boolean] => [s, 'unknown', false]),
  ['Text of a law', 'unknown', false],
  ['Official text, excluded from protection by the law of Testland, Art. 8; PDF prepared by the Constitute Project (its terms not checked)', 'read-only', false],
  ['Official text, excluded from protection by the law of Testland, Art. 8; transcription by the Digithèque MJP (Jean-Pierre Maury, Université de Perpignan); site terms not stated, so the transcription is read and cited, the text itself is official', 'read-only', false],
  ["Public domain in Testland by the author's death; US status not checked: read and cite, republish only after checking", 'read-only', false],
  ['Edition may be in copyright: read and cite only, never republish', 'read-only', false],
  ['Historic Hansard (UK Parliament); read and cite', 'read-only', false],
  ['CC BY-NC-SA 4.0', 'nc', false],
  ['CC BY-NC-ND', 'nc', false],
  ['', 'unknown', false],
  ['some unknown terms', 'unknown', false],

  // The restriction wins over every open word beside it.
  ['Creative Commons Attribution Non Commercial 4.0', 'nc', false],
  ['Attribution-No-Derivs 2.0', 'nc', false],
  ['Attribution-NonCommercial-ShareAlike 2.0 Generic (CC BY-NC-SA 2.0)', 'nc', false],
  ['Attribution-NoDerivs License', 'nc', false],
  ['Creative Commons Attribution, No Derivatives', 'nc', false],
  ['cc-by-nd-2.0', 'nc', false],
  ['CC BY 4.0, noncommercial use only', 'nc', false],
  ['Public domain, for personal use', 'nc', false],
  ['CC BY 4.0. All rights reserved.', 'read-only', false],
  ['CC BY 2.0; in copyright', 'read-only', false],
  ['Public domain? Fair use', 'read-only', false],
  ['Protected by copyright', 'read-only', false],
  ['Used with permission, CC BY', 'read-only', false],
  ['Public domain status unknown', 'unknown', false],
  ['Copyright status unknown', 'unknown', false],
  ['CC BY 4.0, author unknown', 'unknown', false],
  ['Public domain?', 'unknown', false],
  ['May be public domain', 'unknown', false],
  ['Might be CC BY 4.0', 'unknown', false],
  ['Possibly in the public domain', 'unknown', false],
  ['not public domain', 'read-only', false],
  ['This work is not in the public domain', 'read-only', false],
  ['no longer in the public domain', 'read-only', false],
  ['Public domain in the United States only', 'read-only', false],
  ['No known copyright restrictions', 'no-known-restrictions', false],
  ['No known restrictions on publication.', 'no-known-restrictions', false],
  ['The Library is unaware of any copyright restrictions', 'no-known-restrictions', false],
  ['No known copyright restrictions. All rights reserved', 'read-only', false],
  // French.
  ["Creative Commons Attribution - Pas d'utilisation commerciale 4.0 International", 'nc', false],
  ["Paternité - Pas d'Utilisation Commerciale - Pas de Modification 2.0", 'nc', false],
  ['Attribution - Pas de Modification 4.0 International', 'nc', false],
  ["Domaine public, réutilisation non commerciale", 'nc', false],
  ['Usage privé seulement', 'nc', false],
  ['Tous droits réservés', 'read-only', false],
  ['Droits réservés', 'read-only', false],
  ["Protégé par le droit d'auteur", 'read-only', false],
  ['Sous droits', 'read-only', false],
  ["N'est pas dans le domaine public", 'read-only', false],
  ['Domaine public en France', 'read-only', false],
  ['Domaine public incertain', 'unknown', false],
  ['Statut inconnu', 'unknown', false],
  ['Peut-être dans le domaine public', 'unknown', false],
  ["Aucune restriction de droit d'auteur connue", 'no-known-restrictions', false],
  ['Domaine public', 'pd', true],
  ["Mort il y a plus de 70 ans, domaine public", 'pd', true],
  ["N'est plus protégé par le droit d'auteur", 'pd', true],
  ['Attribution - Partage dans les Mêmes Conditions 4.0 International', 'cc-by-sa', true],
  ["Paternité - Partage à l'Identique 3.0", 'cc-by-sa', true],
  ['Creative Commons Attribution 4.0 International', 'cc-by', true],
  // Flickr.
  ['Attribution 2.0 Generic', 'cc-by', true],
  ['Some rights reserved: Attribution 2.0 Generic (CC BY 2.0)', 'cc-by', true],
  ['Certains droits réservés, CC BY-SA 2.0', 'cc-by-sa', true],
  ['Attribution-ShareAlike License', 'cc-by-sa', true],
  ['United States Government Work', 'pd', true],
  ['Public Domain Dedication (CC0)', 'cc0', true],
  ['https://www.flickr.com/commons/usage/', 'no-known-restrictions', false],
  // The addresses of Creative Commons.
  ['https://creativecommons.org/licenses/by/4.0/?ref=chooser-v1', 'cc-by', true],
  ['http://creativecommons.org/licenses/by-sa/3.0/deed.fr', 'cc-by-sa', true],
  ['https://creativecommons.org/licenses/by-nc/4.0/', 'nc', false],
  ['https://creativecommons.org/licenses/by-nd/2.0/', 'nc', false],
  ['https://creativecommons.org/licenses/by-nc-nd/4.0/', 'nc', false],
  ['https://creativecommons.org/publicdomain/zero/1.0/', 'cc0', true],
  ['https://creativecommons.org/publicdomain/mark/1.0/', 'pd', true],
  // The rights statements that Europeana uses: rightsstatements.org, and the older ones of its own.
  ['http://rightsstatements.org/vocab/InC/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/InC-OW-EU/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/InC-EDU/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/NoC-NC/1.0/', 'nc', false],
  ['http://rightsstatements.org/vocab/NoC-OKLR/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/NoC-US/1.0/', 'read-only', false],
  ['http://rightsstatements.org/vocab/NKC/1.0/', 'no-known-restrictions', false],
  ['http://rightsstatements.org/vocab/CNE/1.0/', 'unknown', false],
  ['http://rightsstatements.org/vocab/UND/1.0/', 'unknown', false],
  ['http://www.europeana.eu/rights/rr-f/', 'read-only', false],
  ['http://www.europeana.eu/rights/out-of-copyright-non-commercial/', 'nc', false],
  ['In Copyright - Educational Use Permitted', 'nc', false],
  ['No Copyright - Non-Commercial Use Only', 'nc', false],
  ['No Copyright - Other Known Legal Restrictions', 'read-only', false],
  ['No Copyright - United States', 'read-only', false],
  ['No Known Copyright', 'no-known-restrictions', false],
  ['Copyright Not Evaluated', 'unknown', false],
  ['Copyright Undetermined', 'unknown', false],
  // Wikimedia Commons.
  ['CC BY-SA 4.0,3.0,2.5,2.0,1.0', 'cc-by-sa', true],
  ['CC BY-SA 3.0 de', 'cc-by-sa', true],
  ['PD-old-100', 'pd', true],
  ['PD-Egypt', 'unknown', false],
  ['Copyrighted free use', 'read-only', false],
  ['Attribution', 'unknown', false],
  ['GFDL', 'unknown', false],
  // The open licences that providers wrote, by name only.
  ['Unicode License V3', 'open-attribution', true],
  ['Contains modified Copernicus Sentinel data 2021', 'open-attribution', true],
  ['Copernicus DEM licence', 'unknown', false],
  ['Creative Commons', 'unknown', false],
  ['Free to use', 'unknown', false],
  ['official', 'official', true],
  ['read-only', 'read-only', false],
];

test('licence strings map to classes', () => {
  for (const [raw, cls, copy] of cases) {
    const got = normaliseLicence(raw);
    assert.equal(got.cls, cls, raw);
    assert.equal(got.copy, copy, raw);
    // The class is a class of the museum, and the museum says the same about copying.
    assert.ok(classes[cls], `schema/licences.json has no class ${cls}`);
    assert.equal(classes[cls]!.copy, copy, `${cls}: schema/licences.json and the reader of licences disagree about copying`);
  }
});

test('the version is kept when the string has one', () => {
  assert.equal(normaliseLicence('CC BY-SA 3.0').version, '3.0');
  assert.equal(normaliseLicence('CC BY 2.5').version, '2.5');
});

// The second reader of order E-11, step 1, found the first ones of each list. A line that nobody can sort is closed.
const says = (s: string) => { const l = normaliseLicence(s); return l.version ? `${l.cls} ${l.version}` : l.cls; };
test('a line that asks to share alike is never CC0, CC BY or the ODbL', () => {
  for (const [s, is] of [
    ['Data CC0, text CC BY-SA 4.0', 'cc-by-sa 4.0'], ['Text: CC BY-SA 4.0. Data: ODbL', 'unknown'], ['Creative Commons Attribution, Share Alike 4.0', 'cc-by-sa 4.0'],
    ['CC BY 4.0 ShareAlike', 'unknown'], ['CC-BY(-SA) 4.0', 'unknown'],
    ['CC BY[-SA] 4.0', 'unknown'], ['CC BY 4.0, SA', 'unknown'], ['CC BY 4.0; derivatives under the same licence', 'unknown'], ['CC BY 4.0. Weitergabe unter gleichen Bedingungen', 'unknown'],
    ['CC BY 4.0 CompartirIgual', 'unknown'], ['CC BY 4.0 - AynıLisanslaPaylaş', 'unknown'], ['CC BY 4.0 BerbagiSerupa', 'unknown'], ['CC BY 4.0 المشاركة بالمثل', 'unknown'],
    ['CC0; share alike', 'unknown'], ['CC0 (texts BY-SA 4.0)', 'unknown'], ['CC0/CC_BY_SA_4.0', 'cc-by-sa 4.0'], ['CC BY 2.5 or GFDL', 'unknown'], ['Public domain, share alike', 'unknown'],
    ['ODbL; texts under ShareAlike 4.0', 'unknown'], ['Data: ODbL. Text: share alike.', 'unknown'], ['Open Database License; Creative Commons ShareAlike', 'unknown'],
  ] as const) assert.equal(says(s), is, s);
  // The ODbL asks to share alike itself, and a manifest says so beside its name.
  for (const s of ['ODbL 1.0, attribution and share-alike', 'Open Data Commons Open Database License 1.0 (geoBoundaries metadata, boundaryLicense); share-alike; from OpenStreetMap',
    'Open Database License (ODC-ODbL); ODbL share-alike: a derived database must be shared under ODbL']) assert.equal(says(s), 'odbl 1.0', s);
});

test('of two open licences in one line the stricter one counts, and two that do not fit together are none', () => {
  for (const [s, is] of [['CC BY 4.0 / CC0', 'cc-by 4.0'], ['mixed (PDM / CC0 / CC BY)', 'cc-by'], ['ODbL 1.0 (OpenStreetMap contributors; joined with Wikidata, CC0)', 'odbl 1.0'], ['OGL v3.0, CC0', 'ogl 3.0'],
    ['Data ODbL, photos CC BY 4.0', 'unknown'], ['CC BY-SA 4.0 and OGL v3.0', 'unknown'], ['CC0 for the data, BY 4.0 for the texts', 'unknown']] as const) assert.equal(says(s), is, s);
});

test('a line that forbids commercial use, or speaks of it without allowing it, is not open for any caller', () => {
  for (const s of ['CC BY-SA 4.0; commercial use prohibited', 'CC BY-SA 4.0, nicht kommerziell', 'CC BY-SA 4.0; kommerzielle Nutzung untersagt', 'CC BY-SA 4.0, usage commercial interdit', 'CC BY-SA 4.0 (gayri ticari)',
    'CC BY-SA 4.0, غير تجاري', 'CC BY-SA 4.0. For commercial use contact us', 'CC BY-SA 4.0. Any use, including commercial, is prohibited', 'CC BY 4.0, for non-profit use', 'CC0, not for sale']) {
    assert.equal(says(s), 'nc', s);
    assert.equal(normaliseLicence(s).copy, false, s);
  }
  for (const s of ['CC BY-SA 4.0. Alle Rechte vorbehalten', 'CC BY 4.0. Bütün hakları saklıdır']) assert.equal(says(s), 'read-only', s);
  assert.equal(says('CC BY-SA 4.0. Any use, also commercial'), 'cc-by-sa 4.0');
});

test('the holder of an object may ask for more than the licence line, and then its picture is not copied', () => {
  for (const [line, holder, more] of [['CC BY 4.0', 'CC BY-SA 4.0', true], ['Public Domain Mark', 'cc-by-sa', true], ['CC0', 'cc-by', true], ['CC BY 4.0', 'CC BY 4.0 ShareAlike', true], ['CC BY-SA 4.0', 'CC BY-SA 3.0', true],
    ['CC BY-SA 4.0', 'CC BY-SA 4.0', false], ['CC BY 4.0', 'cc-by', false], ['CC0', 'pdm', false], ['Public Domain Mark', 'cc-0', false], ['CC BY-SA 4.0', 'cc0', false]] as const) assert.equal(asksMore(normaliseLicence(line), holder), more, `${line} / ${holder}`);
});

test('the version is that of the licence beside which it stands', () => {
  for (const [s, is] of [['PHOIBLE 2.0, CC BY-SA 3.0', 'cc-by-sa 3.0'], ['GFDL 1.2; CC BY-SA 3.0', 'cc-by-sa 3.0'], ['CC BY 3.0 (data), CC BY-SA 4.0 (texts)', 'cc-by-sa 4.0'],
    ['CC BY-SA 3.0 (PHOIBLE 2.0 data; repository cldf-datasets/phoible lists CC BY 4.0)', 'cc-by-sa 3.0'], ['Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)', 'cc-by-sa 4.0'],
    ['CC BY-SA International 4.0', 'cc-by-sa 4.0'], ['CC BY-SA, version 4.0', 'cc-by-sa 4.0'], ['CC BY-SA 4.0,3.0,2.5', 'cc-by-sa 4.0'], ['CC BY-SA 3.0 DE', 'cc-by-sa 3.0'],
    // No version stands beside the name, or two do: none is given, and the gate copies nothing.
    ['CC BY-SA, PHOIBLE 2.0', 'cc-by-sa'], ['CC BY-SA version 2.0 of the dataset', 'cc-by-sa'], ['CC BY-SA 3.0 (texts), CC BY-SA 4.0 (data)', 'cc-by-sa'], ['CC BY 4.0; tables CC BY 3.0', 'cc-by']] as const) assert.equal(says(s), is, s);
});

test('"Not in copyright" is the public domain, and "In copyright" is not', () => {
  assert.equal(normaliseLicence('Not in copyright').cls, 'pd');
  assert.equal(normaliseLicence('NOT_IN_COPYRIGHT'.replaceAll('_', ' ')).cls, 'pd');
  assert.equal(normaliseLicence('In copyright').cls, 'read-only');
  assert.equal(normaliseLicence('May be in copyright').cls, 'read-only');
});

test('only the classes that the engine names are copied, and a licence of data is none of them', () => {
  assert.deepEqual(Object.keys(classes).filter((c) => classes[c]!.copy).sort(), [...COPY].sort());
  assert.deepEqual(Object.entries(schema('licences').classes as Record<string, { data?: boolean }>).filter(([, c]) => c.data).map(([id]) => id), [...DATA_ONLY]);
  for (const c of DATA_ONLY) assert.equal(classes[c]!.copy, false);
  // The class of the providers' own licences names each one, and the reader takes no other.
  for (const name of schema('licences').classes['open-attribution'].licences as string[]) assert.equal(normaliseLicence(name).cls, 'open-attribution', name);
});

const base = schema('licences') as { classes: Record<string, unknown> };
test('a museum adds classes that are not copied and the law of the class official, and nothing more', () => {
  const merge = (own: object) => () => mergeSchema('licences', base, { classes: own });
  const law = { law: 'Testland, Copyright Act, Art. 8', law_source: 'https://law.example/8' };
  assert.doesNotThrow(merge({ official: law, 'pd-testland': { label: 'Public domain in Testland', copy: false } }));
  assert.throws(merge({ 'cc-by-nc': { label: 'CC BY-NC', copy: true } }), /must say "copy": false/);
  assert.throws(merge({ 'cc-by-nc': { label: 'CC BY-NC' } }), /must say "copy": false/);
  assert.throws(merge({ own: { label: 'Own', copy: false, data: true } }), /only a class of the engine is taken as data/);
  assert.throws(merge({ nc: { copy: true } }), /class "nc" is the engine's/);
  assert.throws(merge({ official: { ...law, note: 'x' } }), /and not "note"/);
  assert.throws(merge({ odbl: { copy: true } }), /class "odbl" is the engine's/);
  assert.deepEqual(ownLicenceFaults(base, { classes: {} }), []);
  assert.equal(ownLicenceFaults(base, { extra: {} } as never).length, 1);
});

test('every statement that a record keeps agrees with its licence class', () => {
  const rec = (lic: string, licence?: string, x?: Record<string, unknown>) => ({ id: 'media/x', lic, ...(licence ? { facts: [{ k: 'licence', v: licence }] } : {}), ...(x ? { x } : {}) });
  for (const good of [
    rec('cc-by', 'CC BY 4.0'), rec('cc-by', 'CC BY 4.0', { licence_url: 'https://creativecommons.org/licenses/by/4.0/' }), rec('cc-by-sa', 'CC BY-SA 4.0,3.0', { licence_url: 'https://creativecommons.org/licenses/by-sa/3.0/' }),
    rec('pd'), rec('pd', 'Public domain'), rec('us-gov', 'United States Government Work'), rec('nc', 'CC BY-NC 4.0'), rec('read-only', 'Unknown'), rec('withdrawn', 'CC BY 4.0'), rec('odbl', undefined, { terms: 'ODbL 1.0' }), rec('open-attribution', undefined, { terms: 'Unicode License V3' }),
    rec('official', undefined, { basis: 'harvest: official' }), rec('read-only', undefined, { basis: 'harvest list a: read-only' }), { id: 'event/x', facts: [{ k: 'terms', v: 'peace' }] },
  ]) assert.deepEqual(licenceDisagreements(good), [], JSON.stringify(good));
  for (const [bad, says] of [
    [rec('cc-by', 'CC BY-NC-ND 4.0'), 'nc'], [rec('cc-by', 'CC BY-SA 4.0'), 'cc-by-sa'], [rec('pd', 'No known copyright restrictions'), 'no-known-restrictions'], [rec('cc-by', 'some words'), 'unknown'], [rec('read-only', 'CC BY 4.0'), 'cc-by'],
    [rec('cc-by', 'CC BY 4.0', { licence_url: 'https://creativecommons.org/licenses/by-nc/4.0/' }), 'nc'], [rec('pd', undefined, { rights: '© The Trustees' }), 'unknown'], [rec('cc0', undefined, { 'rights statement': 'http://rightsstatements.org/vocab/InC/1.0/' }), 'read-only'],
    [rec('cc-by', undefined, { terms: 'ODbL 1.0' }), 'odbl'], [rec('pd', undefined, { basis: 'harvest: May be in copyright' }), 'read-only'],
  ] as const) {
    const out = licenceDisagreements(bad);
    assert.equal(out.length, 1, JSON.stringify(bad));
    assert.match(out[0]!, new RegExp(`reads as "${says}"$`));
  }
  assert.match(licenceDisagreements(rec('cc-by', 'CC BY 4.0', { licence_url: 'https://creativecommons.org/licenses/by/2.0/' })).join(), /two versions of the licence/);
  assert.equal(statementsOf(rec('cc-by', 'CC BY 4.0', { licence_url: 'a', rights: ['b', 'c'], set: 'd' })).length, 4);
});

test('a media record under the licence of data fails, and so does one without known restrictions', () => {
  for (const [lic, bad] of [['odbl', true], ['no-known-restrictions', true], ['open-attribution', false], ['cc-by', false]] as const) {
    const rec = { id: 'media/x', kind: 'image', label: 'X', lic, credit: 'A', page: 'https://example.org/x', src: [{ id: 'source/x' }], prov: { by: 'test', v: 1 } };
    const found = licenceProblems([{ file: 'data/media/a.jsonl', line: 1, rec }], [], { packs: [], lines: [] }, classes).filter((p) => /does not allow copying/.test(p.message));
    assert.equal(found.length === 1, bad, lic);
  }
});
