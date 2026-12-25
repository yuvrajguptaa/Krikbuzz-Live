import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import { removeToast } from '../redux/uiSlice';

export function ToastContainer() {
  const dispatch = useDispatch();
  const toasts = useSelector((s) => s.ui.toasts);

  useEffect(() => {
    if (toasts.length === 0) return undefined;
    const timers = toasts.map((t) =>
      setTimeout(() => dispatch(removeToast(t.id)), 4500)
    );
    return () => timers.forEach(clearTimeout);
  }, [toasts, dispatch]);

  return (
    <div
      className="fixed bottom-20 lg:bottom-5 right-3 sm:right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-1.5rem)] sm:w-full pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const styles =
            toast.type === 'success'
              ? 'border-emerald-500/40 bg-navy-900/95 text-emerald-100 shadow-[0_8px_30px_-8px_rgba(16,185,129,0.35)]'
              : toast.type === 'error'
                ? 'border-red-500/40 bg-navy-900/95 text-red-100 shadow-[0_8px_30px_-8px_rgba(239,68,68,0.35)]'
                : toast.type === 'warning'
                  ? 'border-amber-500/40 bg-navy-900/95 text-amber-100 shadow-[0_8px_30px_-8px_rgba(245,158,11,0.35)]'
                  : 'border-white/10 bg-navy-900/95 text-slate-100 shadow-broadcast';

          const accent =
            toast.type === 'success'
              ? 'text-emerald-400'
              : toast.type === 'error'
                ? 'text-red-400'
                : toast.type === 'warning'
                  ? 'text-amber-400'
                  : 'text-sky-400';

          const Icon =
            toast.type === 'success'
              ? CheckCircle2
              : toast.type === 'error'
                ? AlertCircle
                : toast.type === 'warning'
                  ? AlertTriangle
                  : Info;

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs sm:text-sm backdrop-blur-xl ${styles}`}
            >
              <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${accent}`} aria-hidden="true" />
              <p className="flex-1 leading-snug">{toast.message}</p>
              <button
                onClick={() => dispatch(removeToast(toast.id))}
                className="rounded-md p-0.5 opacity-60 hover:opacity-100 transition-opacity"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
