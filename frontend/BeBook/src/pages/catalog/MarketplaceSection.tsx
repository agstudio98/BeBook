import { useEffect, useState } from 'react';
import { ExternalLink, Plus, Store } from 'lucide-react';

type Listing = { id: string; title: string; price: number; image: string; url: string; source: string };
const storageKey = 'bebook-community-listings';

export default function MarketplaceSection() {
  const [market, setMarket] = useState<Listing[]>([]);
  const [listings, setListings] = useState<Listing[]>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch { return []; }
  });
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('https://api.mercadolibre.com/sites/MLA/search?q=libros&limit=8')
      .then(r => { if (!r.ok) throw new Error('Mercado Libre no está disponible'); return r.json(); })
      .then(data => active && setMarket((data.results || []).map((p: any) => ({ id: `ml-${p.id}`, title: p.title, price: p.price, image: p.thumbnail, url: p.permalink, source: 'Mercado Libre' }))))
      .catch(() => active && setError('No se pudieron cargar publicaciones de Mercado Libre.'));
    return () => { active = false; };
  }, []);

  const publish = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || Number(price) <= 0) return;
    const next = [{ id: `local-${Date.now()}`, title: title.trim(), price: Number(price), image: image.trim() || 'https://placehold.co/600x800?text=BeBook', url: '', source: 'Comunidad BeBook' }, ...listings];
    setListings(next); localStorage.setItem(storageKey, JSON.stringify(next));
    setTitle(''); setPrice(''); setImage('');
  };
  const card = (p: Listing) => <article key={p.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
    <img src={p.image} alt="" className="h-48 w-full object-cover" />
    <div className="p-4"><p className="text-xs uppercase tracking-wider opacity-50">{p.source}</p><h3 className="mt-2 line-clamp-2 min-h-10">{p.title}</h3><p className="mt-3 text-xl font-semibold">{new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(p.price)}</p>
    {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm underline">Ver en Mercado Libre <ExternalLink size={14} /></a>}</div>
  </article>;
  return <section className="mt-20 border-t border-light-primary/10 pt-12">
    <div className="mb-8 flex items-center gap-3"><Store size={22} /><div><p className="text-[10px] font-bold uppercase tracking-[.3em] opacity-50">Más publicaciones</p><h2 className="text-3xl font-heading italic">Mercado Libre y comunidad</h2></div></div>
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]"><div><h3 className="mb-4 text-sm font-bold uppercase tracking-widest">Libros en Mercado Libre</h3>{error && <p className="mb-3 text-sm text-amber-700">{error}</p>}<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{market.map(card)}</div>
      <h3 className="mb-4 mt-10 text-sm font-bold uppercase tracking-widest">Publicaciones de la comunidad</h3><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{listings.length ? listings.map(card) : <p className="text-sm opacity-60">Todavía no hay productos publicados.</p>}</div></div>
      <form onSubmit={publish} className="h-fit rounded-2xl border border-light-primary/10 bg-white p-6"><h3 className="mb-5 flex items-center gap-2 font-semibold"><Plus size={18} /> Subir producto</h3><label className="mb-3 block text-xs font-semibold">Nombre<input required value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm" /></label><label className="mb-3 block text-xs font-semibold">Precio (ARS)<input required type="number" min="1" value={price} onChange={e => setPrice(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm" /></label><label className="mb-4 block text-xs font-semibold">URL de imagen (opcional)<input value={image} onChange={e => setImage(e.target.value)} className="mt-1 w-full rounded-lg border p-3 text-sm" /></label><button className="w-full rounded-xl bg-light-primary px-4 py-3 text-xs font-bold uppercase tracking-widest text-white">Publicar</button><p className="mt-3 text-[11px] opacity-50">La publicación se guarda en este navegador.</p></form>
    </div>
  </section>;
}
