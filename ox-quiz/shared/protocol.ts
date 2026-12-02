// 서버와 화면(참가자·무대·진행 콘솔)이 함께 쓰는 통신 규약.

export type Choice = 'O' | 'X';

/**
 * 진행 단계.
 * lobby(입장 대기) → question(문제·타이머) → locked(마감, 분포 공개) → reveal(정답 공개)
 * → … 마지막 문제 뒤 final(최종 순위) → qa(질문 받기)
 */
export type Phase = 'lobby' | 'question' | 'locked' | 'reveal' | 'final' | 'qa';

export const LIMITS = {
  nameMax: 10,
  qaMin: 2,
  qaMax: 200,
  qaPerPlayer: 15,
  qaIntervalMs: 5000,
  maxPlayers: 300,
  /**
   * 새 참가자를 만드는 속도 한도(소켓을 바꿔 가며 도배 입장하는 것을 늦춘다).
   * QR을 띄우자마자 청중이 몰려도 걸리지 않게 넉넉히 잡았다. 실제 도배는 진행 콘솔의 내보내기·처음부터 다시로 정리한다
   */
  joinsPerWindow: 150,
  joinWindowMs: 20_000,
  /** 마감 직후 도착한 답을 받아 주는 여유(네트워크 지연 보정) */
  answerGraceMs: 400,
  addTimeMax: 30,
  /** 질문 목록은 '공감 많은 순 상위'와 '최신순 상위'를 합쳐 보낸다 */
  qaTopMax: 50,
  qaNewestMax: 50,
} as const;

export interface QuizMeta {
  event: string;
  title: string;
  subtitle: string;
}

export interface PublicQuestion {
  /** 0부터 센다 */
  index: number;
  text: string;
  timeLimitSec: number;
  /** 정답 공개(reveal) 때만 채워진다 */
  answer: Choice | null;
  explanation: string | null;
}

export interface Distribution {
  O: number;
  X: number;
}

export interface LeaderRow {
  rank: number;
  name: string;
  correct: number;
  /** 맞힌 문제들의 응답 시간 합(ms). 동점일 때 빠른 사람이 앞선다 */
  timeMs: number;
  alive: boolean;
}

export type QaStatus = 'visible' | 'held' | 'hidden';

export interface QaPublic {
  id: string;
  text: string;
  /** 익명이면 null */
  author: string | null;
  likes: number;
  answered: boolean;
  createdAt: number;
}

export interface PublicState {
  /** 초기화할 때마다 바뀐다. 저장해 둔 입장 정보가 지난 판 것인지 가려낸다 */
  sessionId: string;
  phase: Phase;
  meta: QuizMeta;
  questionCount: number;
  question: PublicQuestion | null;
  openedAt: number | null;
  deadline: number | null;
  serverNow: number;
  players: { total: number; online: number; recent: string[] };
  /** 지금 문제에 답한 사람 수 */
  answered: number;
  /** 마감(locked)·정답 공개(reveal) 때만 */
  distribution: Distribution | null;
  /** 지금까지 공개한 문제를 모두 맞힌 사람 수 */
  survivors: number | null;
  /** 최종 순위(final)·질문 받기(qa) 때만, 상위 10명 */
  leaderboard: LeaderRow[] | null;
  qa: {
    /** 질문을 받는 중인가(진행자가 닫을 수 있다) */
    open: boolean;
    /** 퀴즈 전·중에도 미리 질문을 받는가 */
    earlyOpen: boolean;
    items: QaPublic[];
    selectedId: string | null;
    total: number;
  };
  publicUrl: string | null;
}

export interface MyQa {
  id: string;
  text: string;
  anonymous: boolean;
  status: QaStatus;
  likes: number;
  answered: boolean;
  createdAt: number;
}

export interface MeState {
  playerId: string;
  name: string;
  /** 지금 문제에 고른 답 */
  answer: Choice | null;
  /** 정답 공개(reveal) 때만: 지금 문제 결과 */
  result: 'correct' | 'wrong' | 'missed' | null;
  /** 공개한 문제 중 맞힌 수 */
  correct: number;
  /** 지금까지 공개한 문제 수 */
  scored: number;
  /** 공개한 문제를 모두 맞혔는가 */
  alive: boolean;
  /** 최종 순위(final)·질문 받기(qa) 때만 */
  rank: number | null;
  totalPlayers: number;
  myQa: MyQa[];
  liked: string[];
}

export interface HostQuestion {
  text: string;
  answer: Choice;
  explanation: string;
  timeLimitSec: number;
}

export interface HostPlayer {
  id: string;
  name: string;
  online: boolean;
  correct: number;
  timeMs: number;
  answer: Choice | null;
}

export interface HostQa extends QaPublic {
  status: QaStatus;
  anonymous: boolean;
  /** 이름 공개 질문의 닉네임. 익명이면 빈 글자(금칙어로 걸린 질문만 확인용으로 채운다) */
  name: string;
  /** 금칙어에 걸려 검토가 필요했던 질문 */
  flagged: boolean;
}

export interface HostState {
  questions: HostQuestion[];
  /** 진행자에게는 마감 전에도 분포를 보여 준다 */
  liveDistribution: Distribution;
  players: HostPlayer[];
  qa: HostQa[];
  publicUrlConfigured: boolean;
}

export type Ack = { ok: true } | { ok: false; error: string };

export type JoinAck =
  | { ok: true; token: string; playerId: string; name: string; sessionId: string }
  | { ok: false; error: string; code: 'name' | 'expired' | 'full' | 'invalid' };

/** 진행자가 버튼을 누른 순간 보고 있던 단계. 서버 단계와 다르면 넘기지 않는다(자동 마감과 겹칠 때 두 단계가 넘어가는 것 방지) */
export interface ExpectedStep {
  phase: Phase;
  index: number;
}

export type HostCommand =
  | { type: 'next'; expect?: ExpectedStep }
  | { type: 'kick'; playerId: string }
  | { type: 'goto-qa' }
  | { type: 'leave-qa' }
  | { type: 'add-time'; seconds: number }
  | { type: 'reset' }
  | { type: 'reload-quiz' }
  | { type: 'qa-open'; open: boolean }
  | { type: 'qa-select'; id: string | null }
  | { type: 'qa-answered'; id: string; answered: boolean }
  | { type: 'qa-status'; id: string; status: 'visible' | 'hidden' };

export interface ClientToServerEvents {
  'player:join': (payload: { name?: string; token?: string }, ack: (res: JoinAck) => void) => void;
  'player:answer': (payload: { index: number; choice: Choice }, ack: (res: Ack) => void) => void;
  'qa:ask': (payload: { text: string; anonymous: boolean }, ack: (res: Ack) => void) => void;
  'qa:like': (payload: { id: string }, ack: (res: Ack) => void) => void;
  'host:auth': (payload: { key: string }, ack: (res: Ack) => void) => void;
  'host:command': (payload: HostCommand, ack: (res: Ack) => void) => void;
  /** 서버 시계 맞추기: 왕복 시간을 재서 남은 시간을 정확히 보여 준다 */
  'time:sync': (ack: (serverNow: number) => void) => void;
}

export interface ServerToClientEvents {
  state: (s: PublicState) => void;
  me: (m: MeState | null) => void;
  'host:state': (h: HostState) => void;
  'session:reset': () => void;
}

/** 진행 콘솔의 큰 버튼에 들어갈 다음 동작 이름 */
export function nextActionLabel(phase: Phase, questionIndex: number, questionCount: number): string | null {
  switch (phase) {
    case 'lobby':
      return '퀴즈 시작';
    case 'question':
      return '지금 마감하기';
    case 'locked':
      return '정답 공개';
    case 'reveal':
      return questionIndex + 1 < questionCount ? '다음 문제' : '최종 순위 보기';
    case 'final':
      return '질문 받기 시작';
    case 'qa':
      return null;
  }
}
