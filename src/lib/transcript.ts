/**
 * Continuous recognition delivers one sentence in several pieces (a pause after "Hi," ends a piece).
 * These are joined back into what the visitor said. The words are not altered.
 */
export interface Segment {
  /** The recogniser's guesses for this piece, best first. */
  alternatives: string[];
  /** 0 = not reported. */
  confidence: number;
}

export interface HeardResult { text: string; alternatives: string[]; confidence: number }

/** Some Android browsers repeat everything heard so far in each new piece. */
function withoutRepeats(segments: Segment[]): Segment[] {
  const key = (s: Segment) => (s.alternatives[0] ?? "").trim().toLowerCase();
  const out: Segment[] = [];
  for (const s of segments) {
    if (!key(s)) continue;
    const last = out[out.length - 1];
    if (last && `${key(s)} `.startsWith(`${key(last)} `)) out[out.length - 1] = s;
    else out.push(s);
  }
  return out;
}

export function joinSegments(segments: Segment[]): HeardResult {
  const parts = withoutRepeats(segments);
  const guess = (n: number) => parts.map((s) => (s.alternatives[n] ?? s.alternatives[0]).trim()).filter(Boolean).join(" ");
  const text = guess(0);
  const count = Math.max(0, ...parts.map((s) => s.alternatives.length));
  const alternatives = [...new Set(Array.from({ length: Math.max(0, count - 1) }, (_, i) => guess(i + 1)))].filter((a) => a && a !== text);
  // Longer pieces count for more.
  const rated = parts.filter((s) => s.confidence > 0).map((s) => ({ c: s.confidence, n: s.alternatives[0].trim().length }));
  const length = rated.reduce((sum, r) => sum + r.n, 0);
  return { text, alternatives, confidence: length ? rated.reduce((sum, r) => sum + r.c * r.n, 0) / length : 0 };
}
