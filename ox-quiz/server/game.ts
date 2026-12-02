// 퀴즈 진행 상태와 규칙. 네트워크·파일과 떼어 두어 그대로 시험할 수 있다.

import { createHash, randomBytes } from 'node:crypto';
import {
  LIMITS,
  type Ack,
  type Choice,
  type Distribution,
  type HostCommand,
  type HostState,
  type JoinAck,
  type LeaderRow,
  type MeState,
  type Phase,
  type PublicState,
  type QaPublic,
  type QaStatus,
} from '../shared/protocol.js';
import { hasBadWord, tidy, visibleLength } from './filter.js';
import type { Quiz } from './quiz.js';

interface AnswerRec {
  choice: Choice;
  /** 문제가 열린 뒤 답하기까지 걸린 시간 */
  ms: number;
}

interface Player {
  id: string;
  token: string;
  name: string;
  joinedAt: number;
  answers: (AnswerRec | null)[];
  /** 이 참가자로 붙어 있는 소켓 수 */
  online: number;
  lastAskAt: number;
  askCount: number;
}

interface QaItem {
  id: string;
  playerId: string;
  name: string;
  text: string;
  anonymous: boolean;
  createdAt: number;
  likes: Set<string>;
  status: QaStatus;
  flagged: boolean;
  answered: boolean;
}

interface RankRow {
  player: Player;
  rank: number;
  correct: number;
  timeMs: number;
  alive: boolean;
}

export interface GameSnapshot {
  version: 1;
  quizFingerprint: string;
  sessionId: string;
  phase: Phase;
  qIndex: number;
  openedAt: number | null;
  deadline: number | null;
  revealedUpTo: number;
  qaOpen: boolean;
  selectedQaId: string | null;
  phaseBeforeQa: Phase | null;
  recentNames: string[];
  players: {
    id: string;
    token: string;
    name: string;
    joinedAt: number;
    answers: (AnswerRec | null)[];
    lastAskAt: number;
    askCount: number;
  }[];
  qa: {
    id: string;
    playerId: string;
    name: string;
    text: string;
    anonymous: boolean;
    createdAt: number;
    likes: string[];
    status: QaStatus;
    flagged: boolean;
    answered: boolean;
  }[];
}

const PHASES: readonly Phase[] = ['lobby', 'question', 'locked', 'reveal', 'final', 'qa'];
const RECENT_MAX = 30;

const newId = (bytes = 6) => randomBytes(bytes).toString('base64url');
const ok: Ack = { ok: true };
const fail = (error: string): Ack => ({ ok: false, error });

export function quizFingerprint(quiz: Quiz): string {
  return createHash('sha256').update(JSON.stringify(quiz.questions)).digest('hex').slice(0, 16);
}

export class Game {
  private quiz: Quiz;
  private readonly now: () => number;

  sessionId = newId(8);
  phase: Phase = 'lobby';
  qIndex = -1;
  openedAt: number | null = null;
  deadline: number | null = null;
  /** 정답을 공개한 마지막 문제 번호 */
  revealedUpTo = -1;
  qaOpen = true;
  selectedQaId: string | null = null;
  private phaseBeforeQa: Phase | null = null;

  private players = new Map<string, Player>();
  private byToken = new Map<string, Player>();
  private qa = new Map<string, QaItem>();
  private recentNames: string[] = [];
  private listeners = new Set<() => void>();

  private version = 0;
  private rankCache: { version: number; rows: RankRow[]; byId: Map<string, RankRow> } | null = null;

  constructor(quiz: Quiz, now: () => number = Date.now) {
    this.quiz = quiz;
    this.now = now;
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private changed(): void {
    this.version++;
    for (const fn of this.listeners) fn();
  }

  get questionCount(): number {
    return this.quiz.questions.length;
  }

  get allowEarlyQuestions(): boolean {
    return this.quiz.allowEarlyQuestions;
  }

  // ───────── 문제 파일 ─────────

  setQuiz(quiz: Quiz): Ack {
    if (this.phase !== 'lobby') return fail('문제는 퀴즈를 시작하기 전에만 다시 불러올 수 있어요');
    this.quiz = quiz;
    for (const p of this.players.values()) p.answers = new Array(quiz.questions.length).fill(null);
    this.changed();
    return ok;
  }

  // ───────── 참가자 ─────────

  join(input: { name?: string; token?: string }): JoinAck {
    if (input.token) {
      const known = this.byToken.get(input.token);
      if (known) return this.joined(known);
      if (input.name === undefined) {
        return { ok: false, code: 'expired', error: '지난 판 입장 정보예요. 다시 입장해 주세요' };
      }
    }
    const name = tidy(input.name ?? '');
    if (!name) return { ok: false, code: 'name', error: '닉네임을 입력해 주세요' };
    if (visibleLength(name) > LIMITS.nameMax) {
      return { ok: false, code: 'name', error: `닉네임은 ${LIMITS.nameMax}자까지예요` };
    }
    if (hasBadWord(name)) return { ok: false, code: 'name', error: '다른 닉네임을 써 주세요' };
    const key = name.toLowerCase();
    for (const p of this.players.values()) {
      if (p.name.toLowerCase() === key) return { ok: false, code: 'name', error: '이미 누가 쓰는 닉네임이에요' };
    }
    if (this.players.size >= LIMITS.maxPlayers) return { ok: false, code: 'full', error: '참가 인원이 다 찼어요' };

    const player: Player = {
      id: newId(),
      token: newId(18),
      name,
      joinedAt: this.now(),
      answers: new Array(this.questionCount).fill(null),
      online: 0,
      lastAskAt: 0,
      askCount: 0,
    };
    this.players.set(player.id, player);
    this.byToken.set(player.token, player);
    this.recentNames.push(name);
    if (this.recentNames.length > RECENT_MAX) this.recentNames.shift();
    this.changed();
    return this.joined(player);
  }

  private joined(p: Player): JoinAck {
    return { ok: true, token: p.token, playerId: p.id, name: p.name, sessionId: this.sessionId };
  }

  hasPlayer(playerId: string): boolean {
    return this.players.has(playerId);
  }

  hasToken(token: string): boolean {
    return this.byToken.has(token);
  }

  setOnline(playerId: string, delta: 1 | -1): void {
    const p = this.players.get(playerId);
    if (!p) return;
    p.online = Math.max(0, p.online + delta);
    this.changed();
    // 아직 안 고른 마지막 사람이 나가면, 남은 사람은 모두 답한 셈이니 마감한다
    if (delta === -1 && this.phase === 'question' && this.everyoneOnlineAnswered()) this.lock();
  }

  answer(playerId: string, index: number, choice: Choice): Ack {
    const p = this.players.get(playerId);
    if (!p) return fail('먼저 입장해 주세요');
    if (this.phase !== 'question' || index !== this.qIndex || this.openedAt === null || this.deadline === null) {
      return fail('지금은 답을 받지 않아요');
    }
    const t = this.now();
    if (t > this.deadline + LIMITS.answerGraceMs) return fail('시간이 끝났어요');
    if (p.answers[index]) return fail('이미 답을 골랐어요');
    p.answers[index] = { choice, ms: Math.max(0, Math.min(t, this.deadline) - this.openedAt) };
    this.changed();
    if (this.everyoneOnlineAnswered()) this.lock();
    return ok;
  }

  private everyoneOnlineAnswered(): boolean {
    let online = 0;
    for (const p of this.players.values()) {
      if (p.online <= 0) continue;
      online++;
      if (!p.answers[this.qIndex]) return false;
    }
    return online > 0;
  }

  // ───────── 질문 받기 ─────────

  canAsk(): boolean {
    if (!this.qaOpen) return false;
    return this.quiz.allowEarlyQuestions || this.phase === 'final' || this.phase === 'qa';
  }

  ask(playerId: string, rawText: string, anonymous: boolean): Ack {
    const p = this.players.get(playerId);
    if (!p) return fail('먼저 입장해 주세요');
    if (!this.canAsk()) return fail(this.qaOpen ? '질문은 퀴즈가 끝나면 받아요' : '지금은 질문을 받지 않아요');
    const text = tidy(rawText);
    const len = visibleLength(text);
    if (len < LIMITS.qaMin) return fail('질문을 조금 더 적어 주세요');
    if (len > LIMITS.qaMax) return fail(`질문은 ${LIMITS.qaMax}자까지예요`);
    if (p.askCount >= LIMITS.qaPerPlayer) return fail(`질문은 한 사람당 ${LIMITS.qaPerPlayer}개까지 보낼 수 있어요`);
    const t = this.now();
    if (t - p.lastAskAt < LIMITS.qaIntervalMs) return fail('잠시 뒤에 다시 보내 주세요');
    for (const item of this.qa.values()) {
      if (item.playerId === p.id && item.text === text) return fail('같은 질문을 이미 보냈어요');
    }
    const flagged = hasBadWord(text);
    const item: QaItem = {
      id: newId(),
      playerId: p.id,
      name: p.name,
      text,
      anonymous,
      createdAt: t,
      likes: new Set(),
      status: flagged ? 'held' : 'visible',
      flagged,
      answered: false,
    };
    this.qa.set(item.id, item);
    p.lastAskAt = t;
    p.askCount++;
    this.changed();
    return ok;
  }

  like(playerId: string, id: string): Ack {
    const p = this.players.get(playerId);
    if (!p) return fail('먼저 입장해 주세요');
    const item = this.qa.get(id);
    if (!item || item.status !== 'visible') return fail('없는 질문이에요');
    if (item.playerId === p.id) return fail('내 질문에는 공감을 누를 수 없어요');
    if (item.likes.has(p.id)) item.likes.delete(p.id);
    else item.likes.add(p.id);
    this.changed();
    return ok;
  }

  // ───────── 진행자 ─────────

  command(cmd: HostCommand): Ack {
    switch (cmd.type) {
      case 'next':
        if (cmd.expect && !this.isAt(cmd.expect.phase, cmd.expect.index)) return fail('방금 화면이 바뀌었어요. 확인하고 다시 눌러 주세요');
        return this.next();
      case 'kick':
        return this.kick(cmd.playerId);
      case 'goto-qa':
        if (this.phase === 'qa') return fail('이미 질문을 받는 중이에요');
        this.enterQa();
        return ok;
      case 'leave-qa':
        if (this.phase !== 'qa') return fail('질문 받기 중이 아니에요');
        this.phase = this.phaseBeforeQa ?? 'final';
        this.phaseBeforeQa = null;
        this.changed();
        return ok;
      case 'add-time': {
        if (this.phase !== 'question' || this.deadline === null) return fail('문제를 푸는 중에만 시간을 늘릴 수 있어요');
        const seconds = Math.min(LIMITS.addTimeMax, Math.max(1, Math.round(cmd.seconds)));
        this.deadline += seconds * 1000;
        this.changed();
        return ok;
      }
      case 'reset':
        this.reset();
        return ok;
      case 'reload-quiz':
        return fail('문제 다시 불러오기는 서버가 처리해요');
      case 'qa-open':
        this.qaOpen = cmd.open;
        this.changed();
        return ok;
      case 'qa-select': {
        if (cmd.id === null) {
          this.selectedQaId = null;
          this.changed();
          return ok;
        }
        const item = this.qa.get(cmd.id);
        if (!item) return fail('없는 질문이에요');
        if (item.status !== 'visible') return fail('숨긴 질문은 화면에 띄울 수 없어요');
        this.selectedQaId = item.id;
        this.changed();
        return ok;
      }
      case 'qa-answered': {
        const item = this.qa.get(cmd.id);
        if (!item) return fail('없는 질문이에요');
        item.answered = cmd.answered;
        if (cmd.answered && this.selectedQaId === item.id) this.selectedQaId = null;
        this.changed();
        return ok;
      }
      case 'qa-status': {
        const item = this.qa.get(cmd.id);
        if (!item) return fail('없는 질문이에요');
        item.status = cmd.status;
        if (cmd.status === 'hidden' && this.selectedQaId === item.id) this.selectedQaId = null;
        this.changed();
        return ok;
      }
    }
  }

  /** 진행자가 보고 있던 단계와 지금 단계가 같은가(문제 단계에서는 문제 번호까지 본다) */
  private isAt(phase: Phase, index: number): boolean {
    if (phase !== this.phase) return false;
    if (phase === 'question' || phase === 'locked' || phase === 'reveal') return index === this.qIndex;
    return true;
  }

  /** 진행자가 참가자를 내보낸다. 그 사람의 질문은 숨기고 누른 공감은 지운다 */
  private kick(playerId: string): Ack {
    const p = this.players.get(playerId);
    if (!p) return fail('없는 참가자예요');
    this.players.delete(p.id);
    this.byToken.delete(p.token);
    for (const item of this.qa.values()) {
      item.likes.delete(p.id);
      if (item.playerId === p.id) {
        item.status = 'hidden';
        if (this.selectedQaId === item.id) this.selectedQaId = null;
      }
    }
    this.recentNames = this.recentNames.filter((n) => n !== p.name);
    this.changed();
    if (this.phase === 'question' && this.everyoneOnlineAnswered()) this.lock();
    return ok;
  }

  private next(): Ack {
    switch (this.phase) {
      case 'lobby':
        this.openQuestion(0);
        return ok;
      case 'question':
        this.lock();
        return ok;
      case 'locked':
        this.reveal();
        return ok;
      case 'reveal':
        if (this.qIndex + 1 < this.questionCount) this.openQuestion(this.qIndex + 1);
        else {
          this.phase = 'final';
          this.changed();
        }
        return ok;
      case 'final':
        this.enterQa();
        return ok;
      case 'qa':
        return fail('이미 질문을 받는 중이에요');
    }
  }

  /** 타이머가 끝났으면 마감한다. 서버가 짧은 간격으로 부른다 */
  tick(): void {
    if (this.phase === 'question' && this.deadline !== null && this.now() > this.deadline + LIMITS.answerGraceMs) {
      this.lock();
    }
  }

  reset(): void {
    this.sessionId = newId(8);
    this.phase = 'lobby';
    this.qIndex = -1;
    this.openedAt = null;
    this.deadline = null;
    this.revealedUpTo = -1;
    this.qaOpen = true;
    this.selectedQaId = null;
    this.phaseBeforeQa = null;
    this.players.clear();
    this.byToken.clear();
    this.qa.clear();
    this.recentNames = [];
    this.changed();
  }

  private openQuestion(index: number): void {
    const q = this.quiz.questions[index];
    const t = this.now();
    this.phase = 'question';
    this.qIndex = index;
    this.openedAt = t;
    this.deadline = t + q.timeLimitSec * 1000;
    this.changed();
  }

  private lock(): void {
    if (this.phase !== 'question') return;
    this.phase = 'locked';
    this.changed();
  }

  private reveal(): void {
    this.phase = 'reveal';
    this.revealedUpTo = Math.max(this.revealedUpTo, this.qIndex);
    this.changed();
  }

  private enterQa(): void {
    // 문제를 푸는 중에 넘어가면 그 문제는 마감 상태로 남긴다(돌아오면 이어서 정답 공개)
    this.phaseBeforeQa = this.phase === 'question' ? 'locked' : this.phase;
    this.phase = 'qa';
    this.changed();
  }

  // ───────── 점수 ─────────

  private ranking(): { rows: RankRow[]; byId: Map<string, RankRow> } {
    if (this.rankCache && this.rankCache.version === this.version) return this.rankCache;
    const rows: RankRow[] = [...this.players.values()].map((player) => {
      let correct = 0;
      let timeMs = 0;
      let alive = true;
      for (let i = 0; i <= this.revealedUpTo; i++) {
        const a = player.answers[i];
        if (a && a.choice === this.quiz.questions[i]?.answer) {
          correct++;
          timeMs += a.ms;
        } else alive = false;
      }
      return { player, rank: 0, correct, timeMs, alive };
    });
    rows.sort((a, b) => b.correct - a.correct || a.timeMs - b.timeMs || a.player.joinedAt - b.player.joinedAt);
    rows.forEach((row, i) => {
      const prev = rows[i - 1];
      row.rank = prev && prev.correct === row.correct && prev.timeMs === row.timeMs ? prev.rank : i + 1;
    });
    const byId = new Map(rows.map((row) => [row.player.id, row]));
    this.rankCache = { version: this.version, rows, byId };
    return this.rankCache;
  }

  private distribution(): Distribution {
    const d: Distribution = { O: 0, X: 0 };
    if (this.qIndex < 0) return d;
    for (const p of this.players.values()) {
      const a = p.answers[this.qIndex];
      if (a) d[a.choice]++;
    }
    return d;
  }

  private inQuestion(): boolean {
    return this.qIndex >= 0 && (this.phase === 'question' || this.phase === 'locked' || this.phase === 'reveal');
  }

  // ───────── 화면으로 보낼 상태 ─────────

  publicState(publicUrl: string | null): PublicState {
    const inQ = this.inQuestion();
    const q = inQ ? this.quiz.questions[this.qIndex] : undefined;
    const reveal = this.phase === 'reveal';
    const scoredPhase = this.phase === 'reveal' || this.phase === 'final' || this.phase === 'qa';
    const { rows } = this.ranking();

    let online = 0;
    for (const p of this.players.values()) if (p.online > 0) online++;

    let answered = 0;
    if (inQ) for (const p of this.players.values()) if (p.answers[this.qIndex]) answered++;

    const leaderboard: LeaderRow[] | null =
      (this.phase === 'final' || this.phase === 'qa') && this.revealedUpTo >= 0
        ? rows.slice(0, 10).map((r) => ({ rank: r.rank, name: r.player.name, correct: r.correct, timeMs: r.timeMs, alive: r.alive }))
        : null;

    return {
      sessionId: this.sessionId,
      phase: this.phase,
      meta: this.quiz.meta,
      questionCount: this.questionCount,
      question: q
        ? {
            index: this.qIndex,
            text: q.text,
            timeLimitSec: q.timeLimitSec,
            answer: reveal ? q.answer : null,
            explanation: reveal ? q.explanation : null,
          }
        : null,
      openedAt: inQ ? this.openedAt : null,
      deadline: inQ ? this.deadline : null,
      serverNow: this.now(),
      players: { total: this.players.size, online, recent: this.recentNames.slice(-12) },
      answered,
      distribution: this.phase === 'locked' || reveal ? this.distribution() : null,
      survivors: scoredPhase && this.revealedUpTo >= 0 ? rows.filter((r) => r.alive).length : null,
      leaderboard,
      qa: { open: this.qaOpen, earlyOpen: this.quiz.allowEarlyQuestions, ...this.publicQa() },
      publicUrl,
    };
  }

  /**
   * 질문이 아주 많아도 '공감순'과 '최신순'이 둘 다 맞게 보이도록,
   * 아직 답하지 않은 질문을 앞세운 공감 상위와 최신 질문을 합쳐 보낸다.
   */
  private publicQa(): { items: QaPublic[]; selectedId: string | null; total: number } {
    const visible = [...this.qa.values()].filter((i) => i.status === 'visible');
    const byLikes = (a: QaItem, b: QaItem) => b.likes.size - a.likes.size || a.createdAt - b.createdAt;
    const top = [...visible].sort((a, b) => Number(a.answered) - Number(b.answered) || byLikes(a, b)).slice(0, LIMITS.qaTopMax);
    const newest = [...visible].sort((a, b) => b.createdAt - a.createdAt).slice(0, LIMITS.qaNewestMax);
    const picked = new Set<QaItem>([...top, ...newest]);
    const selected = this.selectedQaId ? this.qa.get(this.selectedQaId) : undefined;
    if (selected && selected.status === 'visible') picked.add(selected);
    const items = [...picked].sort(byLikes);
    return {
      items: items.map((i) => ({
        id: i.id,
        text: i.text,
        author: i.anonymous ? null : i.name,
        likes: i.likes.size,
        answered: i.answered,
        createdAt: i.createdAt,
      })),
      selectedId: selected && selected.status === 'visible' ? selected.id : null,
      total: visible.length,
    };
  }

  meState(playerId: string): MeState | null {
    const p = this.players.get(playerId);
    if (!p) return null;
    const inQ = this.inQuestion();
    const current = inQ ? p.answers[this.qIndex] : null;
    let result: MeState['result'] = null;
    if (this.phase === 'reveal') {
      const answer = this.quiz.questions[this.qIndex]?.answer;
      result = !current ? 'missed' : current.choice === answer ? 'correct' : 'wrong';
    }
    const row = this.ranking().byId.get(p.id);
    const showRank = (this.phase === 'final' || this.phase === 'qa') && this.revealedUpTo >= 0;
    const mine = [...this.qa.values()].filter((i) => i.playerId === p.id).sort((a, b) => b.createdAt - a.createdAt);
    const liked: string[] = [];
    for (const item of this.qa.values()) if (item.likes.has(p.id)) liked.push(item.id);
    return {
      playerId: p.id,
      name: p.name,
      answer: current ? current.choice : null,
      result,
      correct: row?.correct ?? 0,
      scored: this.revealedUpTo + 1,
      alive: this.revealedUpTo >= 0 ? (row?.alive ?? false) : true,
      rank: showRank ? (row?.rank ?? null) : null,
      totalPlayers: this.players.size,
      myQa: mine.map((i) => ({
        id: i.id,
        text: i.text,
        anonymous: i.anonymous,
        status: i.status,
        likes: i.likes.size,
        answered: i.answered,
        createdAt: i.createdAt,
      })),
      liked,
    };
  }

  hostState(publicUrlConfigured: boolean): HostState {
    const { rows } = this.ranking();
    const inQ = this.inQuestion();
    return {
      questions: this.quiz.questions.map((q) => ({ ...q })),
      liveDistribution: this.distribution(),
      players: rows.map((r) => ({
        id: r.player.id,
        name: r.player.name,
        online: r.player.online > 0,
        correct: r.correct,
        timeMs: r.timeMs,
        answer: inQ ? (r.player.answers[this.qIndex]?.choice ?? null) : null,
      })),
      qa: [...this.qa.values()]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((i) => ({
          id: i.id,
          text: i.text,
          author: i.anonymous ? null : i.name,
          likes: i.likes.size,
          answered: i.answered,
          createdAt: i.createdAt,
          status: i.status,
          anonymous: i.anonymous,
          // 익명 질문은 진행자에게도 이름을 보내지 않는다. 금칙어로 걸린 질문만 확인용으로 보낸다
          name: i.anonymous && !i.flagged ? '' : i.name,
          flagged: i.flagged,
        })),
      publicUrlConfigured,
    };
  }

  // ───────── 저장·복구 ─────────

  snapshot(): GameSnapshot {
    return {
      version: 1,
      quizFingerprint: quizFingerprint(this.quiz),
      sessionId: this.sessionId,
      phase: this.phase,
      qIndex: this.qIndex,
      openedAt: this.openedAt,
      deadline: this.deadline,
      revealedUpTo: this.revealedUpTo,
      qaOpen: this.qaOpen,
      selectedQaId: this.selectedQaId,
      phaseBeforeQa: this.phaseBeforeQa,
      recentNames: [...this.recentNames],
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        token: p.token,
        name: p.name,
        joinedAt: p.joinedAt,
        answers: p.answers.map((a) => (a ? { ...a } : null)),
        lastAskAt: p.lastAskAt,
        askCount: p.askCount,
      })),
      qa: [...this.qa.values()].map((i) => ({
        id: i.id,
        playerId: i.playerId,
        name: i.name,
        text: i.text,
        anonymous: i.anonymous,
        createdAt: i.createdAt,
        likes: [...i.likes],
        status: i.status,
        flagged: i.flagged,
        answered: i.answered,
      })),
    };
  }

  /**
   * 저장해 둔 상태로 되살린다. 문제 파일이 바뀌었으면 참가자·질문은 살리고 퀴즈 진행만 처음으로 돌린다.
   * 반환값의 note는 서버 로그에 남길 설명이다.
   */
  static restore(quiz: Quiz, snap: GameSnapshot, now: () => number = Date.now): { game: Game; note: string | null } {
    const game = new Game(quiz, now);
    if (!snap || snap.version !== 1 || !Array.isArray(snap.players) || !Array.isArray(snap.qa)) {
      return { game, note: '저장된 상태 형식이 달라 새로 시작해요' };
    }
    const sameQuiz = snap.quizFingerprint === quizFingerprint(quiz);
    const count = quiz.questions.length;
    game.sessionId = typeof snap.sessionId === 'string' && snap.sessionId ? snap.sessionId : game.sessionId;
    game.qaOpen = snap.qaOpen !== false;
    game.recentNames = Array.isArray(snap.recentNames) ? snap.recentNames.slice(-RECENT_MAX) : [];

    for (const sp of snap.players) {
      if (!sp || typeof sp.id !== 'string' || typeof sp.token !== 'string' || typeof sp.name !== 'string') continue;
      const answers: (AnswerRec | null)[] = new Array(count).fill(null);
      if (sameQuiz && Array.isArray(sp.answers)) {
        for (let i = 0; i < count; i++) {
          const a = sp.answers[i];
          if (a && (a.choice === 'O' || a.choice === 'X') && typeof a.ms === 'number') answers[i] = { choice: a.choice, ms: a.ms };
        }
      }
      const player: Player = {
        id: sp.id,
        token: sp.token,
        name: sp.name,
        joinedAt: Number(sp.joinedAt) || 0,
        answers,
        online: 0,
        lastAskAt: Number(sp.lastAskAt) || 0,
        askCount: Number(sp.askCount) || 0,
      };
      game.players.set(player.id, player);
      game.byToken.set(player.token, player);
    }

    for (const sq of snap.qa) {
      if (!sq || typeof sq.id !== 'string' || typeof sq.text !== 'string') continue;
      const status: QaStatus = sq.status === 'held' || sq.status === 'hidden' ? sq.status : 'visible';
      game.qa.set(sq.id, {
        id: sq.id,
        playerId: String(sq.playerId),
        name: String(sq.name ?? ''),
        text: sq.text,
        anonymous: sq.anonymous !== false,
        createdAt: Number(sq.createdAt) || 0,
        likes: new Set(Array.isArray(sq.likes) ? sq.likes.map(String) : []),
        status,
        flagged: Boolean(sq.flagged),
        answered: Boolean(sq.answered),
      });
    }
    if (snap.selectedQaId && game.qa.get(snap.selectedQaId)?.status === 'visible') game.selectedQaId = snap.selectedQaId;

    const validPhase = PHASES.includes(snap.phase);
    const validIndex = Number.isInteger(snap.qIndex) && snap.qIndex >= -1 && snap.qIndex < count;
    if (!sameQuiz || !validPhase || !validIndex) {
      // 처음부터 다시 풀 수 있게 지난 답은 지운다
      for (const p of game.players.values()) p.answers = new Array(count).fill(null);
      return { game, note: sameQuiz ? '진행 상태가 맞지 않아 퀴즈를 처음부터 시작해요' : '문제 파일이 바뀌어 퀴즈 진행을 처음으로 돌렸어요(참가자·질문은 그대로)' };
    }

    game.phase = snap.phase;
    game.qIndex = snap.qIndex;
    game.openedAt = snap.openedAt;
    game.deadline = snap.deadline;
    game.revealedUpTo = Math.min(Math.max(-1, Number(snap.revealedUpTo)), count - 1);
    game.phaseBeforeQa = snap.phaseBeforeQa && PHASES.includes(snap.phaseBeforeQa) ? snap.phaseBeforeQa : null;
    if ((game.phase === 'question' || game.phase === 'locked' || game.phase === 'reveal') && game.qIndex < 0) game.phase = 'lobby';
    // 꺼져 있던 사이 시간이 지났으면 마감 상태로 되살린다
    if (game.phase === 'question' && (game.deadline === null || now() > game.deadline + LIMITS.answerGraceMs)) game.phase = 'locked';
    return { game, note: null };
  }
}
