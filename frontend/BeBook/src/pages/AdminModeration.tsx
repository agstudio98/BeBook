import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Check, ClipboardCheck, Loader2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import AdminTracking from './AdminTracking';

type Submission = { _id: string; name: string; author: string; image: string; description: string; category: string; tags: string[]; price: number; sellerPseudonym: string; createdAt: string };
type Checks = { isBook: boolean; relevantTitle: boolean; goodCondition: boolean; lawfulSale: boolean };
const checkLabels: Record<keyof Checks, string> = { isBook: 'Es un libro físico apto para el catálogo', relevantTitle: 'El título y los datos corresponden al libro', goodCondition: 'La foto permite comprobar que está en buen estado', lawfulSale: 'La publicación describe una venta legítima y clara' };

export default function AdminModeration() {
  const { user, authReady } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [checks, setChecks] = useState<Record<string, Checks>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeSection, setActiveSection] = useState<'catalog' | 'tracking'>('catalog');
  const loadQueue = useCallback(async () => {
    setLoading(true); setError('');
    try { const { data } = await API.get('/products/moderation'); setSubmissions(Array.isArray(data.submissions) ? data.submissions : []); }
    catch (requestError: any) { setError(requestError.response?.data?.message || 'No se pudo cargar la cola de moderación.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if (user?.isAdmin) void loadQueue(); }, [user?.isAdmin, loadQueue]);
  if (!authReady) return <main className="min-h-screen bg-light-bg pt-32 text-center">Cargando sesión…</main>;
  if (!user?.isAdmin) return <Navigate to="/catalog" replace />;

  const approve = async (submission: Submission) => {
    const selected = checks[submission._id];
    if (!selected || !Object.values(selected).every(Boolean)) return;
    setBusyId(submission._id); setError(''); setNotice('');
    try { await API.post(`/products/moderation/${submission._id}/approve`, { checks: selected }); setNotice(`“${submission.name}” ya está publicado en el catálogo.`); await loadQueue(); }
    catch (requestError: any) { setError(requestError.response?.data?.message || 'No se pudo aprobar el libro.'); }
    finally { setBusyId(''); }
  };
  const reject = async (submission: Submission) => {
    const note = (notes[submission._id] || '').trim();
    if (note.length < 10 || note.length > 300) { setError('El motivo de rechazo debe tener entre 10 y 300 caracteres.'); return; }
    setBusyId(submission._id); setError(''); setNotice('');
    try { await API.post(`/products/moderation/${submission._id}/reject`, { note }); setNotice(`Se rechazó “${submission.name}” y el vendedor verá el motivo.`); await loadQueue(); }
    catch (requestError: any) { setError(requestError.response?.data?.message || 'No se pudo rechazar el libro.'); }
    finally { setBusyId(''); }
  };

  return <main className="min-h-screen bg-light-bg px-4 pb-20 pt-32 text-light-text sm:px-8">
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.3em] text-light-primary">Administración BeBook</p><h1 className="text-4xl font-heading italic sm:text-5xl">{activeSection === 'catalog' ? 'Moderación del catálogo' : 'Seguimiento de pedidos'}</h1>{activeSection === 'catalog' && <><p className="mt-3 max-w-2xl text-sm opacity-65">Revisá cada publicación antes de que aparezca en la tienda. La aprobación exige confirmar todos los criterios.</p><Link to="/admin/sucursales-review" className="mt-4 inline-block rounded-xl border border-light-primary/20 px-4 py-3 text-xs font-bold uppercase tracking-wider">Moderación de librerías y bibliotecas →</Link></>}</div>{activeSection === 'catalog' && <button onClick={() => void loadQueue()} className="rounded-xl border border-light-primary/20 px-5 py-3 text-xs font-bold uppercase tracking-wider">Actualizar cola</button>}</div>
      <nav className="mb-6 flex gap-2 overflow-x-auto border-b border-light-primary/10 pb-3"><button onClick={() => setActiveSection('catalog')} className={`shrink-0 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider ${activeSection === 'catalog' ? 'bg-light-primary text-white' : 'bg-white'}`}>Moderación catálogo</button><button onClick={() => setActiveSection('tracking')} className={`shrink-0 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider ${activeSection === 'tracking' ? 'bg-light-primary text-white' : 'bg-white'}`}>Seguimiento de pedidos</button></nav>
      {activeSection === 'tracking' ? <AdminTracking /> : <>{error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}{notice && <p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">{notice}</p>}
      {loading ? <div className="flex justify-center py-20"><Loader2 className="animate-spin text-light-primary" /></div> : submissions.length === 0 ? <div className="rounded-3xl border border-light-primary/10 bg-white p-12 text-center"><ClipboardCheck size={40} className="mx-auto mb-4 text-light-primary" /><h2 className="text-xl font-semibold">La cola está vacía</h2><p className="mt-2 text-sm opacity-60">Las nuevas publicaciones aparecerán aquí.</p></div> : <div className="space-y-6">{submissions.map(submission => {
        const selected = checks[submission._id] || { isBook: false, relevantTitle: false, goodCondition: false, lawfulSale: false };
        return <article key={submission._id} className="grid overflow-hidden rounded-3xl border border-light-primary/10 bg-white shadow-sm lg:grid-cols-[280px_1fr]"><div className="min-h-64 bg-light-accent"><img src={submission.image} alt={`Foto de ${submission.name}`} className="h-full min-h-64 w-full object-cover" /></div><div className="p-5 sm:p-8"><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-amber-100 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-800">En revisión</span><h2 className="mt-3 text-2xl font-heading italic">{submission.name}</h2><p className="mt-1 text-sm">Autor: {submission.author} · Género: {submission.category}</p></div><p className="font-semibold">{new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(submission.price)}</p></div>
          <p className="text-sm leading-relaxed">{submission.description}</p><div className="mt-3 flex flex-wrap gap-2">{submission.tags.map(tag => <span key={tag} className="rounded-full bg-light-primary/10 px-3 py-1 text-xs">#{tag}</span>)}</div><p className="mt-4 text-xs uppercase tracking-wider opacity-60">Vendedor: <strong>{submission.sellerPseudonym}</strong> · {new Date(submission.createdAt).toLocaleDateString('es-AR')}</p>
          <div className="mt-6 rounded-2xl bg-light-bg p-4"><h3 className="mb-3 text-xs font-bold uppercase tracking-widest">Criterios para aprobar</h3><div className="grid gap-3 sm:grid-cols-2">{(Object.keys(checkLabels) as (keyof Checks)[]).map(key => <label key={key} className="flex cursor-pointer items-start gap-2 text-sm"><input type="checkbox" checked={Boolean(selected[key])} onChange={event => setChecks(current => ({ ...current, [submission._id]: { ...selected, [key]: event.target.checked } }))} className="mt-0.5 accent-amber-800" />{checkLabels[key]}</label>)}</div></div>
          <label className="mt-5 block text-xs font-bold uppercase tracking-widest">Motivo para rechazar<input value={notes[submission._id] || ''} onChange={event => setNotes(current => ({ ...current, [submission._id]: event.target.value }))} maxLength={300} placeholder="Explicale al vendedor qué debe corregir (10 a 300 caracteres)" className="mt-2 w-full rounded-xl border border-light-primary/15 p-3 text-sm font-normal normal-case tracking-normal" /></label>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-end"><button disabled={busyId === submission._id} onClick={() => void reject(submission)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-red-200 px-5 text-sm font-semibold text-red-700 disabled:opacity-50"><X size={16} /> Rechazar</button><button disabled={busyId === submission._id || !Object.values(selected).every(Boolean)} onClick={() => void approve(submission)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-light-primary px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">{busyId === submission._id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Aprobar y publicar</button></div>
        </div></article>;
      })}</div>}</>}
    </div>
  </main>;
}
