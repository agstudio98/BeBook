import { useRef, useState } from 'react';
import API from '../../api/axios';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export type UserProduct = { _id: string; publishedProduct?: string; name: string; price: number; image: string; description: string; tags: string[]; author: string; category: string; type: 'Libro'; pdfUrl: string; isFree: false; rating: number; numReviews: number; isUserSubmitted: true; sellerPseudonym: string; status: 'pending' | 'approved' | 'rejected'; reviewNote?: string };
type SubmissionDraft = Omit<UserProduct, '_id' | 'sellerPseudonym' | 'status' | 'reviewNote'>;
export const PUBLICATION_TAGS = ['Ficción', 'Historia', 'Ciencia', 'Poesía', 'Filosofía', 'Arte', 'Biografía', 'Suspenso', 'Clásicos', 'Infantil', 'Romance', 'Fantasía', 'Terror', 'Aventura', 'Educación'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 100 * 1024 * 1024;
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

export default function ProductUploadModal({ onPublish, initialProduct }: { onPublish: (product: SubmissionDraft) => Promise<UserProduct>; initialProduct?: UserProduct }) {
  const { user } = useAuth(); const navigate = useNavigate();
  const initialTags = initialProduct?.tags.map(tag => PUBLICATION_TAGS.find(option => option.toLowerCase() === tag.toLowerCase())).filter((tag): tag is string => Boolean(tag)) || [];
  const [open, setOpen] = useState(false); const [submitting, setSubmitting] = useState(false); const [name, setName] = useState(initialProduct?.name || ''); const [author, setAuthor] = useState(initialProduct?.author || ''); const [category, setCategory] = useState(initialProduct?.category || 'Ficción'); const [price, setPrice] = useState(initialProduct ? String(initialProduct.price) : ''); const [description, setDescription] = useState(initialProduct?.description || ''); const [tags, setTags] = useState<string[]>(initialTags); const [photo, setPhoto] = useState<File | null>(null); const [pdf, setPdf] = useState<File | null>(null); const [uploadProgress, setUploadProgress] = useState(0); const [preview, setPreview] = useState(initialProduct?.image || ''); const [error, setError] = useState(''); const inputRef = useRef<HTMLInputElement>(null);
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
    if (normalizedName.length < 3 || normalizedName.length > 60 || !/[\p{L}]/u.test(name) || !/^[\p{L}\p{N} '\u2019-]+$/u.test(name.trim()) || name.trim().split(/\s+/).some(word => word.length > 18 || !/[aeiouáéíóúü]/iu.test(word) || /(.)\1{2,}/iu.test(word) || /[^aeiouáéíóúü]{5,}/iu.test(word))) { setError('Usá un título de 3 a 60 caracteres con palabras válidas; no se aceptan solo números ni texto aleatorio.'); return; }
    if (author.trim().length < 2 || author.trim().length > 80) { setError('Ingresá el nombre del autor del libro.'); return; }
    if (description.trim().length < 5 || description.trim().length > 50 || description.trim().split(/\s+/).length < 2 || description.trim().split(/\s+/).some(word => word.length > 18 || !/[aeiouáéíóúü]/iu.test(word) || /(.)\1{2,}/iu.test(word) || /[^aeiouáéíóúü]{5,}/iu.test(word))) { setError('La descripción debe tener entre 5 y 50 caracteres y al menos dos palabras válidas.'); return; }
    const normalizedTags = [...new Set(tags)];
    if (normalizedTags.length < 1 || normalizedTags.length > 5 || normalizedTags.some(tag => !PUBLICATION_TAGS.includes(tag))) { setError('Elegí entre 1 y 5 etiquetas disponibles.'); return; }
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 100_000_000) { setError('Ingresá un precio válido entre $1 y $100.000.000.'); return; }
    if ((!photo && !initialProduct) || (photo && (!allowedImageTypes.includes(photo.type) || photo.size > MAX_IMAGE_BYTES))) { setError('Tenés que subir una foto JPG, PNG o WEBP de hasta 5 MB.'); return; }
    if (!pdf && !initialProduct?.pdfUrl) { setError('Adjuntá el PDF del libro (máx. 100 MB).'); return; }
    if (pdf && (pdf.type !== 'application/pdf' || pdf.size > MAX_PDF_BYTES)) { setError('El archivo debe ser un PDF de hasta 100 MB.'); return; }
    setSubmitting(true);
    try {
      let image = initialProduct?.image || '';
      if (photo) {
        const bitmap = await createImageBitmap(photo); const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas'); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext('2d'); if (!context) throw new Error('canvas unavailable');
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close(); image = canvas.toDataURL('image/webp', 0.82);
      }
      let pdfUrl = initialProduct?.pdfUrl || '';
      if (pdf) {
        const formData = new FormData(); formData.append('pdf', pdf);
        const { data } = await API.post('/products/submissions/file', formData, { onUploadProgress: event => setUploadProgress(event.total ? Math.round(event.loaded * 100 / event.total) : 0) });
        const filePath = String(data.pdfUrl).replace(/^\/api/, '');
        pdfUrl = API.getUri({ url: filePath });
      }
      await onPublish({ pdfUrl, name: name.trim().replace(/\s+/g, ' '), author: author.trim(), price: numericPrice, image, description: description.trim(), tags: normalizedTags, category, type: 'Libro', isFree: false, rating: 0, numReviews: 0, isUserSubmitted: true });
      if (!initialProduct) { setName(''); setAuthor(''); setCategory('Ficción'); setPrice(''); setDescription(''); setTags([]); setPhoto(null); setPdf(null); setPreview(''); if (inputRef.current) inputRef.current.value = ''; } close();
    } catch (submissionError: any) { setError(submissionError.response?.data?.message || submissionError.message || 'No se pudo enviar el libro a moderación.'); }
    finally { setSubmitting(false); }
  };
  return <><button onClick={() => user ? setOpen(true) : navigate('/auth')} aria-label={initialProduct ? `Editar ${initialProduct.name}` : '¿Quieres subir tu producto?'} title={initialProduct ? 'Editar publicación' : 'Subir producto'} className={initialProduct ? 'rounded-lg border border-light-primary/20 px-3 py-2 text-xs font-semibold hover:bg-light-primary/5' : 'fixed bottom-5 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-2xl rounded-bl-md border border-light-primary/10 bg-white px-4 py-3 text-left text-sm font-semibold text-light-primary shadow-xl transition-all hover:-translate-y-1 hover:shadow-2xl sm:bottom-7 sm:left-7 sm:px-5 sm:py-4'}>{initialProduct ? 'Editar' : <><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-primary text-white"><Plus size={18} /></span><span>¿Quieres subir tu producto?</span></>}</button>
    <AnimatePresence>{open && <motion.div className="fixed inset-0 z-[200] flex items-start justify-center overflow-y-auto bg-black/55 p-2 backdrop-blur-sm sm:items-center sm:p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}><motion.form onSubmit={publish} onClick={e => e.stopPropagation()} initial={{ opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="relative my-2 grid w-full max-w-6xl grid-cols-1 gap-x-8 gap-y-1 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:my-5 sm:max-h-[94vh] sm:p-8 lg:grid-cols-2 lg:p-10"><button type="button" onClick={close} aria-label="Cerrar" className="absolute right-5 top-5 rounded-full p-2 hover:bg-gray-100"><X size={20} /></button><p className="col-span-full text-xs font-bold uppercase tracking-[.25em] opacity-50">Catálogo BeBook</p><h2 className="col-span-full mb-4 mt-1 text-3xl font-heading italic sm:text-4xl">{initialProduct ? 'Editar publicación' : 'Publicar un libro'}</h2>
      <label className="mb-4 block text-sm font-medium">Nombre <span className="text-red-600">*</span><input required minLength={3} maxLength={60} value={name} onChange={e => setName(e.target.value)} autoComplete="off" className="mt-1 w-full rounded-xl border p-3" placeholder="Ej.: Cuaderno de lectura" /></label>
      <label className="mb-4 block text-sm font-medium">Autor del libro <span className="text-red-600">*</span><input required minLength={2} maxLength={80} value={author} onChange={e => setAuthor(e.target.value)} className="mt-1 w-full rounded-xl border p-3" placeholder="Nombre del autor" /></label>
      <label className="mb-4 block text-sm font-medium">Género <span className="text-red-600">*</span><select value={category} onChange={e => setCategory(e.target.value)} className="mt-1 w-full rounded-xl border bg-white p-3"><option>Ficción</option><option>Historia</option><option>Ciencia</option><option>Poesía</option><option>Filosofía</option><option>Arte</option><option>Biografía</option><option>Suspenso</option><option>Clásicos</option></select></label>
      <label className="mb-4 block text-sm font-medium lg:col-span-2">Descripción <span className="text-red-600">*</span><textarea required minLength={5} maxLength={50} rows={2} value={description} onChange={e => setDescription(e.target.value)} className="mt-1 w-full resize-none rounded-xl border p-3" placeholder="Dos o más palabras (máx. 50 caracteres)" /><span className="text-xs opacity-50">{description.length}/50</span></label>
      <fieldset className="mb-4 lg:col-span-2"><legend className="mb-2 text-sm font-medium">Etiquetas (elegí hasta 5) <span className="text-red-600">*</span></legend><div className="flex flex-wrap gap-2">{PUBLICATION_TAGS.map(tag => <label key={tag} className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs ${tags.includes(tag) ? 'border-light-primary bg-light-primary text-white' : 'border-light-primary/20'}`}><input type="checkbox" className="sr-only" checked={tags.includes(tag)} disabled={!tags.includes(tag) && tags.length >= 5} onChange={e => setTags(current => e.target.checked ? [...current, tag] : current.filter(item => item !== tag))} />{tag}</label>)}</div><span className="mt-1 block text-xs opacity-50">{tags.length}/5 seleccionadas</span></fieldset>
      <label className="mb-4 block text-sm font-medium">Precio en ARS <span className="text-red-600">*</span><input required type="number" min="1" max="100000000" step="1" value={price} onChange={e => setPrice(e.target.value)} className="mt-1 w-full rounded-xl border p-3" /></label>
      <div className="mb-5"><span className="mb-2 block text-sm font-medium">Foto del producto <span className="text-red-600">*</span></span><input ref={inputRef} required={!initialProduct} type="file" accept="image/jpeg,image/png,image/webp" onChange={e => choosePhoto(e.target.files?.[0])} className="sr-only" /><button type="button" onClick={() => inputRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-sm hover:bg-gray-50"><ImagePlus size={18} />{photo ? photo.name : 'Elegir foto JPG, PNG o WEBP (máx. 5 MB)'}</button>{preview && <img src={preview} alt="Vista previa del producto" className="mt-3 h-36 w-full rounded-xl object-cover" />}</div>
      <label className="mb-5 block text-sm font-medium">Archivo PDF <span className="text-red-600">*</span><input required={!initialProduct} type="file" accept="application/pdf,.pdf" onChange={e => setPdf(e.target.files?.[0] || null)} className="mt-2 block w-full rounded-xl border border-dashed p-3 text-sm" />{pdf && <span className="mt-1 block text-xs opacity-60">{pdf.name} · {(pdf.size / 1024 / 1024).toFixed(1)} MB</span>}{initialProduct && !pdf && <span className="mt-1 block text-xs opacity-60">PDF adjunto; elegí otro para reemplazarlo.</span>}</label>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 lg:col-span-2">{error}</p>}<button disabled={submitting} className="w-full rounded-xl bg-light-primary p-4 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60 lg:col-span-2">{submitting ? pdf ? `Subiendo PDF… ${uploadProgress}%` : 'Enviando…' : initialProduct ? 'Guardar y enviar a revisión' : 'Enviar a revisión'}</button><p className="mt-3 text-center text-xs opacity-50 lg:col-span-2">La publicación aparecerá en el catálogo después de la aprobación.</p>
    </motion.form></motion.div>}</AnimatePresence></>;
}
