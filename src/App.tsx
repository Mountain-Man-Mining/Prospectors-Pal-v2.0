import { useCallback, useEffect, useRef, useState } from 'react';
import type { Answers } from '../shared/engine';
import type { UsageInfo } from '../shared/types';
import { Collection } from './components/Collection';
import { FindView } from './components/FindView';
import { CameraIcon, CloudOffIcon, ImageIcon, PickIcon } from './components/Icons';
import { LiveCamera } from './components/LiveCamera';
import { cachedUsage, getUsage, identify, ScanError } from './lib/api';
import { deleteFind, listFinds, newId, requestPersistence, saveFind, storageIsTemporary, type Find } from './lib/finds';
import { prepareFile, type Prepared } from './lib/image';
import { useObjectUrl } from './lib/useObjectUrl';
import { TIPS } from './tips';

type View = { name: 'home' } | { name: 'camera' } | { name: 'finds' } | { name: 'find'; id: string };

const isTouch = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener('online', on); addEventListener('offline', off);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); };
  }, []);
  return online;
}

function RecentThumb({ f, onOpen }: { f: Find; onOpen: () => void }) {
  const url = useObjectUrl(f.thumb);
  return (
    <button onClick={onOpen} className="shrink-0 w-20 h-20 rounded-xl overflow-hidden bg-ink-800 border border-slate-700" aria-label="Open find">
      {url && <img src={url} alt="" className="w-full h-full object-cover" />}
    </button>
  );
}

export default function App() {
  const [view, setView] = useState<View>({ name: 'home' });
  const [finds, setFinds] = useState<Find[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<UsageInfo | null>(cachedUsage());
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  const online = useOnline();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const queueBusy = useRef(false);

  const refresh = useCallback(async () => setFinds(await listFinds()), []);
  const update = useCallback(async (f: Find) => {
    await saveFind(f);
    setFinds((all) => { const i = all.findIndex((x) => x.id === f.id); if (i < 0) return [f, ...all]; const n = [...all]; n[i] = f; return n; });
  }, []);

  const run = useCallback(async (f: Find) => {
    setRunning(f.id);
    try {
      const { result, usage } = await identify(f.photo);
      setUsage(usage);
      await update({ ...f, status: 'done', result, error: undefined });
    } catch (e) {
      const err = e instanceof ScanError ? e : new ScanError('Something went wrong.', 'upstream');
      if (err.usage) setUsage(err.usage);
      // Offline: keep it queued. Anything else: show why, with a retry button.
      await update(err.code === 'offline' ? { ...f, status: 'pending' } : { ...f, status: 'failed', error: err.message });
    } finally {
      setRunning(null);
    }
  }, [update]);

  // Identify anything captured while out of signal.
  const drainQueue = useCallback(async () => {
    if (queueBusy.current || !navigator.onLine) return;
    queueBusy.current = true;
    try {
      for (const f of (await listFinds()).filter((x) => x.status === 'pending').reverse()) {
        if (!navigator.onLine) break;
        await run(f);
      }
    } finally { queueBusy.current = false; }
  }, [run]);

  useEffect(() => {
    requestPersistence();
    refresh().then(drainQueue);
    if (navigator.onLine) getUsage().then(setUsage).catch(() => undefined);
  }, [refresh, drainQueue]);
  useEffect(() => { if (online) drainQueue(); }, [online, drainQueue]);

  const handlePrepared = async (p: Prepared) => {
    setError(null);
    const f: Find = { id: newId(), createdAt: Date.now(), photo: p.photo, thumb: p.thumb, status: 'pending', answers: {} };
    await update(f);
    setView({ name: 'find', id: f.id });
    if (navigator.onLine) run(f);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same photo again
    if (!file) return;
    try { await handlePrepared(await prepareFile(file)); } catch (err) { setError((err as Error).message); setView({ name: 'home' }); }
  };

  const takePhoto = () => (isTouch() ? cameraInput.current?.click() : setView({ name: 'camera' }));
  const current = view.name === 'find' ? finds.find((f) => f.id === view.id) : undefined;
  const outOfScans = usage != null && usage.scansLeftEstimate === 0;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Inputs live outside any button. capture= opens the phone's own camera app. */}
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
      <input ref={galleryInput} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={onFile} />

      <header className="safe-top sticky top-0 z-30 bg-ink-950/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <button onClick={() => setView({ name: 'home' })} className="flex items-center gap-2 min-h-[44px]">
            <span className="bg-gold-400 text-ink-950 rounded-lg p-1"><PickIcon width={20} height={20} /></span>
            <span className="font-display text-xl font-bold text-gold-400">Prospectors Pal</span>
          </button>
          {view.name !== 'finds' && (
            <button onClick={() => setView({ name: 'finds' })} className="text-slate-300 font-semibold min-h-[44px] px-2">My finds</button>
          )}
        </div>
        {!online && (
          <div className="bg-slate-800 text-slate-200 text-sm px-4 py-1.5 flex items-center justify-center gap-2">
            <CloudOffIcon width={16} height={16} /> No signal. Photos are saved and identified when you're back in range.
          </div>
        )}
      </header>

      <main className="flex-1 flex flex-col">
        {view.name === 'home' && (
          <div className="max-w-xl mx-auto w-full px-4 py-8">
            <h1 className="font-display text-4xl font-bold leading-tight">What did you find?</h1>
            <p className="mt-2 text-lg text-slate-300">Snap a photo. We'll name it and tell you the one quick test that settles look-alikes.</p>

            <div className="mt-6 grid gap-3">
              <button className="btn-gold text-lg !min-h-[64px]" onClick={takePhoto} disabled={outOfScans && online}><CameraIcon /> Take photo</button>
              <button className="btn-ghost text-lg !min-h-[64px]" onClick={() => galleryInput.current?.click()} disabled={outOfScans && online}><ImageIcon /> Choose photo</button>
              {isTouch() && (
                <button className="text-sm text-slate-400 underline min-h-[44px]" onClick={() => setView({ name: 'camera' })}>Use live camera with flashlight</button>
              )}
            </div>

            {error && <p role="alert" className="mt-4 rounded-xl bg-red-950 border border-red-700 p-3 text-red-200">{error}</p>}

            {usage && (
              <p className="mt-4 text-sm text-slate-400">
                {outOfScans
                  ? `You've used this month's scans. They reset on ${new Date(usage.resetsOn + 'T00:00:00Z').toLocaleDateString(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' })}.`
                  : `About ${usage.scansLeftEstimate} scans left this month.`}
              </p>
            )}
            {storageIsTemporary() && <p className="mt-2 text-sm text-orange-300">This browser isn't letting us save finds (private mode?). They'll be lost when you close it.</p>}

            {finds.length > 0 && (
              <section className="mt-8">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400">Recent finds</h2>
                <div className="mt-2 flex gap-2 overflow-x-auto pb-2">
                  {finds.slice(0, 8).map((f) => <RecentThumb key={f.id} f={f} onOpen={() => setView({ name: 'find', id: f.id })} />)}
                </div>
              </section>
            )}

            <aside className="card mt-8 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-400">Field tip</p>
              <p className="mt-1 text-slate-200">{tip}</p>
            </aside>
          </div>
        )}

        {view.name === 'camera' && (
          <LiveCamera onCapture={handlePrepared} onClose={() => setView({ name: 'home' })} onUseFilePicker={() => { setView({ name: 'home' }); galleryInput.current?.click(); }} />
        )}

        {view.name === 'finds' && (
          <Collection finds={finds} onBack={() => setView({ name: 'home' })} onOpen={(id) => setView({ name: 'find', id })}
            onDelete={async (id) => { await deleteFind(id); refresh(); }} />
        )}

        {view.name === 'find' && current && (
          <FindView
            find={current}
            running={running === current.id}
            onBack={() => setView({ name: 'home' })}
            onAnswer={(answers: Answers) => update({ ...current, answers })}
            onRetry={() => run(current)}
            onDelete={async () => { await deleteFind(current.id); await refresh(); setView({ name: 'home' }); }}
            onScanAnother={() => setView({ name: 'home' })}
          />
        )}
      </main>

      {view.name !== 'camera' && (
        <footer className="safe-bottom border-t border-slate-800 text-center text-sm text-slate-500 pt-4">
          Prospectors Pal from{' '}
          <a href="https://mountainmanmining.com" target="_blank" rel="noopener noreferrer" className="text-gold-400 underline underline-offset-4">Mountain Man Mining</a>
        </footer>
      )}
    </div>
  );
}
