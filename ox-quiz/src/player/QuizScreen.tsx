import { useState } from 'react';
import type { Choice, MeState, PublicState } from '../../shared/protocol';
import { useTicker } from '../lib/hooks';
import { getSocket, NETWORK_ERROR } from '../lib/socket';
import { OxMark } from '../ui/icons';

type Phase = 'question' | 'locked' | 'reveal';
type ButtonLook = 'idle' | 'chosen' | 'faded' | 'dim' | 'correct' | 'correct-chosen' | 'wrong-chosen';

interface Props {
  state: PublicState;
  me: MeState;
  serverNow: () => number;
  connected: boolean;
}

/**
 * 문제 → 마감 → 정답 공개를 같은 뼈대 위에서 보여 준다.
 * 단계가 바뀌어도 문제 카드·버튼·안내 칸의 자리와 높이는 그대로고 색과 글만 바뀐다.
 */
export function QuizScreen({ state, me, serverNow, connected }: Props) {
  const q = state.question;
  const phase = state.phase as Phase;
  const [pending, setPending] = useState<Choice | null>(null);
  const [error, setError] = useState('');
  useTicker(phase === 'question', 100);

  if (!q) return null;
  const mine = me.answer ?? pending;
  const total = q.timeLimitSec * 1000;
  const remaining = phase === 'question' && state.deadline ? Math.max(0, state.deadline - serverNow()) : 0;
  const secondsLeft = Math.ceil(remaining / 1000);
  const urgent = phase === 'question' && secondsLeft <= 3;
  const canAnswer = phase === 'question' && !mine && connected && remaining > 0;

  const choose = async (choice: Choice) => {
    if (!canAnswer) return;
    setPending(choice);
    setError('');
    navigator.vibrate?.(20);
    let res: { ok: true } | { ok: false; error: string };
    try {
      res = await getSocket().timeout(5000).emitWithAck('player:answer', { index: q.index, choice });
    } catch {
      res = { ok: false, error: NETWORK_ERROR };
    }
    if (!res.ok) {
      setPending(null);
      setError(res.error);
    }
  };

  const look = (c: Choice): ButtonLook => {
    if (phase === 'reveal') {
      if (q.answer === c) return mine === c ? 'correct-chosen' : 'correct';
      return mine === c ? 'wrong-chosen' : 'dim';
    }
    if (mine) return mine === c ? 'chosen' : 'faded';
    if (phase === 'locked') return 'dim';
    return 'idle';
  };

  return (
    <div className="flex flex-1 flex-col pb-2 animate-rise">
      <div className="flex h-10 items-center justify-between">
        <span className="rounded-full bg-surface px-3 py-1 text-[13px] font-bold tabular-nums">
          Q{q.index + 1}
          <span className="font-semibold text-faint"> / {state.questionCount}</span>
        </span>
        <span className={`text-[14px] font-semibold tabular-nums ${urgent ? 'text-x' : 'text-sub'}`}>
          {phase === 'question' ? (
            <>
              남은 시간 <span className="text-[17px] font-extrabold">{secondsLeft}</span>초
            </>
          ) : phase === 'locked' ? (
            '마감'
          ) : (
            '정답 공개'
          )}
        </span>
      </div>

      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
        <div
          className={`h-full w-full origin-left rounded-full transition-[transform,background-color] duration-100 ease-linear ${urgent ? 'bg-x' : 'bg-brand'}`}
          style={{ transform: `scaleX(${phase === 'question' && total ? remaining / total : 0})` }}
        />
      </div>

      <div className="mt-4 flex min-h-[9.5rem] items-center rounded-3xl bg-surface px-5 py-5">
        <p className="text-[21px] leading-[1.45] font-bold tracking-[-0.01em] text-balance break-keep">{q.text}</p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {(['O', 'X'] as const).map((c) => (
          <AnswerButton key={c} choice={c} look={look(c)} disabled={!canAnswer} onClick={() => void choose(c)} />
        ))}
      </div>

      <div className="mt-4 h-[8.75rem] overflow-hidden rounded-3xl bg-surface px-5 py-4" aria-live="polite">
        <Feedback state={state} me={me} phase={phase} mine={mine} error={error} connected={connected} />
      </div>
    </div>
  );
}

const LOOKS: Record<ButtonLook, string> = {
  idle: 'border-line bg-surface active:scale-[0.96] active:bg-raised',
  chosen: '',
  faded: 'border-line bg-surface opacity-35',
  dim: 'border-line bg-surface opacity-40',
  correct: 'border-ok bg-ok/10 ring-4 ring-ok/20',
  'correct-chosen': 'border-ok bg-ok/15 ring-4 ring-ok/30',
  'wrong-chosen': 'border-x/70 bg-x/10',
};

function AnswerButton({ choice, look, disabled, onClick }: { choice: Choice; look: ButtonLook; disabled: boolean; onClick: () => void }) {
  const tone = choice === 'O' ? 'text-o' : 'text-x';
  const chosen = choice === 'O' ? 'border-o bg-o/15 ring-4 ring-o/20' : 'border-x bg-x/15 ring-4 ring-x/20';
  const badge =
    look === 'correct' || look === 'correct-chosen' ? { text: '정답', cls: 'bg-ok text-bg' } : look === 'chosen' || look === 'wrong-chosen' ? { text: '내 선택', cls: 'bg-ink text-bg' } : null;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={`${choice} 고르기`}
      aria-pressed={look === 'chosen' || look === 'correct-chosen' || look === 'wrong-chosen'}
      className={`relative flex aspect-square items-center justify-center rounded-[28px] border-2 transition-[transform,opacity,background-color,border-color,box-shadow] duration-200 select-none ${
        look === 'chosen' ? chosen : LOOKS[look]
      }`}
    >
      <OxMark choice={choice} className={`h-[48%] w-[48%] ${tone}`} />
      <span
        className={`absolute top-3 right-3 h-6 rounded-full px-2.5 text-[12px] leading-6 font-bold transition-opacity duration-200 ${badge ? `opacity-100 ${badge.cls}` : 'opacity-0'}`}
      >
        {badge?.text ?? ''}
      </span>
    </button>
  );
}

function Feedback({
  state,
  me,
  phase,
  mine,
  error,
  connected,
}: {
  state: PublicState;
  me: MeState;
  phase: Phase;
  mine: Choice | null;
  error: string;
  connected: boolean;
}) {
  const title = 'text-[19px] font-bold leading-snug';
  const sub = 'mt-1.5 text-[15px] leading-relaxed text-sub';

  if (phase === 'question') {
    if (!mine) {
      return (
        <>
          <p className={title}>{connected ? 'O 또는 X를 눌러 주세요' : '연결을 기다리는 중이에요'}</p>
          <p className={error ? 'mt-1.5 text-[15px] text-x' : sub}>{error || '빨리 맞힐수록 순위가 올라가요'}</p>
        </>
      );
    }
    return (
      <>
        <p className={title}>골랐어요</p>
        <p className={sub}>
          <span className="tabular-nums">{state.answered}</span>명이 답했어요. 마감을 기다려 주세요
        </p>
      </>
    );
  }

  if (phase === 'locked') {
    return (
      <>
        <p className={title}>{mine ? '마감됐어요' : '이번 문제는 놓쳤어요'}</p>
        <p className={sub}>곧 정답을 공개해요</p>
      </>
    );
  }

  const tone = me.result === 'correct' ? 'text-ok' : me.result === 'wrong' ? 'text-x' : 'text-sub';
  const headline = me.result === 'correct' ? '정답이에요' : me.result === 'wrong' ? '아쉬워요' : '시간 안에 고르지 못했어요';
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <p className={`${title} ${tone}`}>{headline}</p>
        <p className="shrink-0 text-[13px] font-semibold text-sub tabular-nums">
          {me.correct}/{me.scored} 정답{me.alive ? ' · 전부 맞히는 중' : ''}
        </p>
      </div>
      {state.question?.explanation && <p className="mt-1.5 line-clamp-3 text-[15px] leading-relaxed text-sub">{state.question.explanation}</p>}
    </>
  );
}
