import React from 'react';
import { motion } from 'framer-motion';
import { CreditCard, ShieldCheck, Wallet, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export const MembershipTab: React.FC = () => {
  const { t } = useTranslation();
  return <motion.div key="membresia" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
    <div><h3 className="text-2xl font-heading italic text-light-text">{t('PROFILE.MEMBERSHIP.TITLE')}</h3><p className="mt-2 text-sm opacity-60">{t('PROFILE.MEMBERSHIP.PAYMENT_INFO')}</p></div>
    <div className="rounded-3xl border border-light-primary/10 bg-light-accent p-6 sm:p-8">
      <div className="mb-5 flex items-center gap-3 text-light-primary"><ShieldCheck size={24} /><h4 className="font-bold">{t('PROFILE.MEMBERSHIP.CHECKOUT_TITLE')}</h4></div>
      <p className="text-sm leading-relaxed opacity-70">{t('PROFILE.MEMBERSHIP.CHECKOUT_INFO')}</p>
      <div className="mt-6 flex flex-wrap gap-3"><span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold"><Wallet size={15} /> Mercado Pago</span><span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold"><CreditCard size={15} /> Visa</span><span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold"><CreditCard size={15} /> Mastercard</span></div>
      <Link to="/catalog" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-light-primary px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-90">{t('PROFILE.MEMBERSHIP.BROWSE_BOOKS')}<ArrowRight size={16} /></Link>
    </div>
  </motion.div>;
};
