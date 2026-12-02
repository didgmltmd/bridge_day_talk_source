import { useCallback, useEffect, useRef, useState } from 'react';
import type { HostState, MeState, PublicState } from '../../shared/protocol';
import { getSocket } from './socket';

/** 서버가 보내는 상태를 받아 둔다. serverNow()는 서버 시계 기준 지금 시각 */
export function useServerState() {
  const socket = getSocket();
  const [state, setState] = useState<PublicState | null>(null);
  const [me, setMe] = useState<MeState | null>(null);
  const [host, setHost] = useState<HostState | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const offset = useRef(0);
  const synced = useRef(false);

  // 서버 시계 맞추기: 왕복 시간을 재서 그 절반만큼 보정하고, 가장 빨리 돌아온 표본을 쓴다.
  // (상태에 실린 serverNow만 쓰면 받는 데 걸린 시간만큼 남은 시간이 늘어나 보인다)
  useEffect(() => {
    let cancelled = false;
    const sync = async () => {
      let best: { rtt: number; offset: number } | null = null;
      for (let i = 0; i < 5 && !cancelled && socket.connected; i++) {
        const started = performance.now();
        const wallStart = Date.now();
        try {
          const serverNow = await socket.timeout(3000).emitWithAck('time:sync');
          const rtt = performance.now() - started;
          const sample = serverNow - (wallStart + rtt / 2);
          if (!best || rtt < best.rtt) best = { rtt, offset: sample };
        } catch {
          break;
        }
      }
      if (best && !cancelled) {
        offset.current = best.offset;
        synced.current = true;
      }
    };
    const onConnect = () => void sync();
    socket.on('connect', onConnect);
    if (socket.connected) void sync();
    const timer = window.setInterval(() => {
      if (socket.connected) void sync();
    }, 30_000);
    return () => {
      cancelled = true;
      socket.off('connect', onConnect);
      window.clearInterval(timer);
    };
  }, [socket]);

  useEffect(() => {
    const onState = (s: PublicState) => {
      // 시계를 맞추기 전까지만 대략값을 쓴다
      if (!synced.current) offset.current = s.serverNow - Date.now();
      setState(s);
    };
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('state', onState);
    socket.on('me', setMe);
    socket.on('host:state', setHost);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    setConnected(socket.connected);
    return () => {
      socket.off('state', onState);
      socket.off('me', setMe);
      socket.off('host:state', setHost);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [socket]);

  const serverNow = useCallback(() => Date.now() + offset.current, []);
  return { socket, state, me, setMe, host, connected, serverNow };
}

/** active일 동안 일정 간격으로 다시 그린다(남은 시간 표시용) */
export function useTicker(active: boolean, intervalMs = 100): void {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);
}

/** 처음 그릴 때는 0이었다가 다음 프레임에 목표값이 된다. 막대가 자라는 전환에 쓴다 */
export function useGrow(target: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setValue(target));
    return () => window.cancelAnimationFrame(id);
  }, [target]);
  return value;
}

/**
 * 진행 키(Space, →, PageDown — 발표용 클리커가 보내는 키)로 다음 단계로 넘긴다.
 * 입력 칸에 있을 때는 무시하고, 클리커가 두 번 보내도 한 번만 넘어가게 잠깐 막는다.
 */
export function useNextKey(onNext: () => void, enabled: boolean): void {
  const handler = useRef(onNext);
  handler.current = onNext;
  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== ' ' && e.key !== 'ArrowRight' && e.key !== 'PageDown') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.closest('input, textarea, select, [contenteditable="true"]') || target.isContentEditable)) return;
      if (target?.closest('button') && e.key === ' ') return; // 버튼에 초점이 있으면 그 버튼이 눌린다
      e.preventDefault();
      const t = Date.now();
      if (t - last < 450) return;
      last = t;
      handler.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
