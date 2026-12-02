import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Choice, PublicState } from '../../shared/protocol';
import { displayUrl, pageUrl } from '../lib/base';
import { percent, seconds } from '../lib/format';
import { useGrow, useNextKey, useServerState, useTicker } from '../lib/hooks';
import type { GameSocket } from '../lib/socket';
import { readText } from '../lib/storage';
import { ConnectionDot } from '../ui/bits';
import { HeartIcon, OxMark } from '../ui/icons';
import { Qr } from '../ui/Qr';
import { HOST_KEY } from '../host/keys';

/**
 * 무대(프로젝터) 화면. 누구나 볼 수 있고, 같은 브라우저에서 진행 콘솔에 들어간 적이 있으면
 * 발표용 클리커(→, PageDown, Space)로 다음 단계로 넘길 수 있다. F 키는 전체 화면.
 */
export function StageApp() {
  const { socket, state, connected, serverNow } = useServerState();
  const canControl = useStageControl(socket);
  const latest = useRef(state);
  latest.current = state;

  // 누른 순간 보던 단계를 같이 보낸다(자동 마감과 겹쳐 두 단계가 넘어가지 않게)
  const next = useCallback(() => {
    const now = latest.current;
    if (!now || now.phase === 'qa') return;
    void socket
      .timeout(5000)
      .emitWithAck('host:command', { type: 'next', expect: { phase: now.phase, index: now.question?.index ?? -1 } })
      .catch(() => undefined);
  }, [socket]);
  useNextKey(next, canControl);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'f' && e.key !== 'F') return;
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => undefined);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const joinUrl = state?.publicUrl ?? pageUrl('');

  let body: ReactNode = <p className="m-auto text-[3vh] text-sub animate-fade">서버에 연결하는 중…</p>;
  if (state) {
    switch (state.phase) {
      case 'lobby':
        body = <Lobby state={state} joinUrl={joinUrl} />;
        break;
      case 'question':
      case 'locked':
      case 'reveal':
        body = <QuestionStage key={state.question?.index ?? -1} state={state} serverNow={serverNow} />;
        break;
      case 'final':
        body = <FinalStage state={state} />;
        break;
      case 'qa':
        body = <QaStage state={state} joinUrl={joinUrl} />;
        break;
    }
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden px-[4.5vw] pt-[4vh] pb-[5vh] select-none">
      <header className="flex h-[5vh] shrink-0 items-center justify-between text-[2.2vh] text-sub">
        <span className="truncate font-semibold">
          <span className="font-extrabold tracking-[0.04em] text-ink">{state?.meta.event ?? 'BRIDGE DAY'}</span>
          {state ? <span className="ml-[1vw]">{state.meta.title}</span> : null}
        </span>
        <span className="flex shrink-0 items-center gap-[1.2vw]">
          {state && state.phase !== 'lobby' && (
            <span>
              참여 <span className="font-bold text-ink tabular-nums">{state.players.online}</span>명
            </span>
          )}
          <ConnectionDot connected={connected} label={false} />
        </span>
      </header>
      <main className="flex min-h-0 flex-1 flex-col pt-[3vh]">{body}</main>
    </div>
  );
}

/** 저장된 진행 열쇠가 있으면 조용히 인증해서 키보드 진행을 켠다 */
function useStageControl(socket: GameSocket): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const auth = async () => {
      const key = readText(HOST_KEY);
      if (!key) return;
      try {
        const res = await socket.timeout(5000).emitWithAck('host:auth', { key });
        setOk(res.ok);
      } catch {
        setOk(false);
      }
    };
    if (socket.connected) void auth();
    socket.on('connect', auth);
    return () => {
      socket.off('connect', auth);
    };
  }, [socket]);
  return ok;
}

function Lobby({ state, joinUrl }: { state: PublicState; joinUrl: string }) {
  return (
    <div className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] items-center gap-[6vw] animate-rise">
      <div className="flex flex-col items-center">
        <div className="rounded-[3vh] bg-white p-[2.2vh] shadow-[0_2vh_6vh_rgb(0_0_0/0.35)]">
          <Qr value={joinUrl} className="h-[46vh] w-[46vh]" />
        </div>
        <p className="mt-[2.6vh] text-[3.2vh] font-bold tracking-[-0.01em]">{displayUrl(joinUrl)}</p>
      </div>
      <div className="min-w-0">
        <p className="text-[3.2vh] font-bold text-brand">OX 퀴즈</p>
        <h1 className="mt-[1.4vh] text-[7.4vh] leading-[1.16] font-extrabold tracking-[-0.025em]">
          폰으로 QR을 찍고
          <br />
          닉네임을 정해 주세요
        </h1>
        <div className="mt-[5vh] flex items-end gap-[1vw]">
          <span className="text-[15vh] leading-[0.85] font-extrabold tracking-[-0.04em] tabular-nums">{state.players.online}</span>
          <span className="pb-[0.6vh] text-[4.2vh] font-bold text-sub">명 참여 중</span>
        </div>
        <ul className="mt-[3.5vh] flex h-[12vh] flex-wrap content-start gap-[1vh] overflow-hidden">
          {[...state.players.recent].reverse().map((name) => (
            <li key={name} className="rounded-full bg-surface px-[1.4vw] py-[0.9vh] text-[2.5vh] font-semibold animate-pop">
              {name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function QuestionStage({ state, serverNow }: { state: PublicState; serverNow: () => number }) {
  const q = state.question;
  const phase = state.phase;
  useTicker(phase === 'question', 100);
  if (!q) return null;

  const total = q.timeLimitSec * 1000;
  const remaining = phase === 'question' && state.deadline ? Math.max(0, state.deadline - serverNow()) : 0;
  const secs = Math.ceil(remaining / 1000);
  const urgent = phase === 'question' && secs <= 3;
  const dist = state.distribution;
  const answeredTotal = dist ? dist.O + dist.X : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col animate-rise">
      <div className="flex h-[9vh] shrink-0 items-center justify-between">
        <div className="flex items-center gap-[1.6vw]">
          <span className="rounded-full bg-surface px-[1.6vw] py-[0.8vh] text-[3.2vh] font-extrabold tabular-nums">
            Q{q.index + 1}
            <span className="font-bold text-faint"> / {state.questionCount}</span>
          </span>
          <span className="flex gap-[0.6vw]" aria-hidden="true">
            {Array.from({ length: state.questionCount }, (_, i) => (
              <span key={i} className={`h-[1.2vh] w-[1.2vh] rounded-full ${i < q.index ? 'bg-sub' : i === q.index ? 'bg-brand' : 'bg-line'}`} />
            ))}
          </span>
        </div>
        <StageStatus phase={phase} secs={secs} ratio={total ? remaining / total : 0} urgent={urgent} survivors={state.survivors} />
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-[5vw]">
        <p className="text-center text-[6.2vh] leading-[1.36] font-bold tracking-[-0.015em] text-balance break-keep">{q.text}</p>
      </div>

      <div className="grid h-[33vh] shrink-0 grid-cols-2 gap-[3vw]">
        {(['O', 'X'] as const).map((c) => (
          <StagePanel key={c} choice={c} phase={phase} count={dist?.[c] ?? null} total={answeredTotal} answer={q.answer} />
        ))}
      </div>

      <div className="mt-[2.6vh] flex h-[9.5vh] shrink-0 items-center justify-center px-[4vw] text-center">
        {phase === 'reveal' && q.explanation ? (
          <p className="line-clamp-2 text-[3.1vh] leading-[1.45] font-medium text-ink animate-fade">{q.explanation}</p>
        ) : phase === 'question' ? (
          <p className="text-[3vh] text-sub">
            <span className="font-bold text-ink tabular-nums">{state.answered}</span>
            <span className="text-faint"> / {state.players.online}</span>명이 답했어요
          </p>
        ) : phase === 'locked' ? (
          <p className="text-[3.2vh] font-bold text-sub animate-fade">정답은…?</p>
        ) : null}
      </div>
    </div>
  );
}

function StageStatus({
  phase,
  secs,
  ratio,
  urgent,
  survivors,
}: {
  phase: PublicState['phase'];
  secs: number;
  ratio: number;
  urgent: boolean;
  survivors: number | null;
}) {
  if (phase === 'question') {
    const r = 42;
    const length = 2 * Math.PI * r;
    return (
      <div className="relative h-[9vh] w-[9vh]" role="timer" aria-label={`남은 시간 ${secs}초`}>
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-line)" strokeWidth="9" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={urgent ? 'var(--color-x)' : 'var(--color-brand)'}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={length}
            strokeDashoffset={length * (1 - ratio)}
            style={{ transition: 'stroke-dashoffset 100ms linear, stroke 200ms' }}
          />
        </svg>
        <span className={`absolute inset-0 flex items-center justify-center text-[4vh] font-extrabold tabular-nums ${urgent ? 'text-x' : ''}`}>{secs}</span>
      </div>
    );
  }
  if (phase === 'locked') {
    return <span className="rounded-full bg-surface px-[1.8vw] py-[1vh] text-[3vh] font-bold text-sub animate-fade">마감</span>;
  }
  return (
    <span className="rounded-full bg-ok/15 px-[1.8vw] py-[1vh] text-[3vh] font-bold text-ok animate-fade">
      전부 맞힌 사람 <span className="tabular-nums">{survivors ?? 0}</span>명
    </span>
  );
}

function StagePanel({
  choice,
  phase,
  count,
  total,
  answer,
}: {
  choice: Choice;
  phase: PublicState['phase'];
  count: number | null;
  total: number;
  answer: Choice | null;
}) {
  const showCount = count !== null;
  const pct = showCount ? percent(count, total) : 0;
  const fill = useGrow(pct);
  const isAnswer = phase === 'reveal' && answer === choice;
  const isWrong = phase === 'reveal' && answer !== null && answer !== choice;
  const tone = choice === 'O' ? 'text-o' : 'text-x';
  const fillTone = choice === 'O' ? 'bg-o/20' : 'bg-x/20';
  return (
    <div
      className={`relative flex items-center justify-center gap-[2.4vw] overflow-hidden rounded-[3.2vh] border-[0.45vh] bg-surface transition-[opacity,border-color,box-shadow] duration-500 ${
        isAnswer ? 'border-ok shadow-[0_0_0_1vh_rgb(45_212_191/0.18)]' : 'border-line'
      } ${isWrong ? 'opacity-35' : ''}`}
    >
      <div className={`absolute inset-x-0 bottom-0 ${fillTone} transition-[height] duration-700 ease-out`} style={{ height: `${fill}%` }} aria-hidden="true" />
      <OxMark choice={choice} className={`relative h-[17vh] w-[17vh] ${tone}`} />
      {showCount && (
        <div className="relative animate-fade">
          <p className="text-[7vh] leading-none font-extrabold tabular-nums">
            {count}
            <span className="ml-[0.4vw] text-[3.2vh] font-bold text-sub">명</span>
          </p>
          <p className="mt-[1vh] text-[3vh] font-bold text-sub tabular-nums">{pct}%</p>
        </div>
      )}
      {isAnswer && (
        <span className="absolute top-[2vh] left-[2vh] rounded-full bg-ok px-[1.2vw] py-[0.6vh] text-[2.4vh] font-extrabold text-bg animate-pop">정답</span>
      )}
    </div>
  );
}

const MEDAL = ['bg-[#fcd34d] text-bg', 'bg-[#cbd5e1] text-bg', 'bg-[#f0a875] text-bg'];

function FinalStage({ state }: { state: PublicState }) {
  const rows = state.leaderboard?.slice(0, 5) ?? [];
  return (
    <div className="flex min-h-0 flex-1 flex-col animate-rise">
      <div className="flex items-end justify-between">
        <h2 className="text-[6.5vh] leading-none font-extrabold tracking-[-0.025em]">최종 순위</h2>
        <p className="text-[2.8vh] text-sub">
          전부 맞힌 사람 <span className="font-bold text-ok tabular-nums">{state.survivors ?? 0}</span>명 · 참여{' '}
          <span className="font-bold text-ink tabular-nums">{state.players.total}</span>명
        </p>
      </div>
      <ol className="mt-[4.5vh] flex flex-col gap-[1.7vh]">
        {rows.map((row, i) => (
          <li
            key={row.name}
            className="flex h-[10.5vh] items-center gap-[2vw] rounded-[2.6vh] bg-surface px-[2.4vw] animate-rise"
            style={{ animationDelay: `${(rows.length - 1 - i) * 140}ms` }}
          >
            <span className={`flex h-[6.4vh] w-[6.4vh] shrink-0 items-center justify-center rounded-full text-[3.2vh] font-extrabold ${MEDAL[i] ?? 'bg-raised text-sub'}`}>
              {row.rank}
            </span>
            <span className="min-w-0 flex-1 truncate text-[4.4vh] font-bold">{row.name}</span>
            {row.alive && <span className="rounded-full bg-ok/15 px-[1.2vw] py-[0.6vh] text-[2.3vh] font-bold text-ok">전부 정답</span>}
            <span className="w-[10vw] text-right text-[3.4vh] font-extrabold tabular-nums">
              {row.correct}
              <span className="text-[2.6vh] font-bold text-faint">/{state.questionCount}</span>
            </span>
            <span className="w-[9vw] text-right text-[2.6vh] text-sub tabular-nums">{seconds(row.timeMs)}</span>
          </li>
        ))}
      </ol>
      {rows.length === 0 && <p className="m-auto text-[3vh] text-sub">순위를 모으는 중이에요</p>}
    </div>
  );
}

function QaStage({ state, joinUrl }: { state: PublicState; joinUrl: string }) {
  const selected = state.qa.items.find((i) => i.id === state.qa.selectedId) ?? null;
  const list = state.qa.items.filter((i) => i.id !== state.qa.selectedId && !i.answered).slice(0, 6);
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-[2.6vw] animate-rise">
      <section className="flex min-h-0 flex-col rounded-[3.2vh] bg-surface p-[4.5vh]">
        {selected ? (
          <div key={selected.id} className="flex min-h-0 flex-1 flex-col animate-rise">
            <p className="text-[2.8vh] font-bold text-brand">지금 답하는 질문</p>
            <p className="mt-[3vh] min-h-0 flex-1 overflow-hidden text-[5.4vh] leading-[1.4] font-bold tracking-[-0.015em] text-balance break-keep">
              {selected.text}
            </p>
            <p className="mt-[2vh] flex items-center gap-[1vw] text-[2.8vh] text-sub">
              {selected.author ?? '익명'}
              <span className="inline-flex items-center gap-[0.4vw] text-x">
                <HeartIcon filled className="h-[2.6vh] w-[2.6vh]" />
                <span className="font-bold tabular-nums">{selected.likes}</span>
              </span>
            </p>
          </div>
        ) : (
          <div className="flex flex-1 items-center gap-[3vw]">
            <div className="shrink-0 rounded-[2.4vh] bg-white p-[1.6vh]">
              <Qr value={joinUrl} className="h-[30vh] w-[30vh]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[6vh] leading-[1.2] font-extrabold tracking-[-0.02em]">
                궁금한 점을
                <br />
                폰으로 보내 주세요
              </h2>
              <p className="mt-[2.4vh] text-[2.8vh] font-semibold text-sub">{displayUrl(joinUrl)}</p>
            </div>
          </div>
        )}
      </section>

      <section className="flex min-h-0 flex-col">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[3.4vh] font-extrabold">
            질문 <span className="tabular-nums">{state.qa.total}</span>개
          </h3>
          <span className="text-[2.3vh] text-faint">공감 많은 순</span>
        </div>
        <ul className="mt-[2.2vh] flex min-h-0 flex-1 flex-col gap-[1.5vh] overflow-hidden">
          {list.map((item) => (
            <li key={item.id} className="flex items-start gap-[1.2vw] rounded-[2.2vh] bg-surface px-[1.6vw] py-[1.8vh] animate-fade">
              <span className="flex shrink-0 items-center gap-[0.4vw] pt-[0.3vh] text-[2.5vh] font-bold text-x tabular-nums">
                <HeartIcon filled className="h-[2.4vh] w-[2.4vh]" />
                {item.likes}
              </span>
              <p className="line-clamp-2 min-w-0 text-[2.7vh] leading-[1.45] font-medium break-keep">{item.text}</p>
            </li>
          ))}
          {list.length === 0 && <li className="py-[4vh] text-center text-[2.8vh] text-sub">아직 질문이 없어요</li>}
        </ul>
      </section>
    </div>
  );
}
