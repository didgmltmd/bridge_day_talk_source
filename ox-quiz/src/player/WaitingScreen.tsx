import type { MeState, PublicState } from '../../shared/protocol';
import { CheckIcon } from '../ui/icons';
import { AskBox, MyQuestions } from './AskBox';

export function WaitingScreen({ state, me }: { state: PublicState; me: MeState }) {
  const canAskEarly = state.qa.earlyOpen && state.qa.open;
  return (
    <div className="flex flex-1 flex-col gap-3 pb-4 animate-rise">
      <section className="rounded-3xl bg-surface p-6">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-ok/15 text-ok">
          <CheckIcon className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-[22px] leading-snug font-bold tracking-[-0.01em]">
          {me.name}님,
          <br />곧 OX 퀴즈가 시작돼요
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-sub">
          발표를 들으며 기다려 주세요. 지금 <span className="font-bold text-ink tabular-nums">{state.players.online}</span>명이 함께해요
        </p>
      </section>

      <section className="rounded-3xl bg-surface p-6">
        <h3 className="text-[15px] font-semibold text-sub">이렇게 해요</h3>
        <ol className="mt-3 flex flex-col gap-3 text-[15px] leading-snug">
          {[
            '문제가 나오면 O 또는 X를 눌러요',
            `모두 ${state.questionCount}문제, 시간 안에 골라야 해요`,
            '많이, 빨리 맞힐수록 순위가 올라가요',
          ].map((line, i) => (
            <li key={line} className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-raised text-[13px] font-bold text-brand tabular-nums">
                {i + 1}
              </span>
              {line}
            </li>
          ))}
        </ol>
      </section>

      {canAskEarly && (
        <section className="rounded-3xl bg-surface p-6">
          <h3 className="text-[17px] font-bold">궁금한 점은 미리 남겨 두세요</h3>
          <p className="mt-1 text-[14px] text-sub">퀴즈가 끝나면 발표자가 골라서 답해요</p>
          <AskBox className="mt-4" />
          <MyQuestions items={me.myQa} />
        </section>
      )}
    </div>
  );
}
