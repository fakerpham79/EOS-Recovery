import type React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export function PageHeader({
  eyebrow,
  title,
  desc,
  action,
  tone = 'ocean',
}: {
  eyebrow: string;
  title: string;
  desc: string;
  action?: React.ReactNode;
  tone?: 'ocean' | 'rpg';
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div
          className={`mb-2 text-[11px] font-bold uppercase tracking-[0.16em] ${
            tone === 'rpg' ? 'text-violet-300' : 'text-sky-300'
          }`}
        >
          {eyebrow}
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-50 sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm text-slate-400">{desc}</p>
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'ocean',
}: {
  label: string;
  value: string | number;
  sub: string;
  icon: React.ReactNode;
  tone?: 'ocean' | 'rpg' | 'teal' | 'amber';
}) {
  const iconClass =
    tone === 'rpg'
      ? 'text-violet-300 bg-violet-500/12 border-violet-400/20'
      : tone === 'teal'
        ? 'text-emerald-300 bg-emerald-500/12 border-emerald-400/20'
        : tone === 'amber'
          ? 'text-amber-300 bg-amber-500/12 border-amber-400/20'
          : 'text-sky-300 bg-sky-500/12 border-sky-400/20';

  return (
    <div className={`${tone === 'rpg' ? 'rpg-panel-subtle' : 'ocean-panel'} p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</span>
        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${iconClass}`}>
          {icon}
        </span>
      </div>
      <div className="mt-3 text-2xl font-extrabold tracking-tight text-slate-50">{value}</div>
      <div className="mt-1 text-xs text-slate-400">{sub}</div>
    </div>
  );
}

export function Badge({
  children,
  tone = 'ocean',
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'ocean' | 'rpg' | 'teal' | 'amber' | 'rose' | 'slate';
  className?: string;
}) {
  const styles: Record<string, string> = {
    ocean: 'bg-sky-500/12 text-sky-200 border-sky-400/25',
    rpg: 'bg-violet-500/14 text-violet-200 border-violet-400/28',
    teal: 'bg-emerald-500/12 text-emerald-200 border-emerald-400/25',
    amber: 'bg-amber-500/12 text-amber-200 border-amber-400/25',
    rose: 'bg-rose-500/12 text-rose-200 border-rose-400/25',
    slate: 'bg-slate-700/35 text-slate-300 border-slate-500/25',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  tone = 'ocean',
  className = '',
}: {
  value: number;
  tone?: 'ocean' | 'rpg' | 'teal';
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value || 0));
  const bar =
    tone === 'rpg'
      ? 'bg-gradient-to-r from-indigo-500 via-violet-400 to-sky-400'
      : tone === 'teal'
        ? 'bg-gradient-to-r from-emerald-500 to-cyan-300'
        : 'bg-gradient-to-r from-sky-500 to-cyan-300';
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-800/90 ${className}`}>
      <div className={`h-full rounded-full transition-all duration-300 ${bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  desc,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/20 bg-sky-500/10 text-sky-300">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-slate-100">{title}</h3>
      <p className="max-w-md text-xs leading-relaxed text-slate-400">{desc}</p>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Xác nhận',
  cancelLabel = 'Hủy',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onCancel}
    >
      <div
        className="ocean-panel w-full max-w-md p-6 shadow-2xl"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {danger && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
                <AlertTriangle size={18} />
              </span>
            )}
            <h2 id="confirm-modal-title" className="text-base font-bold text-slate-100">
              {title}
            </h2>
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-lg border border-slate-600/40 bg-slate-800/70 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700/80"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
              danger
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
