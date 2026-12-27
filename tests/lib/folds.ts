// The spellings that Testland's names share (fixture/schema/search.json): Arabic names in Latin letters, in English and in French.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Rules } from '../../site/scripts/search-keys.js';

const { folds, article } = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'fixture', 'schema', 'search.json'), 'utf8')) as Required<Pick<Rules, 'folds' | 'article'>>;
export const FOLDS: Required<Pick<Rules, 'folds' | 'article'>> = { folds, article };
