// What a page of contested or painful history has to say, as data (docs/engineering/08-editorial-method.md): the agreed core and the
// labelled accounts in their fixed order, a tension card, and the notice of a quiet page. The words of the interface come from
// site/strings; a text arrives as finished HTML, because its citations are numbered while it is read. Nothing here has a look.
import { frameOf, perspectives, formOf, openTensions, tensions, type Matter } from '../lib/frames.ts';
import { hasPage } from '../lib/floor.ts';
import type { Raw } from '../lib/html.ts';
import { anchorHeadings, type Leaves, line, type Notes, prose, stripCites } from '../lib/prose.ts';
import { raw } from '../lib/html.ts';
import type { Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';

/** One labelled account. `form` is the form of its label (schema/perspectives.json): "finding", "official". `notes` are the numbers of its sources. */
export type Perspective = { label: string; form: string; text: Raw; notes: number[] };
export type FrameView = {
  /** The kind of the frame, A to G. */
  kind: string;
  core: { title: string; text: Raw };
  /** In the order of the frame. A page shows all of them, in this order. */
  accounts: { title: string; list: Perspective[] };
  /** What stands after the accounts: how the event is remembered. */
  after?: Raw;
};

const notesIn = (html: Raw): number[] => [...new Set([...html.s.matchAll(/href="#src-(\d+)"/g)].map((m) => Number(m[1])))];

/** The agreed core of a framed record or of one part of a framed story, then each account under its label. Nothing for a page without a frame. The labels are held to the frame: one too many, too few or twice stops the build. */
export function frameView(id: string, m: Matter, notes: Notes, leaves?: Leaves): FrameView | undefined {
  const f = frameOf(id);
  if (!f) return undefined;
  const { forms } = perspectives();
  const core = raw(anchorHeadings(prose(m.text, notes, 1, leaves).s, notes.anchors));
  if (m.views.length !== f.labels.length) throw new Error(`${id}: the text has ${m.views.length} labelled accounts and its frame lists ${f.labels.length}; run the check "frames"`);
  const list = f.labels.map((label): Perspective => {
    const v = m.views.find((x) => x.label === label);
    if (!v) throw new Error(`${id}: the text has no account under the label "${label}" of its frame; run the check "frames"`);
    const text = prose(v.text, notes, 2, leaves);
    return { label, form: formOf(label, forms)?.form ?? '', text, notes: notesIn(text) };
  });
  return { kind: f.kind, core: { title: t('frame.core'), text: core }, accounts: { title: t('story.views'), list }, ...(m.after ? { after: raw(anchorHeadings(prose(m.after, notes, 1, leaves).s, notes.anchors)) } : {}) };
}

/** What the page of a framed subject says of itself: the mark of a quiet page, the sentence on the order, the one on the verdict, and the way out, which is the last line of the page. */
export type QuietNotice = { tone: 'quiet'; order: string; verdict: string; wayOut: { text: string; label: string; href: string } };
export function quietNotice(store: Pick<Store, 'byId' | 'schema'>, id: string): QuietNotice | undefined {
  const f = frameOf(id);
  if (!f) return undefined;
  const to = store.byId.get(f.way_out);
  if (!to || !hasPage(store, to)) throw new Error(`${id}: the way out of its frame is ${f.way_out}, which has no page in the museum`);
  return { tone: 'quiet', order: t('frame.order'), verdict: t('story.views.note'), wayOut: { text: t('frame.wayOut'), label: to.label, href: to.url } };
}

/** A tension card: the question, what is agreed, what is open, and the readings side by side, each with its label and the numbers of its sources. */
export type TensionView = {
  slug: string; question: string;
  agreed: { title: string; text: Raw }; open: { title: string; text: Raw };
  /** `notes` are the numbers of the sources of a reading that its text does not cite itself. */
  readings: { title: string; list: { label: string; form: string; says: Raw; notes: number[] }[] };
  verdict: string;
};
/** The card of a slug, or nothing while it waits for its second reader: the page then has no trace of it. */
export function tensionView(slug: string, notes: Notes, card = openTensions().get(slug)): TensionView | undefined {
  if (!card) { if (tensions().has(slug)) return undefined; throw new Error(`the museum has no card content/tensions/${slug}.json`); }
  const { forms } = perspectives();
  // The markers of the texts become numbers in the order in which the card is read; the question is a heading and shows none.
  const [agreed, open] = [line(card.agreed, notes), line(card.open, notes)];
  return {
    slug, question: stripCites(card.question), agreed: { title: t('tension.agreed'), text: agreed }, open: { title: t('tension.open'), text: open },
    readings: { title: t('tension.readings'), list: card.readings.map((r) => {
      const says = line(r.says, notes);
      const cited = new Set(notesIn(says).map((n) => notes.list[n - 1]!.id));
      return { label: r.label, form: formOf(r.label, forms)?.form ?? '', says, notes: r.sources.filter((id) => !cited.has(id)).map((id) => notes.add({ id })) };
    }) },
    verdict: t('story.views.note'),
  };
}
