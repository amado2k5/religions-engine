// The test museum has no design of its own: it uses the reference theme (the check `own-design` allows it here alone).
import type { Museum } from '../../site/kit/museum.ts';
import reference from '../../site/reference/museum.ts';

// Testland shows its areas as shires, and of its topics the scripts alone at an address of their own: the tests and the
// checks see a whole class and a part of a class that `standsFor` places.
export default { ...reference, standsFor: { area: (r) => `/shire/${r.slug}/`, topic: (r) => (r.kind === 'script' ? `/script/${r.slug}/` : null) } } satisfies Museum;
