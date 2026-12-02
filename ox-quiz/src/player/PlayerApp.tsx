import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { MeState, PublicState, QuizMeta } from '../../shared/protocol';
import { useServerState } from '../lib/hooks';
import type { GameSocket } from '../lib/socket';
import { readJson, readText, removeText, writeJson, writeText } from '../lib/storage';
import { Center, ConnectionDot } from '../ui/bits';
import { JoinScreen } from './JoinScreen';
import { QaScreen } from './QaScreen';
import { QuizScreen } from './QuizScreen';
import { ResultScreen } from './ResultScreen';
import { WaitingScreen } from './WaitingScreen';

const PLAYER_KEY = 'oxq:player';
const NAME_KEY = 'oxq:lastName';

interface StoredPlayer {
  token: string;
  sessionId: string;
  name: string;
}

/**
 * 입장 정보를 폰에 저장해 두고, 새로고침·재연결 때 같은 사람으로 다시 들어간다.
 * 진행자가 처음부터 다시 하면(판 번호가 바뀌면) 저장한 정보를 지운다.
 */
function usePlayerSession(socket: GameSocket, state: PublicState | null, setMe: (m: MeState | null) => void) {
  const [stored, setStored] = useState<StoredPlayer | null>(() => readJson<StoredPlayer>(PLAYER_KEY));
  const [resuming, setResuming] = useState(() => readJson<StoredPlayer>(PLAYER_KEY) !== null);

  const forget = useCallback(() => {
    removeText(PLAYER_KEY);
    setStored(null);
    setMe(null);
  }, [setMe]);

  useEffect(() => {
    const resume = async () => {
      const saved = readJson<StoredPlayer>(PLAYER_KEY);
      if (!saved) {
        setResuming(false);
        return;
      }
      try {
        const res = await socket.timeout(6000).emitWithAck('player:join', { token: saved.token });
        if (!res.ok && res.code === 'expired') forget();
      } catch {
        /* 다음 연결 때 다시 시도한다 */
      }
      setResuming(false);
    };
    const onReset = () => forget();
    if (socket.connected) void resume();
    socket.on('connect', resume);
    socket.on('session:reset', onReset);
    return () => {
      socket.off('connect', resume);
      socket.off('session:reset', onReset);
    };
  }, [socket, forget]);

  const sessionId = state?.sessionId;
  useEffect(() => {
    if (sessionId && stored && stored.sessionId !== sessionId) forget();
  }, [sessionId, stored, forget]);

  const join = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const res = await socket.timeout(6000).emitWithAck('player:join', { name });
        if (!res.ok) return res.error;
        const next = { token: res.token, sessionId: res.sessionId, name: res.name };
        writeJson(PLAYER_KEY, next);
        writeText(NAME_KEY, res.name);
        setStored(next);
        return null;
      } catch {
        return '서버 응답이 늦어요. 다시 눌러 주세요';
      }
    },
    [socket],
  );

  return { join, resuming, lastName: stored?.name ?? readText(NAME_KEY) ?? '' };
}

export function PlayerApp() {
  const { socket, state, me, setMe, connected, serverNow } = useServerState();
  const session = usePlayerSession(socket, state, setMe);

  if (!state) {
    return (
      <Shell connected={connected}>
        <Center>서버에 연결하는 중…</Center>
      </Shell>
    );
  }

  if (!me) {
    return (
      <Shell connected={connected} meta={state.meta}>
        {session.resuming ? (
          <Center>다시 들어가는 중…</Center>
        ) : (
          <JoinScreen meta={state.meta} defaultName={session.lastName} onJoin={session.join} connected={connected} online={state.players.online} />
        )}
      </Shell>
    );
  }

  let screen: ReactNode;
  switch (state.phase) {
    case 'lobby':
      screen = <WaitingScreen state={state} me={me} />;
      break;
    case 'question':
    case 'locked':
    case 'reveal':
      screen = <QuizScreen key={state.question?.index ?? -1} state={state} me={me} serverNow={serverNow} connected={connected} />;
      break;
    case 'final':
      screen = <ResultScreen state={state} me={me} />;
      break;
    case 'qa':
      screen = <QaScreen state={state} me={me} />;
      break;
  }

  return (
    <Shell connected={connected} meta={state.meta} name={me.name}>
      {screen}
    </Shell>
  );
}

function Shell({ children, connected, meta, name }: { children: ReactNode; connected: boolean; meta?: QuizMeta; name?: string }) {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col px-5 pt-[env(safe-area-inset-top)] pb-[max(env(safe-area-inset-bottom),20px)]">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3">
        <span className="truncate text-[13px] font-bold tracking-[0.04em] text-sub">{meta?.event ?? 'BRIDGE DAY'}</span>
        <div className="flex min-w-0 items-center gap-2.5">
          {name && <span className="max-w-[10rem] truncate text-[14px] font-semibold">{name}</span>}
          <ConnectionDot connected={connected} />
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
