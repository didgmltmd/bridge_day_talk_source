import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { nextActionLabel, type Ack, type HostCommand, type HostPlayer, type HostState, type PublicState } from '../../shared/protocol';
import { displayUrl, pageUrl } from '../lib/base';
import { percent, seconds } from '../lib/format';
import { useNextKey, useTicker } from '../lib/hooks';
import { getSocket, NETWORK_ERROR } from '../lib/socket';
import { Badge, ConnectionDot } from '../ui/bits';
import { ArrowOutIcon, OxMark } from '../ui/icons';
import { QaModeration } from './QaModeration';

interface Props {
  state: PublicState;
  host: HostState;
  connected: boolean;
  /** 지금 연결에서 진행 권한이 확인됐는가 */
  live: boolean;
  authError: string;
  onRetry: () => void;
  serverNow: () => number;
}

type Dialog = { kind: 'reset' } | { kind: 'kick'; player: HostPlayer } | null;

export type Send = (cmd: HostCommand) => Promise<Ack>;

const PHASE_TEXT: Record<PublicState['phase'], string> = {
  lobby: '참가자가 들어오고 있어요',
  question: '문제를 푸는 중 · 모두 답하면 저절로 마감돼요',
  locked: '마감 · 무대에 O/X 분포가 보여요',
  reveal: '정답과 해설을 보여 주는 중',
  final: '최종 순위를 보여 주는 중',
  qa: '질문을 받는 중 · 오른쪽에서 질문을 골라 무대에 띄워요',
};

export function Console({ state, host, connected, live, authError, onRetry, serverNow }: Props) {
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string; id: number } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const latest = useRef(state);
  latest.current = state;

  const notify = useCallback((tone: 'ok' | 'error', text: string) => setToast({ tone, text, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  const send: Send = useCallback(
    async (cmd) => {
      let res: Ack;
      try {
        res = await getSocket().timeout(6000).emitWithAck('host:command', cmd);
      } catch {
        res = { ok: false, error: NETWORK_ERROR };
      }
      if (!res.ok) notify('error', res.error);
      return res;
    },
    [notify],
  );

  const qIndex = state.question?.index ?? -1;
  const label = nextActionLabel(state.phase, qIndex, state.questionCount);
  const next = useCallback(async () => {
    const now = latest.current;
    if (busyRef.current || !nextActionLabel(now.phase, now.question?.index ?? -1, now.questionCount)) return;
    busyRef.current = true;
    setBusy(true);
    // 누른 순간 보던 단계를 같이 보낸다. 그사이 자동 마감 등으로 바뀌었으면 서버가 넘기지 않는다
    await send({ type: 'next', expect: { phase: now.phase, index: now.question?.index ?? -1 } });
    window.setTimeout(() => {
      busyRef.current = false;
      setBusy(false);
    }, 300);
  }, [send]);
  useNextKey(() => void next(), Boolean(label) && live && dialog === null);

  const stageUrl = pageUrl('stage');
  const joinUrl = state.publicUrl ?? pageUrl('');

  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-20 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="text-[16px] font-extrabold">진행 콘솔</span>
            <span className="hidden truncate text-[13px] text-sub sm:inline">{state.meta.title}</span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <a
              href={stageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-surface px-3 text-[13px] font-semibold text-ink hover:bg-raised"
            >
              무대 화면 열기
              <ArrowOutIcon className="h-4 w-4" />
            </a>
            <ConnectionDot connected={connected} />
          </div>
        </div>
      </header>

      {!live && (
        <div className="border-b border-warn/30 bg-[#2b2410]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-2.5 text-[14px] text-warn">
            <span>{connected ? authError || '진행 권한을 다시 확인하는 중이에요. 그동안 조작은 잠가 둬요' : '서버와 연결이 끊겼어요. 다시 연결하는 중이에요'}</span>
            {connected && (
              <button type="button" onClick={onRetry} className="h-8 shrink-0 rounded-lg bg-warn/15 px-3 font-semibold">
                다시 시도
              </button>
            )}
          </div>
        </div>
      )}

      <main
        className={`mx-auto grid max-w-6xl gap-4 px-5 py-5 transition-opacity lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] ${live ? '' : 'pointer-events-none opacity-60'}`}
        aria-disabled={!live}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <StepStrip state={state} />
          <section className="rounded-3xl bg-surface p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-[14px] text-sub">{PHASE_TEXT[state.phase]}</p>
              <kbd className="hidden shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[11px] text-faint sm:inline">Space / →</kbd>
            </div>
            <button
              type="button"
              onClick={() => void next()}
              disabled={!label || busy || !connected || !live}
              className="mt-3 h-16 w-full rounded-2xl bg-brand text-[19px] font-extrabold text-bg transition-[transform,opacity,background-color] active:scale-[0.99] disabled:bg-raised disabled:text-faint"
            >
              {label ?? '질문 받는 중'}
            </button>
            <Stats state={state} serverNow={serverNow} />
          </section>
          <CurrentPanel state={state} host={host} />
          <Tools state={state} host={host} send={send} notify={notify} joinUrl={joinUrl} onReset={() => setDialog({ kind: 'reset' })} />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <QaModeration state={state} host={host} send={send} />
          <Players host={host} state={state} onKick={(player) => setDialog({ kind: 'kick', player })} />
        </div>
      </main>

      {dialog?.kind === 'reset' && (
        <ConfirmDialog
          title="처음부터 다시 할까요?"
          body="참가자, 답, 질문이 모두 지워지고 모든 폰이 입장 화면으로 돌아가요. 리허설을 마치고 실제 발표 전에 쓰면 돼요."
          confirmLabel="처음부터 다시"
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            const res = await send({ type: 'reset' });
            setDialog(null);
            if (res.ok) notify('ok', '처음부터 다시 시작했어요');
          }}
        />
      )}
      {dialog?.kind === 'kick' && (
        <ConfirmDialog
          title={`${dialog.player.name}님을 내보낼까요?`}
          body="이 사람의 질문은 숨겨지고 폰은 입장 화면으로 돌아가요. 이상한 닉네임이나 도배 입장을 정리할 때 써요."
          confirmLabel="내보내기"
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            const res = await send({ type: 'kick', playerId: dialog.player.id });
            setDialog(null);
            if (res.ok) notify('ok', `${dialog.player.name}님을 내보냈어요`);
          }}
        />
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-5" aria-live="polite">
        {toast && (
          <p
            key={toast.id}
            className={`max-w-md rounded-2xl px-4 py-3 text-[14px] font-semibold shadow-[0_8px_30px_rgb(0_0_0/0.45)] animate-rise ${
              toast.tone === 'error' ? 'bg-[#3a1d27] text-[#ffd2da]' : 'bg-[#123a35] text-[#c8fbf1]'
            }`}
          >
            {toast.text}
          </p>
        )}
      </div>
    </div>
  );
}

function StepStrip({ state }: { state: PublicState }) {
  const steps = ['대기', ...Array.from({ length: state.questionCount }, (_, i) => `Q${i + 1}`), '결과', '질문'];
  const qIndex = state.question?.index ?? -1;
  const current =
    state.phase === 'lobby' ? 0 : state.phase === 'final' ? state.questionCount + 1 : state.phase === 'qa' ? state.questionCount + 2 : 1 + Math.max(0, qIndex);
  return (
    <ol className="flex gap-1.5 overflow-x-auto pb-1" aria-label="진행 단계">
      {steps.map((step, i) => (
        <li
          key={step}
          aria-current={i === current ? 'step' : undefined}
          className={`flex h-8 shrink-0 items-center rounded-full px-3 text-[13px] font-bold tabular-nums transition-colors ${
            i === current ? 'bg-brand text-bg' : i < current ? 'bg-surface text-sub' : 'border border-line text-faint'
          }`}
        >
          {step}
        </li>
      ))}
    </ol>
  );
}

function Stats({ state, serverNow }: { state: PublicState; serverNow: () => number }) {
  const inQuestion = state.phase === 'question';
  useTicker(inQuestion, 200);
  const remaining = inQuestion && state.deadline ? Math.max(0, Math.ceil((state.deadline - serverNow()) / 1000)) : null;
  const showAnswered = state.phase === 'question' || state.phase === 'locked' || state.phase === 'reveal';
  return (
    <dl className="mt-3 grid grid-cols-3 gap-2">
      <Stat label="접속 중" value={`${state.players.online}`} sub={`/ ${state.players.total}명`} />
      <Stat label="응답" value={showAnswered ? `${state.answered}` : '—'} sub={showAnswered ? `/ ${state.players.online}명` : ''} />
      <Stat label="남은 시간" value={remaining === null ? '—' : `${remaining}`} sub={remaining === null ? '' : '초'} urgent={remaining !== null && remaining <= 3} />
    </dl>
  );
}

function Stat({ label, value, sub, urgent = false }: { label: string; value: string; sub: string; urgent?: boolean }) {
  return (
    <div className="rounded-2xl bg-raised px-3.5 py-3">
      <dt className="text-[12px] font-semibold text-faint">{label}</dt>
      <dd className="mt-1 flex items-baseline gap-1">
        <span className={`text-[22px] leading-none font-extrabold tabular-nums ${urgent ? 'text-x' : ''}`}>{value}</span>
        <span className="text-[12px] text-sub tabular-nums">{sub}</span>
      </dd>
    </div>
  );
}

function CurrentPanel({ state, host }: { state: PublicState; host: HostState }) {
  const qIndex = state.question?.index ?? -1;
  const inQuestion = qIndex >= 0 && (state.phase === 'question' || state.phase === 'locked' || state.phase === 'reveal');

  if (inQuestion) {
    const q = host.questions[qIndex];
    const d = host.liveDistribution;
    const total = d.O + d.X;
    return (
      <Card title={`Q${qIndex + 1} · 진행자만 보는 정답`}>
        <p className="text-[17px] leading-relaxed font-semibold break-keep">{q.text}</p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[13px] text-sub">정답</span>
          <OxMark choice={q.answer} className={`h-6 w-6 ${q.answer === 'O' ? 'text-o' : 'text-x'}`} />
        </div>
        {q.explanation && <p className="mt-2 text-[14px] leading-relaxed text-sub">{q.explanation}</p>}
        <div className="mt-4 flex flex-col gap-2">
          {(['O', 'X'] as const).map((c) => (
            <div key={c} className="flex items-center gap-3">
              <OxMark choice={c} className={`h-5 w-5 shrink-0 ${c === 'O' ? 'text-o' : 'text-x'}`} />
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-raised">
                <div
                  className={`h-full rounded-full transition-[width] duration-300 ${c === 'O' ? 'bg-o' : 'bg-x'}`}
                  style={{ width: `${percent(d[c], total)}%` }}
                />
              </div>
              <span className="w-16 text-right text-[13px] text-sub tabular-nums">
                {d[c]}명 {percent(d[c], total)}%
              </span>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (state.phase === 'final' || state.phase === 'qa') {
    const rows = state.leaderboard ?? [];
    return (
      <Card title="순위 (상위 10명)">
        {rows.length ? (
          <ol className="flex flex-col">
            {rows.map((r) => (
              <li key={r.name} className="flex h-10 items-center gap-3 border-b border-line/60 text-[14px] last:border-0">
                <span className="w-6 text-right font-bold text-sub tabular-nums">{r.rank}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                {r.alive && <Badge tone="ok">전부 정답</Badge>}
                <span className="w-10 text-right tabular-nums">
                  {r.correct}/{state.questionCount}
                </span>
                <span className="w-14 text-right text-sub tabular-nums">{seconds(r.timeMs)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[14px] text-sub">아직 공개한 문제가 없어요</p>
        )}
      </Card>
    );
  }

  return (
    <Card title={`문제 ${host.questions.length}개 (quiz.json)`}>
      <ol className="flex flex-col gap-2.5">
        {host.questions.map((q, i) => (
          <li key={i} className="flex gap-3 text-[14px] leading-relaxed">
            <span className="w-7 shrink-0 font-bold text-faint tabular-nums">Q{i + 1}</span>
            <span className="min-w-0 flex-1 break-keep">{q.text}</span>
            <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-faint">
              <OxMark choice={q.answer} className={`h-4 w-4 ${q.answer === 'O' ? 'text-o' : 'text-x'}`} />
              {q.timeLimitSec}초
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Tools({
  state,
  host,
  send,
  notify,
  joinUrl,
  onReset,
}: {
  state: PublicState;
  host: HostState;
  send: Send;
  notify: (tone: 'ok' | 'error', text: string) => void;
  joinUrl: string;
  onReset: () => void;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      notify('ok', '참가 주소를 복사했어요');
    } catch {
      notify('error', '복사하지 못했어요. 주소를 길게 눌러 복사해 주세요');
    }
  };
  return (
    <Card title="진행 도구">
      <div className="flex flex-wrap gap-2">
        {state.phase === 'question' && <ToolButton onClick={() => void send({ type: 'add-time', seconds: 5 })}>+5초</ToolButton>}
        {state.phase !== 'qa' ? (
          <ToolButton onClick={() => void send({ type: 'goto-qa' })}>질문 받기로 바로 가기</ToolButton>
        ) : (
          <ToolButton onClick={() => void send({ type: 'leave-qa' })}>퀴즈 화면으로 돌아가기</ToolButton>
        )}
        <ToolButton onClick={() => void send({ type: 'qa-open', open: !state.qa.open })}>{state.qa.open ? '질문 그만 받기' : '질문 다시 받기'}</ToolButton>
        {state.phase === 'lobby' && (
          <ToolButton
            onClick={async () => {
              const res = await send({ type: 'reload-quiz' });
              if (res.ok) notify('ok', '문제 파일을 다시 불러왔어요');
            }}
          >
            문제 다시 불러오기
          </ToolButton>
        )}
        <ToolButton danger onClick={onReset}>
          처음부터 다시
        </ToolButton>
      </div>
      <div className="mt-4 rounded-2xl bg-raised p-4">
        <p className="text-[12px] font-semibold text-faint">참가 주소 (무대 화면 QR과 같아요)</p>
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <p className="min-w-0 truncate text-[15px] font-semibold">{displayUrl(joinUrl)}</p>
          <button type="button" onClick={() => void copy()} className="h-9 shrink-0 rounded-xl bg-surface px-3 text-[13px] font-semibold hover:bg-line">
            복사
          </button>
        </div>
        {!host.publicUrlConfigured && (
          <p className="mt-2 text-[13px] leading-relaxed text-warn">외부 주소(PUBLIC_URL)가 설정되지 않아 지금 연 주소를 QR에 써요. 바깥 폰에서 들어오려면 .env 에 넣어 주세요.</p>
        )}
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-faint">
        무대 화면은 이 브라우저에서 열면 발표용 클리커(→, PageDown, Space)로도 넘어가요. 무대 화면에서 F 키를 누르면 전체 화면이에요.
      </p>
    </Card>
  );
}

function Players({ host, state, onKick }: { host: HostState; state: PublicState; onKick: (player: HostPlayer) => void }) {
  const showAnswer = state.phase === 'question' || state.phase === 'locked' || state.phase === 'reveal';
  return (
    <details className="group rounded-3xl bg-surface p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between">
        <span className="text-[16px] font-bold">
          참가자 <span className="tabular-nums">{host.players.length}</span>명
        </span>
        <span className="text-[13px] text-sub group-open:hidden">펼치기</span>
        <span className="hidden text-[13px] text-sub group-open:inline">접기</span>
      </summary>
      <ul className="mt-3 flex max-h-[22rem] flex-col overflow-y-auto">
        {host.players.map((p) => (
          <li key={p.id} className="flex h-10 items-center gap-3 border-b border-line/60 text-[14px] last:border-0">
            <span className={`h-2 w-2 shrink-0 rounded-full ${p.online ? 'bg-ok' : 'bg-line'}`} aria-label={p.online ? '접속 중' : '나감'} />
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            {showAnswer && (
              <span className="w-6 text-center">
                {p.answer ? <OxMark choice={p.answer} className={`inline h-4 w-4 ${p.answer === 'O' ? 'text-o' : 'text-x'}`} /> : <span className="text-faint">·</span>}
              </span>
            )}
            <span className="w-10 text-right text-sub tabular-nums">{p.correct}점</span>
            <button
              type="button"
              onClick={() => onKick(p)}
              aria-label={`${p.name}님 내보내기`}
              className="h-7 shrink-0 rounded-lg px-2 text-[12px] font-semibold text-faint hover:bg-x/10 hover:text-x"
            >
              내보내기
            </button>
          </li>
        ))}
        {host.players.length === 0 && <li className="py-3 text-[14px] text-sub">아직 아무도 들어오지 않았어요</li>}
      </ul>
    </details>
  );
}

export function Card({ title, children, action }: { title: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-[16px] font-bold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function ToolButton({ children, onClick, danger = false }: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-10 rounded-xl px-3.5 text-[14px] font-semibold transition-[transform,background-color] active:scale-[0.97] ${
        danger ? 'bg-x/10 text-x hover:bg-x/20' : 'bg-raised text-ink hover:bg-line'
      }`}
    >
      {children}
    </button>
  );
}

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  // 브라우저 기본 모달(dialog.showModal)을 쓴다: 초점이 창 밖으로 나가지 않고 뒤 화면은 눌리지 않는다
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = ref.current;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      className="m-auto w-[min(24rem,calc(100%-2rem))] rounded-3xl border-0 bg-surface p-0 text-ink backdrop:bg-[rgb(3_7_18/0.72)]"
    >
      <div className="p-6 animate-rise">
        <h2 id="confirm-title" className="text-[19px] font-bold">
          {title}
        </h2>
        <p id="confirm-body" className="mt-2 text-[15px] leading-relaxed text-sub">
          {body}
        </p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" autoFocus onClick={onCancel} className="h-12 rounded-2xl bg-raised text-[15px] font-semibold">
            취소
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              setBusy(false);
            }}
            className="h-12 rounded-2xl bg-x text-[15px] font-bold text-bg disabled:opacity-60"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
