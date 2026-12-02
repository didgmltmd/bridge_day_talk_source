import type { MeState, PublicState } from '../../shared/protocol';

const MEDAL = ['bg-[#fcd34d] text-bg', 'bg-[#cbd5e1] text-bg', 'bg-[#f0a875] text-bg'];

export function ResultScreen({ state, me }: { state: PublicState; me: MeState }) {
  const top = state.leaderboard?.slice(0, 3) ?? [];
  return (
    <div className="flex flex-1 flex-col gap-3 pb-2 animate-rise">
      <section className="rounded-3xl bg-surface px-6 pt-7 pb-6 text-center">
        <p className="text-[15px] font-semibold text-sub">최종 결과</p>
        <p className="mt-3 text-[64px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
          {me.rank ?? '-'}
          <span className="ml-1 text-[26px] font-bold text-sub">등</span>
        </p>
        <p className="mt-3 text-[15px] text-sub">
          <span className="tabular-nums">{me.totalPlayers}</span>명 중 · <span className="tabular-nums">{me.correct}</span>/{state.questionCount} 정답
        </p>
        <div className="mt-4 flex h-9 items-center justify-center">
          {me.alive && <span className="inline-flex h-9 items-center rounded-full bg-ok/15 px-4 text-[14px] font-bold text-ok animate-pop">끝까지 전부 맞혔어요</span>}
        </div>
      </section>

      <section className="rounded-3xl bg-surface p-5">
        <h3 className="px-1 text-[15px] font-semibold text-sub">상위 3명</h3>
        <ol className="mt-2 flex flex-col">
          {top.map((row, i) => (
            <li key={row.name} className="flex h-14 items-center gap-3 border-b border-line/60 px-1 last:border-0">
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-extrabold ${MEDAL[i] ?? 'bg-raised'}`}>{row.rank}</span>
              <span className={`min-w-0 flex-1 truncate text-[16px] font-semibold ${row.name === me.name ? 'text-brand' : ''}`}>{row.name}</span>
              <span className="text-[14px] text-sub tabular-nums">
                {row.correct}/{state.questionCount}
              </span>
            </li>
          ))}
          {top.length === 0 && <li className="px-1 py-4 text-[15px] text-sub">순위를 모으는 중이에요</li>}
        </ol>
      </section>

      <p className="mt-auto pt-4 text-center text-[14px] text-faint">잠시 뒤 질문을 받아요</p>
    </div>
  );
}
