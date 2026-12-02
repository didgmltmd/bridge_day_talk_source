import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CONFIG } from '../config';
import type { SlideDef } from './types';

export interface Position {
  index: number;
  step: number;
}

/** 두 창(청중·발표자)이 함께 들고 있는 상태 */
interface Shared extends Position {
  /** 화면 가리기(B) */
  black: boolean;
  /** 마지막 장 다음: 청중 화면에 OX 퀴즈 무대를 띄운 상태 */
  stage: boolean;
}

interface DeckApi extends Shared {
  slides: SlideDef[];
  /** 1 = 앞으로, -1 = 뒤로 (전환 방향) */
  dir: 1 | -1;
  next: () => void;
  prev: () => void;
  goto: (index: number, step?: number) => void;
  toggleBlack: () => void;
  /** 무대를 닫는다(뒤로 가기 캐시에서 되살아났을 때 등) */
  closeStage: () => void;
  /** 무대가 떠 있을 때 '다음'을 누른 횟수. 청중 화면이 이 값이 늘 때마다 퀴즈 무대에 '다음'을 건넨다 */
  stageNext: number;
  /** 덱 전체에서 몇 번째 동작인가(진행 막대용) */
  globalStep: number;
  totalSteps: number;
}

type Message =
  | { type: 'pos'; index: number; step: number }
  | { type: 'black'; on: boolean }
  | { type: 'stage'; on: boolean }
  | { type: 'stage-next' }
  /** 새로 열린 창이 지금 상태를 묻는다 */
  | { type: 'hello' }
  | ({ type: 'state' } & Shared);

const DeckCtx = createContext<DeckApi | null>(null);
const CHANNEL = 'bridge-day-deck';

function parseHash(slides: SlideDef[]): Position | null {
  const m = window.location.hash.match(/^#\/(\d+)(?:\/(\d+))?/);
  if (!m) return null;
  const index = Math.min(Math.max(Number(m[1]) - 1, 0), slides.length - 1);
  const step = Math.min(Math.max(Number(m[2] ?? 1) - 1, 0), slides[index].steps - 1);
  return { index, step };
}

function writeHash(pos: Position): void {
  const hash = `#/${pos.index + 1}/${pos.step + 1}`;
  if (window.location.hash !== hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`);
}

/**
 * 장·동작 위치와 화면 가림·퀴즈 무대 상태를 들고, 발표자 창과 청중 화면을 BroadcastChannel로 맞춘다.
 * - 어느 창에서 넘겨도 같이 넘어간다. 받은 변경은 다시 보내지 않아 메시지가 돌지 않는다.
 * - 새로 열린 창은 'hello'를 보내고, 먼저 열린 창이 지금 상태로 답한다. 새 창이 먼저 뭔가 누르기 전이면 그 상태를 따른다.
 */
export function DeckProvider({ slides, children }: { slides: SlideDef[]; children: ReactNode }) {
  const [pos, setPos] = useState<Position>(() => parseHash(slides) ?? { index: 0, step: 0 });
  const [dir, setDir] = useState<1 | -1>(1);
  const [black, setBlackState] = useState(false);
  const [stage, setStageState] = useState(false);
  const [stageNext, setStageNext] = useState(0);
  const posRef = useRef(pos);
  posRef.current = pos;
  const sharedRef = useRef({ black, stage });
  sharedRef.current = { black, stage };
  const channel = useRef<BroadcastChannel | null>(null);
  /** 이 창이 이미 다른 창과 맞춰졌거나 스스로 움직였는가(늦게 온 'state'로 되돌아가지 않게) */
  const synced = useRef(false);

  const post = (m: Message) => channel.current?.postMessage(m);

  const apply = useCallback(
    (next: Position, broadcast: boolean) => {
      const index = Math.min(Math.max(next.index, 0), slides.length - 1);
      const step = Math.min(Math.max(next.step, 0), slides[index].steps - 1);
      const cur = posRef.current;
      if (cur.index === index && cur.step === step) return;
      setDir(index > cur.index || (index === cur.index && step > cur.step) ? 1 : -1);
      const target = { index, step };
      posRef.current = target;
      setPos(target);
      writeHash(target);
      if (broadcast) post({ type: 'pos', index, step });
    },
    [slides],
  );

  const setStage = useCallback((on: boolean, broadcast: boolean) => {
    if (sharedRef.current.stage === on) return;
    sharedRef.current = { ...sharedRef.current, stage: on };
    setStageState(on);
    if (broadcast) post({ type: 'stage', on });
  }, []);

  const setBlack = useCallback((on: boolean, broadcast: boolean) => {
    if (sharedRef.current.black === on) return;
    sharedRef.current = { ...sharedRef.current, black: on };
    setBlackState(on);
    if (broadcast) post({ type: 'black', on });
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL);
    channel.current = ch;
    ch.onmessage = (e: MessageEvent<Message>) => {
      const m = e.data;
      if (!m || typeof m !== 'object') return;
      switch (m.type) {
        case 'pos':
          synced.current = true;
          apply({ index: m.index, step: m.step }, false);
          break;
        case 'black':
          synced.current = true;
          setBlack(m.on, false);
          break;
        case 'stage':
          synced.current = true;
          setStage(m.on, false);
          break;
        case 'stage-next':
          setStageNext((n) => n + 1);
          break;
        case 'hello':
          ch.postMessage({ type: 'state', ...posRef.current, ...sharedRef.current } satisfies Message);
          break;
        case 'state':
          if (synced.current) break;
          synced.current = true;
          apply({ index: m.index, step: m.step }, false);
          setBlack(m.black, false);
          setStage(m.stage, false);
          break;
      }
    };
    ch.postMessage({ type: 'hello' } satisfies Message);
    return () => {
      ch.close();
      channel.current = null;
    };
  }, [apply, setBlack, setStage]);

  const next = useCallback(() => {
    synced.current = true;
    if (sharedRef.current.stage) {
      // 무대가 떠 있으면 '다음'은 퀴즈를 넘긴다
      setStageNext((n) => n + 1);
      post({ type: 'stage-next' });
      return;
    }
    const { index, step } = posRef.current;
    if (step < slides[index].steps - 1) apply({ index, step: step + 1 }, true);
    else if (index < slides.length - 1) apply({ index: index + 1, step: 0 }, true);
    else if (CONFIG.quiz.enabled) setStage(true, true); // 공개본처럼 퀴즈가 없으면 마지막 장에서 멈춘다
  }, [apply, setStage, slides]);

  const prev = useCallback(() => {
    synced.current = true;
    // 무대가 떠 있으면 '이전'은 마지막 장으로 돌아온다(다시 '다음'을 누르면 무대로)
    if (sharedRef.current.stage) {
      setStage(false, true);
      return;
    }
    const { index, step } = posRef.current;
    if (step > 0) apply({ index, step: step - 1 }, true);
    else if (index > 0) apply({ index: index - 1, step: slides[index - 1].steps - 1 }, true);
  }, [apply, setStage, slides]);

  const goto = useCallback(
    (index: number, step = 0) => {
      synced.current = true;
      setStage(false, true);
      apply({ index, step }, true);
    },
    [apply, setStage],
  );

  const toggleBlack = useCallback(() => {
    synced.current = true;
    setBlack(!sharedRef.current.black, true);
  }, [setBlack]);

  const closeStage = useCallback(() => setStage(false, true), [setStage]);

  const { globalStep, totalSteps } = useMemo(() => {
    let before = 0;
    let total = 0;
    slides.forEach((s, i) => {
      if (i < pos.index) before += s.steps;
      total += s.steps;
    });
    return { globalStep: before + pos.step + 1, totalSteps: total };
  }, [slides, pos]);

  const api = useMemo<DeckApi>(
    () => ({ slides, ...pos, black, stage, dir, next, prev, goto, toggleBlack, closeStage, stageNext, globalStep, totalSteps }),
    [slides, pos, black, stage, dir, next, prev, goto, toggleBlack, closeStage, stageNext, globalStep, totalSteps],
  );
  return <DeckCtx.Provider value={api}>{children}</DeckCtx.Provider>;
}

export function useDeck(): DeckApi {
  const ctx = useContext(DeckCtx);
  if (!ctx) throw new Error('DeckProvider 안에서만 쓸 수 있어요');
  return ctx;
}

export const NEXT_KEYS = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'];
export const PREV_KEYS = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'];

/**
 * 발표용 클리커·키보드. 다음: → ↓ PageDown Space Enter / 이전: ← ↑ PageUp Backspace / B·. 화면 가리기.
 * 클리커가 같은 키를 두 번 보내도 한 번만 넘어가게 짧게 막는다.
 */
export function useDeckKeys(extra?: (e: KeyboardEvent) => boolean) {
  const { next, prev, goto, toggleBlack, slides } = useDeck();
  const extraRef = useRef(extra);
  extraRef.current = extra;
  useEffect(() => {
    // performance.now()는 페이지를 연 때부터 세므로 0으로 시작하면 열린 지 0.18초 안의 첫 키가 버려진다
    let last = Number.NEGATIVE_INFINITY;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('input, textarea, [contenteditable="true"]')) return;
      if (extraRef.current?.(e)) return;
      const key = e.key.toLowerCase();
      if (key === 'b' || key === '.') {
        toggleBlack();
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        goto(0);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        goto(slides.length - 1, slides[slides.length - 1].steps - 1);
        return;
      }
      const isNext = NEXT_KEYS.includes(e.key);
      const isPrev = PREV_KEYS.includes(e.key);
      if (!isNext && !isPrev) return;
      e.preventDefault();
      if (e.repeat) return;
      const t = performance.now();
      if (t - last < 180) return;
      last = t;
      if (isNext) next();
      else prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, goto, toggleBlack, slides]);
}
