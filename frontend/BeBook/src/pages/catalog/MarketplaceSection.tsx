import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';

export type MarketplaceProduct = { _id: string; name: string; price: number; image: string; url: string; source: 'Mercado Libre' | 'Comunidad BeBook' };
export function useMarketplaceProducts() {
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  useEffect(() => {
    let active = true;
    fetch('https://api.mercadolibre.com/sites/MLA/search?q=libros&limit=8').then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(data => { if (active) setProducts((data.results || []).map((p: any) => ({ _id: `ml-${p.id}`, name: p.title, price: p.price, image: p.thumbnail, url: p.permalink, source: 'Mercado Libre' as const }))); })
      .catch(() => { if (active) setProducts([]); });
    return () => { active = false; };
  }, []);
  return products;
}
export default function MarketplaceSection({ onPublish }: { onPublish: (product: MarketplaceProduct) => void }) {
  const [open, setOpen] = useState(false); const [name, setName] = useState(''); const [price, setPrice] = useState(''); const [image, setImage] = useState('');
  const publish = (e: React.FormEvent) => { e.preventDefault(); if (!name.trim() || Number(price) < 1) return; onPublish({ _id: `local-${Date.now()}`, name: name.trim(), price: Number(price), image: image.trim() || 'https://placehold.co/600x800?text=BeBook', url: '', source: 'Comunidad BeBook' }); setName(''); setPrice(''); setImage(''); setOpen(false); };
  return <><button onClick={() => setOpen(true)} aria-label="Subir producto" title="Subir producto" className="fixed bottom-7 right-7 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-light-primary text-white shadow-xl transition-transform hover:scale-105"><Plus size={26} /></button>
    <AnimatePresence>{open && <motion.div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}><motion.form onSubmit={publish} onClick={e => e.stopPropagation()} initial={{ opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="relative w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl"><button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="absolute right-5 top-5 rounded-full p-2 hover:bg-gray-100"><X size={20} /></button><p className="text-xs font-bold uppercase tracking-[.25em] opacity-50">Comunidad BeBook</p><h2 className="mb-6 mt-2 text-3xl font-heading italic">Subir producto</h2><label className="mb-4 block text-sm">Nombre<input required value={name} onChange={e => setName(e.target.value)} className="mt-1 w-full rounded-xl border p-3" /></label><label className="mb-4 block text-sm">Precio (ARS)<input required type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} className="mt-1 w-full rounded-xl border p-3" /></label><label className="mb-6 block text-sm">Imagen (URL opcional)<input value={image} onChange={e => setImage(e.target.value)} className="mt-1 w-full rounded-xl border p-3" /></label><button className="w-full rounded-xl bg-light-primary p-4 text-xs font-bold uppercase tracking-widest text-white">Publicar producto</button><p className="mt-3 text-xs opacity-50">Se guarda en este navegador.</p></motion.form></motion.div>}</AnimatePresence></>;
}
