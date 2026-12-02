import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useServerState } from '../lib/hooks';
import type { GameSocket } from '../lib/socket';
import { readText, removeText, writeText } from '../lib/storage';
import { ConnectionDot } from '../ui/bits';
import { Console } from './Console';
import { HOST_KEY } from './keys';

type AuthState = 'checking' | 'need-key' | 'ok';

const RETRY_LIMIT = 3;

/**
 * 진행 열쇠로 들어간다. 주소에 ?key= 로 받으면 저장한 뒤 주소에서 지운다(화면에 열쇠가 남지 않게).
 * - live: 지금 연결에서 인증됐는가. 끊겼다 다시 붙으면 다시 인증될 때까지 조작을 잠근다.
 * - 응답이 늦으면 몇 번 다시 시도하고, 그래도 안 되면 직접 넣게 한다.
 * - host:state는 인증된 연결에만 오므로, 늦게 도착해도 인증된 것으로 본다.
 */
function useHostAuth(socket: GameSocket) {
  const [auth, setAuth] = useState<AuthState>(() => (initialKey() ? 'checking' : 'need-key'));
  const [live, setLive] = useState(false);
  const [error, setError] = useState('');
  const attempts = useRef(0);
  const retryTimer = useRef<number | undefined>(undefined);

  const tryKey = useCallback(
    async (key: string): Promise<boolean> => {
      window.clearTimeout(retryTimer.current);
      try {
        const res = await socket.timeout(6000).emitWithAck('host:auth', { key });
        if (res.ok) {
          writeText(HOST_KEY, key);
          attempts.current = 0;
          setAuth('ok');
          setLive(true);
          setError('');
          return true;
        }
        removeText(HOST_KEY);
        setAuth('need-key');
        setLive(false);
        setError(res.error);
        return false;
      } catch {
        attempts.current++;
        if (attempts.current < RETRY_LIMIT && socket.connected) {
          setError('서버 응답이 늦어 다시 시도하는 중이에요');
          retryTimer.current = window.setTimeout(() => void tryKey(key), 1500);
        } else {
          setAuth((current) => (current === 'ok' ? current : 'need-key'));
          setError('서버 응답이 늦어요. 다시 시도해 주세요');
        }
        return false;
      }
    },
    [socket],
  );

  const retry = useCallback(() => {
    attempts.current = 0;
    const key = readText(HOST_KEY);
    if (key) void tryKey(key);
  }, [tryKey]);

  useEffect(() => {
    const onConnect = () => {
      setLive(false);
      retry();
    };
    const onDisconnect = () => setLive(false);
    const onHostState = () => {
      setAuth('ok');
      setLive(true);
      setError('');
    };
    if (socket.connected) retry();
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('host:state', onHostState);
    return () => {
      window.clearTimeout(retryTimer.current);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('host:state', onHostState);
    };
  }, [socket, retry]);

  return { auth, live, error, tryKey, retry };
}

function initialKey(): string | null {
  const url = new URL(window.location.href);
  const fromUrl = url.searchParams.get('key');
  if (fromUrl) {
    writeText(HOST_KEY, fromUrl.trim());
    url.searchParams.delete('key');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }
  return readText(HOST_KEY);
}

export function HostApp() {
  const { socket, state, host, connected, serverNow } = useServerState();
  const { auth, live, error, tryKey, retry } = useHostAuth(socket);

  if (auth === 'ok' && state && host) {
    return <Console state={state} host={host} connected={connected} live={live} authError={error} onRetry={retry} serverNow={serverNow} />;
  }
  return <Login checking={auth === 'checking'} error={error} connected={connected} onSubmit={tryKey} />;
}

function Login({ checking, error, connected, onSubmit }: { checking: boolean; error: string; connected: boolean; onSubmit: (key: string) => Promise<boolean> }) {
  const [key, setKey] = useState(() => readText(HOST_KEY) ?? '');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!key.trim() || busy) return;
    setBusy(true);
    await onSubmit(key.trim());
    setBusy(false);
  };
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[420px] flex-col px-5 pb-8">
      <header className="flex h-14 items-center justify-between">
        <span className="text-[13px] font-bold tracking-[0.04em] text-sub">BRIDGE DAY · 진행 콘솔</span>
        <ConnectionDot connected={connected} />
      </header>
      {checking ? (
        <div className="m-auto text-center animate-fade">
          <p className="text-[15px] text-sub">진행 열쇠를 확인하는 중…</p>
          <p className="mt-2 h-5 text-[13px] text-faint">{error}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="my-auto animate-rise">
          <h1 className="text-[26px] font-extrabold tracking-[-0.02em]">진행 콘솔</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-sub">서버를 켤 때 보이는 진행 열쇠를 넣어 주세요. 이 브라우저에 기억해 둬요.</p>
          <label htmlFor="key" className="mt-8 block text-[14px] font-semibold text-sub">
            진행 열쇠
          </label>
          <input
            id="key"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="mt-2 h-14 w-full rounded-2xl border border-line bg-surface px-4 text-[18px] font-semibold tracking-[0.06em] focus:border-brand focus:outline-none"
          />
          <p className="mt-2 h-5 text-[14px] text-x" role="alert">
            {error}
          </p>
          <button
            type="submit"
            disabled={busy || !connected}
            className="mt-2 h-14 w-full rounded-2xl bg-brand text-[17px] font-bold text-bg transition-[transform,opacity] active:scale-[0.98] disabled:opacity-50"
          >
            {busy ? '확인하는 중…' : '들어가기'}
          </button>
        </form>
      )}
    </div>
  );
}
