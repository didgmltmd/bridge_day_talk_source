import { useState, type FormEvent } from 'react';
import { LIMITS, type QuizMeta } from '../../shared/protocol';

interface Props {
  meta: QuizMeta;
  defaultName: string;
  onJoin: (name: string) => Promise<string | null>;
  connected: boolean;
  online: number;
}

export function JoinScreen({ meta, defaultName, onJoin, connected, online }: Props) {
  const [name, setName] = useState(defaultName);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const value = name.trim();
    if (!value) {
      setError('닉네임을 입력해 주세요');
      return;
    }
    setBusy(true);
    setError('');
    const err = await onJoin(value);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="flex flex-1 flex-col animate-rise">
      <div className="pt-8">
        <p className="text-[15px] font-bold text-brand">OX 퀴즈</p>
        <h1 className="mt-2 text-[29px] leading-[1.25] font-extrabold tracking-[-0.02em] text-balance">{meta.title}</h1>
        {meta.subtitle && <p className="mt-3 text-[16px] leading-relaxed text-sub">{meta.subtitle}</p>}
      </div>

      <form onSubmit={submit} className="mt-auto pt-10 pb-2" noValidate>
        <label htmlFor="nickname" className="text-[14px] font-semibold text-sub">
          닉네임
        </label>
        <input
          id="nickname"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIMITS.nameMax}
          autoComplete="nickname"
          enterKeyHint="go"
          placeholder={`순위표에 보일 이름 (${LIMITS.nameMax}자까지)`}
          aria-invalid={error ? true : undefined}
          aria-describedby="nickname-error"
          className="mt-2 h-14 w-full rounded-2xl border border-line bg-surface px-4 text-[18px] font-semibold transition-colors placeholder:font-normal placeholder:text-faint focus:border-brand focus:outline-none"
        />
        <p id="nickname-error" className="mt-2 h-5 text-[14px] text-x" role="alert">
          {error}
        </p>
        <button
          type="submit"
          disabled={busy || !connected}
          className="mt-2 h-14 w-full rounded-2xl bg-brand text-[17px] font-bold text-bg transition-[transform,opacity] active:scale-[0.98] disabled:opacity-50"
        >
          {busy ? '들어가는 중…' : connected ? '입장하기' : '연결하는 중…'}
        </button>
        <p className="mt-4 text-center text-[13px] text-faint">
          지금 <span className="font-semibold text-sub tabular-nums">{online}</span>명이 들어와 있어요
        </p>
      </form>
    </div>
  );
}
