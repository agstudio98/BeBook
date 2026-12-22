import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, Plus, X } from 'lucide-react';

export type UserProduct = { _id: string; name: string; price: number; image: string; description: string; tags: string[]; author: string; category: string; type: 'Producto'; isFree: false; rating: number; numReviews: number; isUserSubmitted: true };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export default function ProductUploadModal({ onPublish }: { onPublish: (product: UserProduct) => boolean }) {
  const [open, setOpen] = useState(false); const [name, setName] = useState(''); const [price, setPrice] = useState(''); const [description, setDescription] = useState(''); const [tags, setTags] = useState(''); const [photo, setPhoto] = useState<File | null>(null); const [preview, setPreview] = useState(''); const [error, setError] = useState(''); const inputRef = useRef<HTMLInputElement>(null);
  const close = () => { setOpen(false); setError(''); };
  const choosePhoto = (file?: File) => {
    if (!file) return;
    if (!allowedImageTypes.includes(file.type)) { setPhoto(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; setError('La foto debe ser JPG, PNG o WEBP.'); return; }
    if (file.size > MAX_IMAGE_BYTES) { setPhoto(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; setError('La foto no puede superar los 5 MB.'); return; }
    setError(''); setPhoto(file); setPreview(URL.createObjectURL(file));
  };
  const publish = async (event: React.FormEvent) => {
    event.preventDefault(); setError('');
    const normalizedName = name.trim().replace(/\s+/g, '');
    if (normalizedName.length < 3 || normalizedName.length > 60 || !/^[\p{L}\p{N}][\p{L}\p{N} '\u2019-]*$/u.test(name.trim())) { setError('Usá un nombre de 3 a 60 caracteres, con letras, números, espacios, guiones o apóstrofes.'); return; }
    if (description.trim().length < 5 || description.trim().length > 50) { setError('La descripción debe tener entre 5 y 50 caracteres.'); return; }
    const normalizedTags = [...new Set(tags.split(',').map(tag => tag.trim().toLowerCase()).filter(Boolean))];
    if (normalizedTags.length < 1 || normalizedTags.length > 5 || normalizedTags.some(tag => tag.length < 2 || tag.length > 20 || !/^[\p{L}\p{N} -]+$/u.test(tag))) { setError('Ingresá entre 1 y 5 tags, de 2 a 20 caracteres cada uno.'); return; }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 100_000_000) { setError('Ingresá un precio válido entre $1 y $100.000.000.'); return; }
    if (!photo || !allowedImageTypes.includes(photo.type) || photo.size > MAX_IMAGE_BYTES) { setError('Tenés que subir una foto JPG, PNG o WEBP de hasta 5 MB.'); return; }
    try {
      const bitmap = await createImageBitmap(photo); const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext('2d'); if (!context) throw new Error('canvas unavailable');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      const created = onPublish({ _id: `user-${Date.now()}`, name: name.trim().replace(/\s+/g, ' '), price: numericPrice, image: canvas.toDataURL('image/webp', 0.82), description: description.trim(), tags: normalizedTags, author: 'Vendedor de la comunidad', category: 'Comunidad', type: 'Producto', isFree: false, rating: 0, numReviews: 0, isUserSubmitted: true });
      if (created) { setName(''); setPrice(''); setDescription(''); setTags(''); setPhoto(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; close(); }
      else setError('No se pudo guardar: el almacenamiento del navegador está lleno.');
    } catch { setError('No se pudo procesar la foto. Probá con otra imagen.'); }
  };
  return <><button onClick={() => setOpen(true)} aria-label="¿Quieres subir tu producto?" title="Subir producto" className="fixed bottom-5 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-2xl rounded-bl-md border border-light-primary/10 bg-white px-4 py-3 text-left text-sm font-semibold text-light-primary shadow-xl transition-all hover:-translate-y-1 hover:shadow-2xl sm:bottom-7 sm:left-7 sm:px-5 sm:py-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-primary text-white"><Plus size={18} /></span><span>¿Quieres subir tu producto?</span></button>
    <AnimatePresence>{open && <motion.div className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}><motion.form onSubmit={publish} onClick={e => e.stopPropagation()} initial={{ opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="relative my-6 w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl"><button type="button" onClick={close} aria-label="Cerrar" className="absolute right-5 top-5 rounded-full p-2 hover:bg-gray-100"><X size={20} /></button><p className="text-xs font-bold uppercase tracking-[.25em] opacity-50">Catálogo BeBook</p><h2 className="mb-6 mt-2 text-3xl font-heading italic">Publicar producto</h2>
      <label className="mb-4 block text-sm font-medium">Nombre <span className="text-red-600">*</span><input required minLength={3} maxLength={60} value={name} onChange={e => setName(e.target.value)} autoComplete="off" className="mt-1 w-full rounded-xl border p-3" placeholder="Ej.: Cuaderno de lectura" /></label>
      <label className="mb-4 block text-sm font-medium">Descripción <span className="text-red-600">*</span><textarea required minLength={5} maxLength={50} rows={2} value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full resize-none rounded-xl border p-3" placeholder="Hasta 50 caracteres" /><span className="text-xs opacity-50">{description.length}/50</span></label>
      <label className="mb-4 block text-sm font-medium">Tags <span className="text-red-600">*</span><input required value={tags} onChange={e => setTags(e.target.value)} className="mt-1 w-full rounded-xl border p-3" placeholder="novela, lectura" /><span className="text-xs opacity-50">Separalos con coma (máximo 5)</span></label>
      <label className="mb-4 block text-sm font-medium">Precio en ARS <span className="text-red-600">*</span><input required type="number" min="1" max="100000000" step="1" value={price} onChange={e => setPrice(e.target.value)} className="mt-1 w-full rounded-xl border p-3" /></label>
      <div className="mb-5"><span className="mb-2 block text-sm font-medium">Foto del producto <span className="text-red-600">*</span></span><input ref={inputRef} required type="file" accept="image/jpeg,image/png,image/webp" onChange={e => choosePhoto(e.target.files?.[0])} className="sr-only" /><button type="button" onClick={() => inputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm hover:bg-gray-50"><ImagePlus size={18} />{photo ? photo.name : 'Elegir foto JPG, PNG o WEBP (máx. 5 MB)'}</button>{preview && <img src={preview} alt="Vista previa del producto" className="mt-3 h-36 w-full rounded-xl object-cover" />}</div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button className="w-full rounded-xl bg-light-primary p-4 text-xs font-bold uppercase tracking-widest text-white">Publicar producto</button><p className="mt-3 text-center text-xs opacity-50">La publicación se conserva en este navegador.</p>
    </motion.form></motion.div>}</AnimatePresence></>;
}
