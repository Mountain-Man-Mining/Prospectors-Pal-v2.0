import { evaluate } from '../../shared/engine';
import type { Find } from '../lib/finds';
import { useObjectUrl } from '../lib/useObjectUrl';
import { BackIcon, TrashIcon } from './Icons';

function title(f: Find) {
  if (f.status === 'pending') return 'Waiting for signal';
  if (f.status === 'failed') return 'Scan failed';
  const e = f.result ? evaluate(f.result, f.answers) : null;
  return e?.top?.candidate.name ?? 'Unidentified';
}

function Tile({ f, onOpen, onDelete }: { f: Find; onOpen: () => void; onDelete: () => void }) {
  const url = useObjectUrl(f.thumb);
  return (
    <li className="card overflow-hidden relative">
      <button onClick={onOpen} className="block w-full text-left">
        <div className="aspect-square bg-ink-700">{url && <img src={url} alt="" className="w-full h-full object-cover" />}</div>
        <div className="p-3 pr-12">
          <p className="font-semibold truncate">{title(f)}</p>
          <p className="text-xs text-slate-400">{new Date(f.createdAt).toLocaleDateString()}</p>
        </div>
      </button>
      {/* Always visible: phones have no hover */}
      <button onClick={() => { if (confirm('Delete this find?')) onDelete(); }} aria-label="Delete find"
        className="absolute bottom-1 right-1 w-11 h-11 flex items-center justify-center rounded-full text-slate-400 hover:text-red-400">
        <TrashIcon width={20} height={20} />
      </button>
    </li>
  );
}

export function Collection({ finds, onBack, onOpen, onDelete }: { finds: Find[]; onBack: () => void; onOpen: (id: string) => void; onDelete: (id: string) => void }) {
  return (
    <div className="max-w-3xl mx-auto w-full px-4 pb-10">
      <div className="flex items-center gap-2 py-3">
        <button onClick={onBack} className="btn !px-2 text-slate-300" aria-label="Back"><BackIcon /></button>
        <h1 className="font-display text-2xl font-bold">My finds</h1>
      </div>
      {finds.length === 0 ? (
        <p className="card p-8 text-center text-slate-400">Nothing saved yet. Every specimen you scan is kept here, on this device.</p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {finds.map((f) => <Tile key={f.id} f={f} onOpen={() => onOpen(f.id)} onDelete={() => onDelete(f.id)} />)}
        </ul>
      )}
      <p className="mt-6 text-xs text-slate-500">Finds are stored only on this device. Photos are sent to our server once, to be identified, and aren't kept there.</p>
    </div>
  );
}
