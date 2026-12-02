import { useState } from 'react';
import type { HostQa, HostState, PublicState } from '../../shared/protocol';
import { ago } from '../lib/format';
import { Badge } from '../ui/bits';
import { HeartIcon } from '../ui/icons';
import type { Send } from './Console';

type Tab = 'visible' | 'held' | 'hidden';

/** 질문 고르기: 무대에 띄우기, 답변 완료, 숨기기, 금칙어에 걸린 질문 승인 */
export function QaModeration({ state, host, send }: { state: PublicState; host: HostState; send: Send }) {
  const [tab, setTab] = useState<Tab>('visible');
  const counts = { visible: 0, held: 0, hidden: 0 };
  for (const q of host.qa) counts[q.status]++;
  const selected = host.qa.find((q) => q.id === state.qa.selectedId) ?? null;
  const items = host.qa
    .filter((q) => q.status === tab)
    .sort((a, b) => (tab === 'visible' ? Number(a.answered) - Number(b.answered) || b.likes - a.likes || a.createdAt - b.createdAt : b.createdAt - a.createdAt));
  const now = Date.now();

  return (
    <section className="rounded-3xl bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[16px] font-bold">
          질문 <span className="tabular-nums">{host.qa.length}</span>개
        </h3>
        <span className={`text-[13px] font-semibold ${state.qa.open ? 'text-ok' : 'text-faint'}`}>{state.qa.open ? '받는 중' : '닫힘'}</span>
      </div>

      <div className="mt-3 h-[6.25rem] rounded-2xl border border-brand/35 bg-brand/10 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-bold text-brand">무대에 띄운 질문</p>
          {selected && (
            <div className="flex gap-1.5">
              <SmallButton onClick={() => void send({ type: 'qa-answered', id: selected.id, answered: true })}>답변 완료</SmallButton>
              <SmallButton onClick={() => void send({ type: 'qa-select', id: null })}>내리기</SmallButton>
            </div>
          )}
        </div>
        <p className={`mt-1.5 line-clamp-2 text-[14px] leading-snug ${selected ? 'font-semibold' : 'text-sub'}`}>
          {selected ? selected.text : '아래 목록에서 질문을 골라 "무대에 띄우기"를 누르세요'}
        </p>
      </div>

      <div className="mt-3 flex rounded-2xl bg-raised p-1" role="tablist" aria-label="질문 상태">
        {(
          [
            ['visible', '보이는 질문'],
            ['held', '검토 필요'],
            ['hidden', '숨긴 질문'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-semibold transition-colors ${tab === key ? 'bg-surface text-ink' : 'text-sub'}`}
          >
            {label}
            <span className={`tabular-nums ${key === 'held' && counts.held > 0 ? 'text-warn' : 'text-faint'}`}>{counts[key]}</span>
          </button>
        ))}
      </div>

      <ul className="mt-3 flex max-h-[34rem] flex-col gap-2 overflow-y-auto">
        {items.map((q) => (
          <Item key={q.id} q={q} now={now} live={q.id === state.qa.selectedId} send={send} />
        ))}
        {items.length === 0 && (
          <li className="py-8 text-center text-[14px] text-sub">
            {tab === 'visible' ? '아직 질문이 없어요' : tab === 'held' ? '검토할 질문이 없어요' : '숨긴 질문이 없어요'}
          </li>
        )}
      </ul>
    </section>
  );
}

function Item({ q, now, live, send }: { q: HostQa; now: number; live: boolean; send: Send }) {
  // 익명 질문은 진행 콘솔에서도 이름을 보여 주지 않는다(금칙어에 걸린 질문만 서버가 닉네임을 보낸다)
  const who = q.anonymous ? (q.name ? `익명 (${q.name})` : '익명') : q.name;
  return (
    <li className={`rounded-2xl px-4 py-3 ${live ? 'bg-brand/10 ring-1 ring-brand/40' : 'bg-raised'}`}>
      <p className={`text-[15px] leading-relaxed break-words ${q.answered ? 'text-sub' : ''}`}>{q.text}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-faint">
        <span>
          {who} · {ago(q.createdAt, now)}
        </span>
        <span className="inline-flex items-center gap-1 text-x">
          <HeartIcon filled className="h-3.5 w-3.5" />
          <span className="font-bold tabular-nums">{q.likes}</span>
        </span>
        {q.flagged && <Badge tone="warn">금칙어</Badge>}
        {q.answered && <Badge tone="ok">답변 완료</Badge>}
        {live && <Badge tone="brand">무대에 띄움</Badge>}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {q.status === 'visible' && !live && <SmallButton primary onClick={() => void send({ type: 'qa-select', id: q.id })}>무대에 띄우기</SmallButton>}
        {q.status === 'visible' && (
          <SmallButton onClick={() => void send({ type: 'qa-answered', id: q.id, answered: !q.answered })}>{q.answered ? '답변 완료 취소' : '답변 완료'}</SmallButton>
        )}
        {q.status === 'held' && <SmallButton primary onClick={() => void send({ type: 'qa-status', id: q.id, status: 'visible' })}>보이게 하기</SmallButton>}
        {q.status !== 'hidden' ? (
          <SmallButton onClick={() => void send({ type: 'qa-status', id: q.id, status: 'hidden' })}>숨기기</SmallButton>
        ) : (
          <SmallButton onClick={() => void send({ type: 'qa-status', id: q.id, status: 'visible' })}>다시 보이기</SmallButton>
        )}
      </div>
    </li>
  );
}

function SmallButton({ children, onClick, primary = false }: { children: string; onClick: () => void; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 rounded-lg px-2.5 text-[13px] font-semibold transition-[transform,background-color] active:scale-[0.97] ${
        primary ? 'bg-brand text-bg' : 'bg-surface text-ink hover:bg-line'
      }`}
    >
      {children}
    </button>
  );
}
