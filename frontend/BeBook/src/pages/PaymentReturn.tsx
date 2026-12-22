import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, CircleAlert, Clock3, Loader2 } from 'lucide-react';
import API from '../api/axios';
import { useCart } from '../context/CartContext';

type PaymentState = 'loading' | 'approved' | 'pending' | 'failed' | 'error';

export default function PaymentReturn() {
  const [params] = useSearchParams();
  const { clearCart } = useCart();
  const clearCartRef = useRef(clearCart);
  clearCartRef.current = clearCart;
  const orderId = params.get('orderId');
  const [state, setState] = useState<PaymentState>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    if (!orderId) { setState('error'); return; }
    setRefreshing(true);
    try {
      const { data } = await API.get(`/orders/${orderId}`);
      if (data.isPaid) clearCartRef.current();
      setState(data.isPaid ? 'approved' : data.paymentStatus === 'rejected' || data.paymentStatus === 'cancelled' ? 'failed' : 'pending');
    } catch { setState('error'); }
    finally { setRefreshing(false); }
  }, [orderId]);
  useEffect(() => { void refresh(); }, [refresh]);

  const content = {
    loading: { icon: <Loader2 className="animate-spin" size={36} />, title: 'Consultando el pago', text: 'Estamos verificando la orden con BeBook.' },
    approved: { icon: <CheckCircle2 size={36} />, title: 'Pago confirmado', text: 'Tu compra quedó registrada.' },
    pending: { icon: <Clock3 size={36} />, title: 'Pago pendiente', text: 'Mercado Pago todavía está confirmando el pago. Podés revisar el estado de nuevo en unos instantes.' },
    failed: { icon: <CircleAlert size={36} />, title: 'Pago no aprobado', text: 'No se registró un pago aprobado. Podés volver al catálogo e intentar otra vez.' },
    error: { icon: <CircleAlert size={36} />, title: 'No pudimos consultar la orden', text: 'Iniciá sesión con la cuenta que realizó la compra y volvé a revisar el estado.' },
  }[state];

  return <main className="flex min-h-[70vh] items-center justify-center px-4 pt-24"><section className="w-full max-w-xl rounded-3xl border border-light-primary/10 bg-white p-8 text-center shadow-xl sm:p-12"><div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-light-primary/10 text-light-primary">{content.icon}</div><h1 className="font-heading text-3xl italic">{content.title}</h1><p className="mx-auto mt-3 max-w-md text-sm opacity-65">{content.text}</p><div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row"><Link to="/catalog" className="rounded-xl bg-light-primary px-6 py-3 text-xs font-bold uppercase tracking-wider text-white">Volver al catálogo</Link>{state === 'pending' && <button onClick={() => void refresh()} disabled={refreshing} className="rounded-xl border border-light-primary/20 px-6 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50">{refreshing ? 'Consultando…' : 'Actualizar estado'}</button>}</div></section></main>;
}
