import { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, FileText, PackageCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';

type Notice = { id: string; title: string; detail: string; date: string; href: string; kind: 'order' | 'submission' };
type SeenMap = Record<string, string>;

export default function NotificationBell() {
  const { user } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [seen, setSeen] = useState<SeenMap>(() => { try { return JSON.parse(localStorage.getItem('bebook-notification-seen') || '{}'); } catch { return {}; } });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) { setNotices([]); return; }
    let active = true;
    const refresh = async () => {
      const [ordersResult, submissionsResult] = await Promise.allSettled([API.get('/orders/myorders'), API.get('/products/submissions/mine')]);
      if (!active) return;
      const next: Notice[] = [];
      if (ordersResult.status === 'fulfilled') for (const order of ordersResult.value.data || []) {
        const status = order.isPaid ? (order.isDelivered ? 'delivered' : `${order.trackingStatus || 'paid'}-${order.trackingStage || 0}`) : order.paymentStatus || 'pending';
        const labels: Record<string, string> = { pending: 'Pago pendiente', approved: 'Compra confirmada', in_process: 'Pago en revisión', rejected: 'Pago rechazado', preparing: 'Pedido en preparación', at_distribution_center: 'Pedido en distribución', left_distribution_center: 'Pedido en camino', handed_to_carrier: 'Pedido en camino', arrived_at_home: 'Pedido en tu domicilio', delivered: 'Pedido entregado', delivery_issue: 'Novedad en la entrega' };
        const label = labels[status] || (order.isPaid ? 'Compra confirmada' : 'Compra pendiente');
        next.push({ id: `order-${order._id}`, title: label, detail: `Pedido #${String(order._id).slice(-8).toUpperCase()} · ${(order.orderItems || []).map((item: any) => item.name).join(', ')}`, date: order.updatedAt || order.createdAt, href: '/profile', kind: 'order' });
      }
      if (submissionsResult.status === 'fulfilled') for (const item of submissionsResult.value.data?.submissions || []) {
        const label = item.status === 'approved' ? 'Libro aprobado' : item.status === 'rejected' ? 'Libro rechazado' : item.status === 'pending' ? 'Libro en revisión' : 'Moderación en curso';
        next.push({ id: `submission-${item._id}`, title: label, detail: `${item.name}${item.reviewNote ? ` · ${item.reviewNote}` : ''}`, date: item.updatedAt || item.createdAt, href: '/catalog', kind: 'submission' });
      }
      setNotices(next.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 30));
    };
    void refresh(); const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user]);

  const unread = useMemo(() => notices.filter(item => seen[item.id] !== item.date).length, [notices, seen]);
  const markAllRead = () => { const next = { ...seen, ...Object.fromEntries(notices.map(item => [item.id, item.date])) }; setSeen(next); localStorage.setItem('bebook-notification-seen', JSON.stringify(next)); };
  if (!user) return null;
  return <div className="relative"><button type="button" aria-label={`Notificaciones${unread ? `, ${unread} sin leer` : ''}`} aria-expanded={open} onClick={() => { setOpen(value => !value); }} className="relative rounded-full p-3 transition-colors hover:bg-light-primary/5"><Bell size={18}/>{unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}</button>
    {open && <div className="absolute right-0 top-full z-[80] mt-3 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-light-primary/10 bg-white shadow-2xl"><div className="flex items-center justify-between border-b px-4 py-3"><h2 className="font-heading text-lg italic">Notificaciones</h2><button onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-semibold text-light-primary"><CheckCheck size={14}/> Marcar leídas</button></div><div className="max-h-[65vh] overflow-y-auto">{notices.length === 0 ? <p className="p-5 text-sm opacity-60">Todavía no hay novedades.</p> : notices.map(item => { const isUnread = seen[item.id] !== item.date; const Icon = item.kind === 'order' ? PackageCheck : FileText; return <Link key={item.id} to={item.href} onClick={() => { const next = { ...seen, [item.id]: item.date }; setSeen(next); localStorage.setItem('bebook-notification-seen', JSON.stringify(next)); setOpen(false); }} className={`flex gap-3 border-b px-4 py-3 hover:bg-light-bg ${isUnread ? 'bg-light-primary/[.04]' : ''}`}><Icon size={18} className="mt-1 shrink-0 text-light-primary"/><span className="min-w-0 flex-1"><b className="block text-sm">{item.title}{isUnread && <i className="ml-2 inline-block h-2 w-2 rounded-full bg-light-primary"/>}</b><span className="mt-1 block truncate text-xs opacity-65">{item.detail}</span><time className="mt-1 block text-[10px] opacity-45">{new Date(item.date).toLocaleString('es-AR')}</time></span></Link>; })}</div></div>}
  </div>;
}
