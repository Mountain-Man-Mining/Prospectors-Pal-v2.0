// Turns the photo result + the user's field-test answers into a ranked
// answer, a confidence band computed from the evidence, and the single most
// useful next test. Runs entirely on the device (works offline).

import { MINERAL_BY_ID, Mineral, StreakAnswer } from './minerals';
import type { ModelCandidate, ModelResult } from './types';

export type TestId = 'magnet' | 'heft' | 'hardness' | 'streak' | 'malleable' | 'acid';

export interface TestDef {
  id: TestId;
  title: string;
  how: string;
  options: { value: string; label: string }[];
}

// Ordered easiest first; this order breaks ties when choosing the next test.
export const TESTS: TestDef[] = [
  { id: 'magnet', title: 'Magnet test', how: 'Hold a fridge magnet against the specimen.',
    options: [{ value: 'none', label: 'No pull' }, { value: 'weak', label: 'Weak pull' }, { value: 'strong', label: 'Snaps on' }] },
  { id: 'heft', title: 'Heft test', how: 'Bounce it in your palm. Compare with an ordinary rock of the same size.',
    options: [{ value: 'normal', label: 'Normal' }, { value: 'heavy', label: 'Heavy' }, { value: 'very', label: 'Very heavy' }] },
  { id: 'hardness', title: 'Scratch test', how: 'Try to scratch a fresh surface. Start soft and work up.',
    options: [
      { value: 'nail', label: 'Fingernail scratches it' },
      { value: 'coin', label: 'Copper coin scratches it, fingernail doesn\'t' },
      { value: 'knife', label: 'Steel knife scratches it, coin doesn\'t' },
      { value: 'hard', label: 'Knife won\'t scratch it' },
    ] },
  { id: 'streak', title: 'Streak test', how: 'Rub it on the back of an unglazed tile. What color is the powder line?',
    options: [
      { value: 'white', label: 'White / no mark' }, { value: 'gray', label: 'Gray to black' },
      { value: 'greenblack', label: 'Greenish-black' }, { value: 'redbrown', label: 'Red-brown' },
      { value: 'brown', label: 'Yellow-brown' }, { value: 'green', label: 'Green' },
      { value: 'blue', label: 'Blue' }, { value: 'metal', label: 'Gold, copper or silver smear' },
    ] },
  { id: 'malleable', title: 'Pin test', how: 'Press a pin or knife point into it. Does it dent like soft metal, or chip and crumble?',
    options: [{ value: 'yes', label: 'Dents / flattens' }, { value: 'no', label: 'Chips or won\'t dent' }] },
  { id: 'acid', title: 'Fizz test', how: 'Put a drop of vinegar (or dilute acid) on it and watch closely.',
    options: [{ value: 'fizz', label: 'Fizzes' }, { value: 'nofizz', label: 'No fizz' }] },
];

export const TEST_BY_ID = Object.fromEntries(TESTS.map((t) => [t.id, t])) as Record<TestId, TestDef>;

export type Answers = Partial<Record<TestId, string>>;

// ── What answers each mineral is consistent with ────────────────────────────

const HARDNESS_BRACKETS: Record<string, [number, number]> = {
  nail: [0, 2.5], coin: [2.5, 3.5], knife: [3.5, 5.5], hard: [5.5, 10],
};
const HARDNESS_ORDER = ['nail', 'coin', 'knife', 'hard'];
const HEFT_ORDER = ['normal', 'heavy', 'very'];
const MAGNET_ORDER = ['none', 'weak', 'strong'];

function heftFor(sg: number): string[] {
  const out = new Set<string>();
  const tol = 0.4;
  if (sg < 3.4 + tol) out.add('normal');
  if (sg > 3.4 - tol && sg < 6 + tol) out.add('heavy');
  if (sg > 6 - tol) out.add('very');
  return [...out];
}

function hardnessFor(h: [number, number]): string[] {
  const tol = 0.25;
  return HARDNESS_ORDER.filter((k) => {
    const [lo, hi] = HARDNESS_BRACKETS[k];
    return h[0] <= hi + tol && h[1] >= lo - tol;
  });
}

/** Set of answers consistent with this mineral for a test, or null if the test doesn't apply. */
export function expected(m: Mineral, test: TestId): string[] | null {
  switch (test) {
    case 'magnet': return m.magnet;
    case 'heft': return m.sg == null ? null : heftFor(m.sg);
    case 'hardness': return m.hardness ? hardnessFor(m.hardness) : null;
    case 'streak': return m.streak as StreakAnswer[] | null;
    case 'malleable': return m.malleable == null ? null : [m.malleable ? 'yes' : 'no'];
    case 'acid':
      if (m.acid == null) return null;
      return m.acid === 'yes' ? ['fizz'] : m.acid === 'no' ? ['nofizz'] : ['fizz', 'nofizz'];
  }
}

// Ordered tests are judged by distance: one step off (heft, hardness, magnet
// strength) is a soft miss, because people judge these roughly. Two steps off,
// or any miss on streak/pin/fizz, rules the candidate out.
function distance(test: TestId, answer: string, ok: string[], m: Mineral): number {
  if (ok.includes(answer)) return 0;
  if (test === 'hardness' && m.hardness) {
    // Judge by the real Mohs gap: within 1 is borderline, more is a clear miss.
    const [lo, hi] = HARDNESS_BRACKETS[answer];
    const gap = Math.max(lo - m.hardness[1], m.hardness[0] - hi, 0);
    return gap <= 1 ? 1 : 2;
  }
  const order = test === 'heft' ? HEFT_ORDER : test === 'hardness' ? HARDNESS_ORDER : test === 'magnet' ? MAGNET_ORDER : null;
  if (!order) return 99;
  const a = order.indexOf(answer);
  return Math.min(...ok.map((o) => Math.abs(order.indexOf(o) - a)));
}

// ── Evaluation ───────────────────────────────────────────────────────────────

export type Band = 'HIGH' | 'MODERATE' | 'LOW' | 'INSUFFICIENT';

export interface RankedCandidate {
  candidate: ModelCandidate;
  mineral: Mineral | null; // null = not in reference set ("other")
  ruledOut: boolean;
  ruledOutBy: TestId[];
  softMisses: TestId[];
  passed: TestId[];
}

export interface NextTest {
  test: TestDef;
  /** Names of the candidates this test separates, if it separates any. */
  separates: string[];
  reason: string;
}

export interface Evaluation {
  ranked: RankedCandidate[]; // surviving first, in model order
  top: RankedCandidate | null;
  band: Band;
  score: number; // internal; the UI shows the band and reasons
  reasons: string[];
  next: NextTest | null;
}

const VISUAL_BASE = { strong: 65, partial: 45, weak: 25 } as const;
const VISUAL_RANK = { strong: 3, partial: 2, weak: 1 } as const;

function rank(c: ModelCandidate, answers: Answers): RankedCandidate {
  const mineral = MINERAL_BY_ID[c.id] ?? null;
  const r: RankedCandidate = { candidate: c, mineral, ruledOut: false, ruledOutBy: [], softMisses: [], passed: [] };
  if (!mineral) return r;
  for (const [t, ans] of Object.entries(answers) as [TestId, string][]) {
    if (!ans) continue;
    const ok = expected(mineral, t);
    if (!ok) continue;
    const d = distance(t, ans, ok, mineral);
    if (d === 0) r.passed.push(t);
    else if (d === 1) r.softMisses.push(t);
    else { r.ruledOut = true; r.ruledOutBy.push(t); }
  }
  return r;
}

function separates(test: TestId, a: Mineral, b: Mineral): boolean {
  const ea = expected(a, test), eb = expected(b, test);
  if (!ea || !eb) return false;
  return !ea.some((x) => eb.includes(x));
}

function chooseNext(top: RankedCandidate, rivals: RankedCandidate[], answers: Answers): NextTest | null {
  const unanswered = TESTS.filter((t) => !answers[t.id]);
  if (!top.mineral) return null;
  const topM = top.mineral;

  // Precious metals can't be confirmed from a photo: always ask for the pin test first.
  if (topM.value === 'precious' && !answers.malleable) {
    return {
      test: TEST_BY_ID.malleable,
      separates: rivals.filter((r) => r.mineral && separates('malleable', topM, r.mineral)).map((r) => r.candidate.name),
      reason: `${topM.name} can't be confirmed from a photo. Real ${topM.name.toLowerCase()} dents; look-alikes chip.`,
    };
  }

  let best: { t: TestDef; split: string[] } | null = null;
  for (const t of unanswered) {
    if (!expected(topM, t.id)) continue;
    const split = rivals.filter((r) => r.mineral && separates(t.id, topM, r.mineral)).map((r) => r.candidate.name);
    if (!best || split.length > best.split.length) best = { t, split };
  }
  if (!best) return null;
  if (best.split.length > 0) {
    return { test: best.t, separates: best.split, reason: `This tells ${topM.name} apart from ${listNames(best.split)}.` };
  }
  return { test: best.t, separates: [], reason: `A quick check that it behaves like ${topM.name}.` };
}

function listNames(n: string[]): string {
  return n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

export function bandFor(score: number): Band {
  if (score >= 85) return 'HIGH';
  if (score >= 60) return 'MODERATE';
  if (score >= 30) return 'LOW';
  return 'INSUFFICIENT';
}

export function evaluate(result: ModelResult, answers: Answers): Evaluation {
  if (result.status !== 'ok' || result.candidates.length === 0) {
    return {
      ranked: [], top: null, band: 'INSUFFICIENT', score: 0,
      reasons: [result.status === 'not_rock' ? 'This doesn\'t look like a rock or mineral.' : 'The photo isn\'t clear enough to judge.'],
      next: null,
    };
  }

  const all = result.candidates.map((c) => rank(c, answers));
  const surviving = all.filter((r) => !r.ruledOut);
  const ranked = [...surviving, ...all.filter((r) => r.ruledOut)];
  const reasons: string[] = [];

  if (surviving.length === 0) {
    return {
      ranked, top: null, band: 'INSUFFICIENT', score: 10,
      reasons: ['Your test results don\'t fit any of the likely matches. Re-check the test on a fresh surface, or take a closer photo.'],
      next: null,
    };
  }

  // Order: fewer soft misses first, then the model's own order.
  surviving.sort((a, b) => a.softMisses.length - b.softMisses.length);
  const top = surviving[0];
  const rivals = surviving.slice(1);
  let score: number = VISUAL_BASE[top.candidate.visual];
  reasons.push(
    top.candidate.visual === 'strong' ? 'Clear visual match in the photo.'
      : top.candidate.visual === 'partial' ? 'The photo fits, but shows no single telltale feature.'
        : 'Only a weak visual match.',
  );

  if (result.photoQuality === 'good') score += 10;
  else if (result.photoQuality === 'poor') { score -= 15; reasons.push('The photo is blurry, dark or too far away.'); }

  const eliminated = all.filter((r) => r.ruledOut);
  if (eliminated.length) {
    score += 7;
    reasons.push(`Your tests ruled out ${listNames(eliminated.map((r) => r.candidate.name))}.`);
  }
  if (top.passed.length) {
    score += Math.min(24, top.passed.length * 8);
    reasons.push(`Matches ${top.passed.length} field test${top.passed.length > 1 ? 's' : ''}.`);
  }
  if (top.softMisses.length) {
    score -= 10 * top.softMisses.length;
    reasons.push('One test result was borderline.');
  }

  // Unresolved look-alikes still standing.
  for (const r of rivals) {
    const strongRival = VISUAL_RANK[r.candidate.visual] >= VISUAL_RANK[top.candidate.visual];
    const canSeparate = !!(top.mineral && r.mineral && TESTS.some((t) => separates(t.id, top.mineral!, r.mineral!)));
    if (strongRival) { score -= 20; reasons.push(`Still could be ${r.candidate.name}.`); }
    else if (r.candidate.visual === 'partial') score -= 8;
    if (strongRival && !canSeparate) reasons.push(`Simple field tests can't separate it from ${r.candidate.name}.`);
  }

  if (!top.mineral) {
    score = Math.min(score, 59);
    reasons.push('Not in our reference set, so field tests can\'t check it.');
  } else if (top.mineral.value === 'precious' && !answers.malleable) {
    score = Math.min(score, 59);
  } else if (top.mineral.value === 'precious' || top.mineral.value === 'ore') {
    // Valuable calls need at least one physical test to reach HIGH.
    if (top.passed.length === 0) score = Math.min(score, 84);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  return { ranked, top, band: bandFor(score), score, reasons, next: chooseNext(top, rivals, answers) };
}
