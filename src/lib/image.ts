// Turns any photo (camera, gallery, iPhone HEIC, huge DSLR file) into a
// right-sized JPEG. Drawing through <img> applies EXIF rotation in all
// current browsers, so portrait shots stay upright.

const MAX_EDGE = 1280; // enough detail for the model, ~1,600 image tokens
const THUMB_EDGE = 360;

function isHeic(file: Blob & { name?: string }) {
  return /image\/hei(c|f)/i.test(file.type) || /\.hei(c|f)$/i.test(file.name ?? '');
}

function loadImage(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

function draw(src: CanvasImageSource, w: number, h: number, maxEdge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('canvas'));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cw, ch);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', quality));
}

export interface Prepared { photo: Blob; thumb: Blob }

export async function prepareFile(file: Blob & { name?: string }): Promise<Prepared> {
  if (file.size > 60 * 1024 * 1024) throw new Error('That file is too large (over 60 MB).');
  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    if (!isHeic(file)) throw new Error('This photo format can\'t be opened. Try a JPEG or PNG.');
    // Chrome/Edge/Firefox can't decode iPhone HEIC photos: convert first.
    // The CSP-safe build needs no JS eval, only WebAssembly.
    const { heicTo } = await import('heic-to/csp');
    img = await loadImage(await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 }));
  }
  return fromSource(img, img.naturalWidth, img.naturalHeight);
}

export async function fromSource(src: CanvasImageSource, w: number, h: number): Promise<Prepared> {
  if (!w || !h) throw new Error('The camera hasn\'t started yet. Try again in a moment.');
  const [photo, thumb] = await Promise.all([draw(src, w, h, MAX_EDGE, 0.85), draw(src, w, h, THUMB_EDGE, 0.8)]);
  return { photo, thumb };
}
