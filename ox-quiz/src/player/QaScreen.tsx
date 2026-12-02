import { useState } from 'react';
import type { MeState, PublicState, QaPublic } from '../../shared/protocol';
import { ago } from '../lib/format';
import { getSocket } from '../lib/socket';
import { Badge } from '../ui/bits';
import { HeartIcon } from '../ui/icons';
import { AskBox, MyQuestions } from './AskBox';

type Sort = 'top' | 'new' | 'mine';

export function QaScreen({ state, me }: { state: PublicState; me: MeState }) {
  const [sort, setSort] = useState<Sort>('top');
  const selected = state.qa.items.find((i) => i.id === state.qa.selectedId) ?? null;
  const liked = new Set(me.liked);
  const mineIds = new Set(me.myQa.map((q) => q.id));
  const items = [...state.qa.items].sort((a, b) => (sort === 'new' ? b.createdAt - a.createdAt : b.likes - a.likes || a.createdAt - b.createdAt));
  const now = Date.now();

  return (
    <div className="flex flex-1 flex-col gap-3 pb-4 animate-rise">
      <div className="flex items-end justify-between pt-1">
        <h2 className="text-[24px] font-extrabold tracking-[-0.02em]">질문 받기</h2>
        {me.rank !== null && (
          <span className="pb-1 text-[13px] text-sub">
            내 순위 <span className="font-bold text-ink tabular-nums">{me.rank}등</span> · {me.correct}/{state.questionCount}
          </span>
        )}
      </div>

      <section className="h-[6.75rem] rounded-3xl border border-brand/30 bg-brand/10 px-5 py-4" aria-live="polite">
        <p className="text-[13px] font-bold text-brand">지금 답하는 질문</p>
        {selected ? (
          <p className="mt-1.5 line-clamp-2 text-[16px] leading-snug font-semibold break-words" key={selected.id}>
            {selected.text}
          </p>
        ) : (
          <p className="mt-1.5 text-[15px] leading-snug text-sub">발표자가 질문을 고르면 여기에 떠요</p>
        )}
      </section>

      <section className="rounded-3xl bg-surface p-5">
        {state.qa.open ? (
          <AskBox />
        ) : (
          <p className="py-2 text-center text-[15px] text-sub">지금은 질문을 받지 않아요</p>
        )}
      </section>

      <div className="mt-1 flex rounded-2xl bg-surface p-1" role="tablist" aria-label="질문 정렬">
        {(
          [
            ['top', '공감순'],
            ['new', '최신순'],
            ['mine', `내 질문 ${me.myQa.length}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={sort === key}
            onClick={() => setSort(key)}
            className={`h-10 flex-1 rounded-xl text-[14px] font-semibold transition-colors ${sort === key ? 'bg-raised text-ink' : 'text-sub'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {sort === 'mine' ? (
        me.myQa.length ? (
          <div className="-mt-5">
            <MyQuestions items={me.myQa} />
          </div>
        ) : (
          <p className="py-8 text-center text-[15px] text-sub">아직 보낸 질문이 없어요</p>
        )
      ) : items.length ? (
        <ul className="flex flex-col gap-2.5">
          {items.map((item) => (
            <QaItem
              key={item.id}
              item={item}
              now={now}
              liked={liked.has(item.id)}
              mine={mineIds.has(item.id)}
              live={item.id === state.qa.selectedId}
            />
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-[15px] text-sub">첫 질문을 남겨 보세요</p>
      )}
    </div>
  );
}

function QaItem({ item, now, liked, mine, live }: { item: QaPublic; now: number; liked: boolean; mine: boolean; live: boolean }) {
  const [busy, setBusy] = useState(false);
  const like = async () => {
    if (busy || mine) return;
    setBusy(true);
    try {
      await getSocket().timeout(5000).emitWithAck('qa:like', { id: item.id });
    } catch {
      /* 다음 상태가 오면 그대로 보인다 */
    }
    setBusy(false);
  };
  return (
    <li className={`rounded-2xl px-4 py-3.5 transition-colors ${live ? 'bg-brand/10 ring-1 ring-brand/40' : 'bg-surface'}`}>
      <p className="text-[15px] leading-relaxed break-words">{item.text}</p>
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[12px] text-faint">
          <span className="truncate">
            {item.author ?? '익명'} · {ago(item.createdAt, now)}
          </span>
          {mine && <Badge>내 질문</Badge>}
          {live && <Badge tone="brand">답변 중</Badge>}
          {item.answered && !live && <Badge tone="ok">답변 완료</Badge>}
        </div>
        <button
          type="button"
          onClick={() => void like()}
          disabled={mine}
          aria-pressed={liked}
          aria-label={mine ? `공감 ${item.likes}` : liked ? `공감 취소, 지금 ${item.likes}` : `공감하기, 지금 ${item.likes}`}
          className={`flex h-9 min-w-[4.25rem] shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-[14px] font-bold tabular-nums transition-[transform,background-color,color] active:scale-95 disabled:active:scale-100 ${
            liked ? 'bg-x/15 text-x' : 'bg-raised text-sub'
          } ${mine ? 'opacity-60' : ''}`}
        >
          <HeartIcon filled={liked} className="h-4 w-4" />
          {item.likes}
        </button>
      </div>
    </li>
  );
}
