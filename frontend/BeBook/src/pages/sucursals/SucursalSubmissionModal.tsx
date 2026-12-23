import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import API from '../../api/axios';
import CustomDialog from '../../components/CustomDialog';

const emptyForm = { name: '', kind: 'Librería', address: '', city: '', province: '', postalCode: '', country: 'Argentina', phone: '', email: '', contactName: '', notes: '' };
type FormData = typeof emptyForm;

export default function SucursalSubmissionModal() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await API.post('/sucursales/submissions', form);
      setForm(emptyForm); setOpen(false); setSuccessOpen(true);
    } catch (e: any) { setError(e.response?.data?.message || 'No se pudo enviar la propuesta.'); }
    finally { setBusy(false); }
  };
  const set = (key: keyof FormData, value: string) => setForm(current => ({ ...current, [key]: value }));
  const inputClass = 'mt-1 w-full rounded-xl border border-light-primary/15 p-3 text-sm';
  return <>
    <CustomDialog isOpen={successOpen} onClose={() => setSuccessOpen(false)} type="success" title="Propuesta enviada" message="Gracias. La propuesta quedó en moderación; el equipo verificará el lugar y se contactará antes de publicarlo." confirmText="Entendido" />
    <button onClick={() => user ? setOpen(true) : navigate('/auth')} className="fixed bottom-5 left-4 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-2xl rounded-bl-md border border-light-primary/10 bg-white px-4 py-3 text-left text-sm font-semibold text-light-primary shadow-xl transition-all hover:-translate-y-1 hover:shadow-2xl sm:bottom-7 sm:left-7 sm:px-5 sm:py-4"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-light-primary text-white"><Plus size={18} /></span><span>¿Tienes una librería o biblioteca?</span></button>
    <AnimatePresence>{open && <motion.div className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}><motion.form onSubmit={submit} onClick={event => event.stopPropagation()} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="relative my-6 w-full max-w-xl rounded-3xl bg-white p-7 shadow-2xl">
      <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="absolute right-5 top-5 rounded-full p-2 hover:bg-gray-100"><X size={20} /></button>
      <p className="text-xs font-bold uppercase tracking-[.25em] opacity-50">Sumá un espacio de lectura</p><h2 className="mb-2 mt-2 text-3xl font-heading italic">Proponer una librería o biblioteca</h2><p className="mb-6 text-sm opacity-65">El equipo verificará que el lugar exista y se contactará antes de publicarlo.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">Tipo *<select required value={form.kind} onChange={e => set('kind', e.target.value)} className={inputClass}><option>Librería</option><option>Biblioteca</option></select></label>
        <label className="block text-sm font-medium">Nombre *<input required minLength={2} maxLength={100} value={form.name} onChange={e => set('name', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium sm:col-span-2">Dirección *<input required maxLength={180} value={form.address} onChange={e => set('address', e.target.value)} className={inputClass} placeholder="Calle y altura" /></label>
        <label className="block text-sm font-medium">Ciudad *<input required maxLength={80} value={form.city} onChange={e => set('city', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium">Provincia *<input required maxLength={80} value={form.province} onChange={e => set('province', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium">Código postal<input maxLength={20} value={form.postalCode} onChange={e => set('postalCode', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium">País *<input required maxLength={80} value={form.country} onChange={e => set('country', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium">Persona de contacto *<input required maxLength={100} value={form.contactName} onChange={e => set('contactName', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium">Teléfono *<input required type="tel" maxLength={40} value={form.phone} onChange={e => set('phone', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium sm:col-span-2">Email de contacto *<input required type="email" maxLength={160} value={form.email} onChange={e => set('email', e.target.value)} className={inputClass} /></label>
        <label className="block text-sm font-medium sm:col-span-2">Información adicional<textarea maxLength={1000} rows={3} value={form.notes} onChange={e => set('notes', e.target.value)} className={inputClass} placeholder="Sitio web, horarios u otros datos para ayudar a verificar el lugar" /></label>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="mt-5 w-full rounded-xl bg-light-primary p-4 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60">{busy ? 'Enviando…' : 'Enviar para moderación'}</button>
    </motion.form></motion.div>}</AnimatePresence>
  </>;
}
