import { useEffect, useMemo, useState } from 'react';
import { evaluate, TEST_BY_ID, type Answers, type Band, type TestId } from '../../shared/engine';
import type { Find } from '../lib/finds';
import { referenceImage, wikiLink } from '../lib/reference';
import { useObjectUrl } from '../lib/useObjectUrl';
import { BackIcon, CloudOffIcon, TrashIcon } from './Icons';

interface Props {
  find: Find;
  running: boolean;
  onBack: () => void;
  onAnswer: (answers: Answers) => void;
  onRetry: () => void;
  onDelete: () => void;
  onScanAnother: () => void;
}

const BAND_STYLE: Record<Band, { label: string; cls: string }> = {
  HIGH: { label: 'High confidence', cls: 'bg-emerald-500 text-ink-950' },
  MODERATE: { label: 'Moderate confidence', cls: 'bg-gold-400 text-ink-950' },
  LOW: { label: 'Low confidence', cls: 'bg-orange-500 text-ink-950' },
  INSUFFICIENT: { label: 'Not enough to go on', cls: 'bg-slate-500 text-white' },
};

const VALUE_LABEL = { precious: 'Precious metal', ore: 'Ore mineral', indicator: 'Worth a closer look', gem: 'Collectible / gem', common: 'Common' } as const;

export function FindView({ find, running, onBack, onAnswer, onRetry, onDelete, onScanAnother }: Props) {
  const photoUrl = useObjectUrl(find.photo);
  const ev = useMemo(() => (find.result ? evaluate(find.result, find.answers) : null), [find.result, find.answers]);
  const topMineral = ev?.top?.mineral ?? null;
  const [refUrl, setRefUrl] = useState<string | null>(null);

  useEffect(() => {
    setRefUrl(null);
    if (topMineral) referenceImage(topMineral.wiki).then(setRefUrl);
  }, [topMineral?.wiki]);

  const answer = (test: TestId, value: string) => onAnswer({ ...find.answers, [test]: value });
  const clearAnswer = (test: TestId) => { const a = { ...find.answers }; delete a[test]; onAnswer(a); };

  return (
    <div className="max-w-2xl mx-auto w-full px-4 pb-10">
      <div className="flex items-center justify-between py-3">
        <button onClick={onBack} className="btn !px-2 text-slate-300" aria-label="Back"><BackIcon /> Back</button>
        <button onClick={() => { if (confirm('Delete this find?')) onDelete(); }} className="btn !px-3 text-slate-400 hover:text-red-400" aria-label="Delete find"><TrashIcon /></button>
      </div>

      {/* Photos */}
      <div className={`grid gap-2 mx-auto w-full ${refUrl ? 'grid-cols-2 sm:max-w-lg' : 'grid-cols-1 sm:max-w-xs'}`}>
        <figure className="relative rounded-2xl overflow-hidden bg-ink-800 aspect-square">
          {photoUrl && <img src={photoUrl} alt="Your specimen" className="w-full h-full object-cover" />}
          <figcaption className="absolute top-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold">Your find</figcaption>
        </figure>
        {refUrl && topMineral && (
          <figure className="relative rounded-2xl overflow-hidden bg-ink-800 aspect-square">
            <img src={refUrl} alt={`Typical ${topMineral.name}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            <figcaption className="absolute top-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-semibold">Typical {topMineral.name}</figcaption>
          </figure>
        )}
      </div>

      {/* States before a result */}
      {find.status === 'pending' && running && (
        <div className="card mt-4 p-6 text-center" role="status">
          <div className="mx-auto h-10 w-10 rounded-full border-4 border-gold-400 border-t-transparent animate-spin" />
          <p className="mt-4 text-lg font-semibold">Looking at your specimen…</p>
          <p className="text-slate-400">Usually 5 to 15 seconds.</p>
        </div>
      )}
      {find.status === 'pending' && !running && (
        <div className="card mt-4 p-5 flex gap-3 items-start">
          <CloudOffIcon className="shrink-0 text-gold-400" />
          <div>
            <p className="font-semibold">Saved. It'll be identified when you're back in signal.</p>
            <p className="text-slate-400 text-sm mt-1">Keep the app open or reopen it once you have coverage.</p>
          </div>
        </div>
      )}
      {find.status === 'failed' && (
        <div className="card mt-4 p-5">
          <p className="font-semibold text-orange-300">{find.error ?? 'This scan didn\'t go through.'}</p>
          <button className="btn-gold mt-4 w-full" onClick={onRetry} disabled={running}>Try again</button>
        </div>
      )}

      {/* Result */}
      {find.status === 'done' && find.result && ev && (
        <>
          <section className="mt-4">
            <h1 className="font-display text-3xl font-bold">
              {ev.top ? ev.top.candidate.name : find.result.status === 'not_rock' ? 'Not a rock?' : 'Can\'t tell yet'}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-3 py-1 text-sm font-bold ${BAND_STYLE[ev.band].cls}`}>{BAND_STYLE[ev.band].label}</span>
              {topMineral && <span className="rounded-full border border-slate-600 px-3 py-1 text-sm text-slate-300">{VALUE_LABEL[topMineral.value]}</span>}
            </div>
            {find.result.summary && <p className="mt-3 text-lg leading-relaxed text-slate-200">{find.result.summary}</p>}
            <ul className="mt-3 space-y-1 text-slate-300">
              {ev.reasons.map((r, i) => <li key={i} className="flex gap-2"><span className="text-gold-400">•</span>{r}</li>)}
            </ul>
            {find.result.photoTip && find.result.photoQuality !== 'good' && (
              <p className="mt-3 text-sm text-slate-400">Photo tip: {find.result.photoTip}</p>
            )}
          </section>

          {/* The one next test */}
          {ev.next && (
            <section className="card mt-5 p-5 border-gold-500/60">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-400">Next step: {ev.next.test.title}</p>
              <p className="mt-1 font-semibold">{ev.next.reason}</p>
              <p className="mt-1 text-slate-300">{ev.next.test.how}</p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ev.next.test.options.map((o) => (
                  <button key={o.value} className="btn-ghost text-left !justify-start" onClick={() => answer(ev.next!.test.id, o.value)}>{o.label}</button>
                ))}
              </div>
            </section>
          )}

          {topMineral && (
            <section className="card mt-5 p-5">
              <h2 className="font-semibold text-gold-400">About {topMineral.name}</h2>
              <p className="mt-1 text-slate-200">{topMineral.note}</p>
              {ev.top?.candidate.evidence && <p className="mt-2 text-sm text-slate-400">Seen in your photo: {ev.top.candidate.evidence}</p>}
              <a href={wikiLink(topMineral.wiki)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-gold-400 underline underline-offset-4">Read more on Wikipedia</a>
            </section>
          )}

          {/* Tests already done */}
          {Object.keys(find.answers).length > 0 && (
            <section className="mt-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">Your tests</h2>
              <ul className="mt-2 divide-y divide-slate-800">
                {(Object.entries(find.answers) as [TestId, string][]).map(([t, v]) => (
                  <li key={t} className="flex items-center justify-between py-2">
                    <span>{TEST_BY_ID[t].title}: <strong>{TEST_BY_ID[t].options.find((o) => o.value === v)?.label}</strong></span>
                    <button className="text-sm text-slate-400 underline min-h-[44px] px-2" onClick={() => clearAnswer(t)}>Change</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {ev.ranked.length > 1 && (
            <section className="mt-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">Other possibilities</h2>
              <ul className="mt-2 space-y-2">
                {ev.ranked.filter((r) => r !== ev.top).map((r, i) => (
                  <li key={i} className={`card p-3 ${r.ruledOut ? 'opacity-50' : ''}`}>
                    <p className={`font-semibold ${r.ruledOut ? 'line-through' : ''}`}>{r.candidate.name}</p>
                    <p className="text-sm text-slate-400">
                      {r.ruledOut ? `Ruled out by your ${r.ruledOutBy.map((t) => TEST_BY_ID[t].title.toLowerCase()).join(' and ')}.` : r.candidate.evidence}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <button className="btn-gold w-full mt-6" onClick={onScanAnother}>Scan another</button>
          <p className="mt-4 text-xs text-slate-500 text-center">Photo ID is a field guide, not an assay. Have anything valuable tested by a lab.</p>
        </>
      )}
    </div>
  );
}
