import { useEffect, useState } from 'react';
import { LIMITS, type MyQa } from '../../shared/protocol';
import { ago } from '../lib/format';
import { getSocket, NETWORK_ERROR } from '../lib/socket';
import { Badge, Switch } from '../ui/bits';

/** 질문 보내기. 높이가 출렁이지 않게 알림 줄은 늘 자리를 차지한다 */
export function AskBox({ className = '' }: { className?: string }) {
  const [text, setText] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const length = Array.from(text.trim()).length;

  useEffect(() => {
    if (notice?.tone !== 'ok') return;
    const id = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(id);
  }, [notice]);

  const send = async () => {
    if (busy) return;
    if (length < LIMITS.qaMin) {
      setNotice({ tone: 'error', text: '질문을 조금 더 적어 주세요' });
      return;
    }
    setBusy(true);
    let res: { ok: true } | { ok: false; error: string };
    try {
      res = await getSocket().timeout(6000).emitWithAck('qa:ask', { text, anonymous });
    } catch {
      res = { ok: false, error: NETWORK_ERROR };
    }
    setBusy(false);
    if (res.ok) {
      setText('');
      setNotice({ tone: 'ok', text: '질문을 보냈어요' });
    } else setNotice({ tone: 'error', text: res.error });
  };

  return (
    <div className={className}>
      <div className="rounded-2xl border border-line bg-raised transition-colors focus-within:border-brand">
        <label htmlFor="ask" className="sr-only">
          질문
        </label>
        <textarea
          id="ask"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={LIMITS.qaMax}
          placeholder="궁금한 점을 적어 주세요"
          className="block w-full resize-none bg-transparent px-4 pt-3.5 text-[16px] leading-relaxed placeholder:text-faint focus:outline-none"
        />
        <div className="flex items-center justify-between px-4 pt-1 pb-3">
          <Switch checked={anonymous} onChange={setAnonymous} label="익명으로 보내기" />
          <span className="text-[13px] text-faint tabular-nums">
            {length}/{LIMITS.qaMax}
          </span>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3">
        <p className={`h-5 min-w-0 truncate text-[14px] ${notice?.tone === 'error' ? 'text-x' : 'text-ok'}`} role="status">
          {notice?.text}
        </p>
        <button
          type="button"
          onClick={send}
          disabled={busy}
          className="h-11 shrink-0 rounded-xl bg-brand px-5 text-[15px] font-bold text-bg transition-[transform,opacity] active:scale-[0.97] disabled:opacity-50"
        >
          {busy ? '보내는 중…' : '보내기'}
        </button>
      </div>
    </div>
  );
}

const STATUS_LABEL: Record<MyQa['status'], { text: string; tone: 'neutral' | 'warn' | 'x' }> = {
  visible: { text: '모두에게 보여요', tone: 'neutral' },
  held: { text: '발표자가 확인 중', tone: 'warn' },
  hidden: { text: '가려졌어요', tone: 'x' },
};

export function MyQuestions({ items }: { items: MyQa[] }) {
  if (items.length === 0) return null;
  const now = Date.now();
  return (
    <div className="mt-5">
      <h4 className="text-[14px] font-semibold text-sub">내가 보낸 질문 {items.length}</h4>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((q) => (
          <li key={q.id} className="rounded-2xl bg-raised px-4 py-3 animate-fade">
            <p className="text-[15px] leading-relaxed break-words">{q.text}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-faint">
              {q.answered ? <Badge tone="ok">답변 완료</Badge> : <Badge tone={STATUS_LABEL[q.status].tone}>{STATUS_LABEL[q.status].text}</Badge>}
              <span>
                {q.anonymous ? '익명' : '이름 공개'} · {ago(q.createdAt, now)}
                {q.status === 'visible' ? ` · 공감 ${q.likes}` : ''}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
