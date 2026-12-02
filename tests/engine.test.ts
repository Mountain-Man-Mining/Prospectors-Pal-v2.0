import { describe, expect, it } from 'vitest';
import { evaluate, expected } from '../shared/engine';
import { MINERALS, MINERAL_BY_ID } from '../shared/minerals';
import type { ModelResult } from '../shared/types';

const res = (cands: [string, 'strong' | 'partial' | 'weak'][], q: ModelResult['photoQuality'] = 'good'): ModelResult => ({
  status: 'ok', photoQuality: q, photoTip: '', summary: '',
  candidates: cands.map(([id, visual]) => ({ id, name: MINERAL_BY_ID[id]?.name ?? id, visual, evidence: '' })),
});

describe('engine', () => {
  it('every reference entry is well formed', () => {
    const ids = new Set<string>();
    for (const m of MINERALS) {
      expect(ids.has(m.id)).toBe(false); ids.add(m.id);
      expect(m.magnet.length).toBeGreaterThan(0);
      if (m.hardness) expect(m.hardness[0]).toBeLessThanOrEqual(m.hardness[1]);
    }
  });

  it('gold vs pyrite: asks the pin test first and caps gold below HIGH without it', () => {
    const e = evaluate(res([['gold', 'strong'], ['pyrite', 'partial']]), {});
    expect(e.next?.test.id).toBe('malleable');
    expect(e.band).not.toBe('HIGH');
    expect(e.score).toBeLessThan(60);
  });

  it('pin test that dents rules out pyrite and promotes gold', () => {
    const e = evaluate(res([['pyrite', 'strong'], ['gold', 'partial']]), { malleable: 'yes' });
    expect(e.top?.candidate.id).toBe('gold');
    expect(e.ranked.find((r) => r.candidate.id === 'pyrite')?.ruledOut).toBe(true);
  });

  it('pyrite with matching tests reaches HIGH', () => {
    const e = evaluate(res([['pyrite', 'strong'], ['chalcopyrite', 'partial']]), { hardness: 'hard', streak: 'greenblack', malleable: 'no' });
    expect(e.top?.candidate.id).toBe('pyrite');
    expect(e.band).toBe('HIGH');
  });

  it('picks a test that actually separates the look-alikes', () => {
    const e = evaluate(res([['pyrite', 'strong'], ['chalcopyrite', 'strong']]), {});
    expect(['hardness']).toContain(e.next?.test.id);
    expect(e.next?.separates).toContain('Chalcopyrite');
    expect(e.band).not.toBe('HIGH');
  });

  it('magnetite vs chromite: magnet separates', () => {
    const e = evaluate(res([['magnetite', 'strong'], ['chromite', 'strong']]), {});
    expect(e.next?.test.id).toBe('magnet');
  });

  it('calcite vs quartz is settled by scratch or fizz', () => {
    const e = evaluate(res([['quartz', 'partial'], ['calcite', 'partial']]), { acid: 'fizz' });
    expect(e.top?.candidate.id).toBe('calcite');
  });

  it('one-step heft miss is soft, not a rule-out', () => {
    const e = evaluate(res([['gold', 'strong']]), { heft: 'heavy', malleable: 'yes' });
    expect(e.top?.candidate.id).toBe('gold');
    expect(e.top?.softMisses).toContain('heft');
  });

  it('all candidates ruled out gives INSUFFICIENT with advice', () => {
    const e = evaluate(res([['quartz', 'strong']]), { hardness: 'nail' });
    expect(e.band).toBe('INSUFFICIENT');
    expect(e.top).toBeNull();
  });

  it('unknown "other" is capped at LOW', () => {
    const r = res([['other', 'strong']]);
    r.candidates[0].name = 'Vivianite';
    const e = evaluate(r, {});
    expect(e.band).toBe('LOW');
  });

  it('bad photos are INSUFFICIENT', () => {
    expect(evaluate({ status: 'bad_photo', photoQuality: 'poor', photoTip: 'closer', candidates: [], summary: '' }, {}).band).toBe('INSUFFICIENT');
  });

  it('heft brackets follow specific gravity', () => {
    expect(expected(MINERAL_BY_ID.gold, 'heft')).toEqual(['very']);
    expect(expected(MINERAL_BY_ID.quartz, 'heft')).toEqual(['normal']);
    expect(expected(MINERAL_BY_ID.barite, 'heft')).toEqual(expect.arrayContaining(['heavy']));
  });
});

describe('hardness gaps', () => {
  it('knife won\'t scratch it rules out chalcopyrite and gold, keeps pyrite', () => {
    const e = evaluate(res([['pyrite', 'strong'], ['gold', 'weak'], ['chalcopyrite', 'partial']]), { hardness: 'hard' });
    expect(e.top?.candidate.id).toBe('pyrite');
    expect(e.ranked.filter((r) => r.ruledOut).map((r) => r.candidate.id).sort()).toEqual(['chalcopyrite', 'gold']);
  });
  it('a borderline scratch result is soft', () => {
    // feldspar 6-6.5 vs "knife scratches it" (3.5-5.5): gap 0.5 -> soft
    const e = evaluate(res([['feldspar', 'strong']]), { hardness: 'knife' });
    expect(e.top?.softMisses).toContain('hardness');
  });
});
