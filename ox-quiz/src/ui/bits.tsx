import type { ReactNode } from 'react';

export function ConnectionDot({ connected, label = true }: { connected: boolean; label?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-sub" role="status">
      <span className={`h-2 w-2 rounded-full transition-colors ${connected ? 'bg-ok' : 'bg-warn'}`} aria-hidden="true" />
      {label && !connected ? '다시 연결하는 중' : <span className="sr-only">{connected ? '연결됨' : '연결 끊김'}</span>}
    </span>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-[14px] text-sub"
    >
      <span className={`relative h-6 w-10 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-line'}`} aria-hidden="true">
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`}
        />
      </span>
      {label}
    </button>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'ok' | 'warn' | 'x'; children: ReactNode }) {
  const tones = {
    neutral: 'bg-raised text-sub',
    brand: 'bg-brand/15 text-brand',
    ok: 'bg-ok/15 text-ok',
    warn: 'bg-warn/15 text-warn',
    x: 'bg-x/15 text-x',
  } as const;
  return <span className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[12px] font-bold ${tones[tone]}`}>{children}</span>;
}

export function Center({ children }: { children: ReactNode }) {
  return <div className="flex flex-1 items-center justify-center py-16 text-center text-[15px] text-sub animate-fade">{children}</div>;
}
