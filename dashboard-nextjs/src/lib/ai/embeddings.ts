/**
 * Lightweight, dependency-free semantic retrieval used for the demo.
 *
 * In production on Neev this is replaced by the platform's embedding model +
 * vector store (the interface — `index()` / `search()` — stays the same).
 * Here we use TF-IDF vectors with cosine similarity, which is good enough to
 * link circulars <-> policies/SOPs and to answer questions over the corpus.
 */

const STOP = new Set(
  "a an the of to in on for and or is are be as at by with from this that shall must not no any all within per into its it banks bank customer".split(
    " "
  )
);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

export interface IndexedDoc<T> {
  ref: T;
  tf: Map<string, number>;
}

export interface VectorIndex<T> {
  docs: IndexedDoc<T>[];
  idf: Map<string, number>;
}

export function buildIndex<T>(items: T[], getText: (t: T) => string): VectorIndex<T> {
  const docs: IndexedDoc<T>[] = items.map((ref) => {
    const tokens = tokenize(getText(ref));
    const tf = new Map<string, number>();
    for (const tk of tokens) tf.set(tk, (tf.get(tk) ?? 0) + 1);
    // normalise term frequency
    const max = Math.max(1, ...tf.values());
    for (const [k, v] of tf) tf.set(k, v / max);
    return { ref, tf };
  });

  const df = new Map<string, number>();
  for (const d of docs) for (const k of d.tf.keys()) df.set(k, (df.get(k) ?? 0) + 1);
  const idf = new Map<string, number>();
  const N = docs.length || 1;
  for (const [k, v] of df) idf.set(k, Math.log(1 + N / v));

  return { docs, idf };
}

function vectorize(tf: Map<string, number>, idf: Map<string, number>): Map<string, number> {
  const v = new Map<string, number>();
  for (const [k, t] of tf) v.set(k, t * (idf.get(k) ?? Math.log(2)));
  return v;
}

export function cosine(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const v of a.values()) na += v * v;
  for (const v of b.values()) nb += v * v;
  const [small, large] = a.size < b.size ? [a, b] : [b, a];
  for (const [k, v] of small) {
    const w = large.get(k);
    if (w) dot += v * w;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export interface SearchHit<T> {
  ref: T;
  score: number;
}

export function search<T>(
  index: VectorIndex<T>,
  query: string,
  topK = 5
): SearchHit<T>[] {
  const qtokens = tokenize(query);
  const qtf = new Map<string, number>();
  for (const tk of qtokens) qtf.set(tk, (qtf.get(tk) ?? 0) + 1);
  const qv = vectorize(qtf, index.idf);
  const hits = index.docs.map((d) => ({
    ref: d.ref,
    score: cosine(qv, vectorize(d.tf, index.idf)),
  }));
  return hits.sort((x, y) => y.score - x.score).slice(0, topK);
}

/** Similarity between two pre-tokenised docs already in an index. */
export function similarity<T>(
  index: VectorIndex<T>,
  a: IndexedDoc<T>,
  b: IndexedDoc<T>
): number {
  return cosine(vectorize(a.tf, index.idf), vectorize(b.tf, index.idf));
}
