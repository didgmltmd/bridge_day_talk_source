import { describe, expect, it } from 'vitest';
import { LIMITS } from '../shared/protocol.js';
import { Game } from '../server/game.js';
import { parseQuiz } from '../server/quiz.js';

function setup(opts: { early?: boolean } = {}) {
  let t = 1_000_000;
  const clock = {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
  const quiz = parseQuiz({
    title: '시험 퀴즈',
    defaultTimeLimitSec: 10,
    allowEarlyQuestions: opts.early ?? true,
    questions: [
      { text: '첫 문제', answer: 'O', explanation: '하나' },
      { text: '둘째 문제', answer: 'X', explanation: '둘' },
      { text: '셋째 문제', answer: 'O' },
    ],
  });
  const game = new Game(quiz, clock.now);
  const join = (name: string) => {
    const res = game.join({ name });
    if (!res.ok) throw new Error(res.error);
    game.setOnline(res.playerId, 1);
    return res;
  };
  return { game, clock, quiz, join };
}

describe('입장', () => {
  it('닉네임 규칙을 지킨다', () => {
    const { game, join } = setup();
    join('희승');
    expect(game.join({ name: '' })).toMatchObject({ ok: false, code: 'name' });
    expect(game.join({ name: '   ' })).toMatchObject({ ok: false, code: 'name' });
    expect(game.join({ name: '가'.repeat(LIMITS.nameMax + 1) })).toMatchObject({ ok: false, code: 'name' });
    expect(game.join({ name: '희승' })).toMatchObject({ ok: false, error: '이미 누가 쓰는 닉네임이에요' });
    expect(game.join({ name: 'ABC' })).toMatchObject({ ok: true });
    expect(game.join({ name: 'abc' })).toMatchObject({ ok: false, code: 'name' });
    expect(game.join({ name: '씨 발' })).toMatchObject({ ok: false, error: '다른 닉네임을 써 주세요' });
    expect(game.join({ name: '  공백   많은  ' })).toMatchObject({ ok: true, name: '공백 많은' });
  });

  it('열쇠(token)로 같은 사람으로 다시 들어온다', () => {
    const { game, join } = setup();
    const first = join('민수');
    const again = game.join({ token: first.token });
    expect(again).toMatchObject({ ok: true, playerId: first.playerId, name: '민수' });
    expect(game.join({ token: 'nope' })).toMatchObject({ ok: false, code: 'expired' });
    // 지난 열쇠 + 새 닉네임이면 새로 입장
    expect(game.join({ token: 'nope', name: '새사람' })).toMatchObject({ ok: true, name: '새사람' });
  });
});

describe('문제 진행', () => {
  it('문제 → 마감 → 정답 → 다음 문제 → 최종 → 질문 받기', () => {
    const { game, clock, join } = setup();
    const a = join('가');
    const b = join('나');
    expect(game.command({ type: 'next' })).toEqual({ ok: true });
    expect(game.phase).toBe('question');
    let pub = game.publicState(null);
    expect(pub.question).toMatchObject({ index: 0, text: '첫 문제', answer: null, explanation: null });
    expect(pub.deadline! - pub.openedAt!).toBe(10_000);

    clock.advance(2000);
    expect(game.answer(a.playerId, 0, 'O')).toEqual({ ok: true });
    expect(game.answer(a.playerId, 0, 'X')).toMatchObject({ ok: false, error: '이미 답을 골랐어요' });
    expect(game.answer(a.playerId, 1, 'X')).toMatchObject({ ok: false });
    expect(game.publicState(null).distribution).toBeNull(); // 마감 전에는 분포를 숨긴다
    expect(game.hostState(false).liveDistribution).toEqual({ O: 1, X: 0 }); // 진행자는 본다

    clock.advance(3000);
    expect(game.answer(b.playerId, 0, 'X')).toEqual({ ok: true });
    // 모두 답했으니 바로 마감
    expect(game.phase).toBe('locked');
    pub = game.publicState(null);
    expect(pub.distribution).toEqual({ O: 1, X: 1 });
    expect(pub.question?.answer).toBeNull();

    game.command({ type: 'next' });
    expect(game.phase).toBe('reveal');
    pub = game.publicState(null);
    expect(pub.question).toMatchObject({ answer: 'O', explanation: '하나' });
    expect(pub.survivors).toBe(1);
    expect(game.meState(a.playerId)).toMatchObject({ result: 'correct', correct: 1, scored: 1, alive: true });
    expect(game.meState(b.playerId)).toMatchObject({ result: 'wrong', correct: 0, alive: false });

    game.command({ type: 'next' });
    expect(game.publicState(null).question?.index).toBe(1);
    game.command({ type: 'next' }); // 마감
    game.command({ type: 'next' }); // 정답
    expect(game.meState(a.playerId)).toMatchObject({ result: 'missed', alive: false });
    game.command({ type: 'next' });
    game.command({ type: 'next' });
    game.command({ type: 'next' });
    expect(game.phase).toBe('reveal');
    game.command({ type: 'next' });
    expect(game.phase).toBe('final');
    expect(game.publicState(null).leaderboard?.[0]).toMatchObject({ rank: 1, name: '가', correct: 1 });
    expect(game.meState(a.playerId)?.rank).toBe(1);
    game.command({ type: 'next' });
    expect(game.phase).toBe('qa');
    expect(game.command({ type: 'next' })).toMatchObject({ ok: false });
  });

  it('시간이 지나면 저절로 마감하고, 늦은 답은 받지 않는다', () => {
    const { game, clock, join } = setup();
    const a = join('가');
    join('나');
    game.command({ type: 'next' });
    clock.advance(10_000 + LIMITS.answerGraceMs - 1);
    game.tick();
    expect(game.phase).toBe('question');
    // 마감 직후 여유 안에 온 답은 받되, 시간은 제한 시간으로 센다
    expect(game.answer(a.playerId, 0, 'O')).toEqual({ ok: true });
    clock.advance(2);
    game.tick();
    expect(game.phase).toBe('locked');
    expect(game.answer(a.playerId, 0, 'X')).toMatchObject({ ok: false });
  });

  it('+시간은 문제 중에만 되고 30초까지만 늘린다', () => {
    const { game, join } = setup();
    join('가');
    expect(game.command({ type: 'add-time', seconds: 5 })).toMatchObject({ ok: false });
    game.command({ type: 'next' });
    const before = game.deadline!;
    game.command({ type: 'add-time', seconds: 999 });
    expect(game.deadline! - before).toBe(LIMITS.addTimeMax * 1000);
  });

  it('맞힌 수가 같으면 빨리 답한 사람이 앞서고, 완전히 같으면 같은 등수', () => {
    const { game, clock, join } = setup();
    const fast = join('빠름');
    const slow = join('느림');
    const tieA = join('동점가');
    const tieB = join('동점나');
    game.command({ type: 'next' });
    clock.advance(1000);
    game.answer(fast.playerId, 0, 'O');
    game.answer(tieA.playerId, 0, 'O');
    game.answer(tieB.playerId, 0, 'O');
    clock.advance(4000);
    game.answer(slow.playerId, 0, 'O');
    game.command({ type: 'next' });
    game.command({ type: 'next' });
    const ranks = Object.fromEntries(game.hostState(false).players.map((p, i) => [p.name, i]));
    expect(ranks['느림']).toBe(3);
    game.command({ type: 'goto-qa' });
    const board = game.publicState(null).leaderboard!;
    const byName = Object.fromEntries(board.map((r) => [r.name, r.rank]));
    expect(byName['빠름']).toBe(1);
    expect(byName['동점가']).toBe(1);
    expect(byName['동점나']).toBe(1);
    expect(byName['느림']).toBe(4);
  });

  it('문제 중에 질문 받기로 넘어갔다 돌아오면 그 문제는 마감 상태', () => {
    const { game, join } = setup();
    join('가');
    game.command({ type: 'next' });
    expect(game.command({ type: 'goto-qa' })).toEqual({ ok: true });
    expect(game.phase).toBe('qa');
    game.command({ type: 'leave-qa' });
    expect(game.phase).toBe('locked');
  });

  it('처음부터 다시 하면 모두 지우고 판 번호가 바뀐다', () => {
    const { game, join } = setup();
    const a = join('가');
    const session = game.sessionId;
    game.command({ type: 'next' });
    game.command({ type: 'reset' });
    expect(game.phase).toBe('lobby');
    expect(game.sessionId).not.toBe(session);
    expect(game.join({ token: a.token })).toMatchObject({ ok: false, code: 'expired' });
    expect(game.publicState(null).players.total).toBe(0);
  });

  it('문제 다시 불러오기는 대기 중에만 된다', () => {
    const { game, quiz, join } = setup();
    join('가');
    expect(game.setQuiz(quiz)).toEqual({ ok: true });
    game.command({ type: 'next' });
    expect(game.setQuiz(quiz)).toMatchObject({ ok: false });
  });
});

describe('교차 검토 반영', () => {
  it('자동 마감과 진행 버튼이 겹치면 두 단계를 넘기지 않는다', () => {
    const { game, join } = setup();
    const a = join('가');
    expect(game.command({ type: 'next', expect: { phase: 'lobby', index: -1 } })).toEqual({ ok: true });
    // 진행자는 '문제' 화면을 보고 마감을 누르려는데, 그 사이 모두 답해서 저절로 마감됐다
    game.answer(a.playerId, 0, 'O');
    expect(game.phase).toBe('locked');
    expect(game.command({ type: 'next', expect: { phase: 'question', index: 0 } })).toMatchObject({ ok: false });
    expect(game.phase).toBe('locked'); // 정답이 저절로 공개되지 않는다
    expect(game.command({ type: 'next', expect: { phase: 'locked', index: 0 } })).toEqual({ ok: true });
    expect(game.phase).toBe('reveal');
    // 다른 문제 번호를 보고 누른 것도 막는다
    expect(game.command({ type: 'next', expect: { phase: 'reveal', index: 3 } })).toMatchObject({ ok: false });
  });

  it('안 고른 마지막 사람이 나가면 바로 마감한다', () => {
    const { game, join } = setup();
    const a = join('가');
    const b = join('나');
    game.command({ type: 'next' });
    game.answer(a.playerId, 0, 'O');
    expect(game.phase).toBe('question');
    game.setOnline(b.playerId, -1);
    expect(game.phase).toBe('locked');
  });

  it('모두 나가도(온라인 0명) 저절로 마감하지는 않는다', () => {
    const { game, join } = setup();
    const a = join('가');
    game.command({ type: 'next' });
    game.setOnline(a.playerId, -1);
    expect(game.phase).toBe('question');
  });

  it('진행자가 내보내면 질문은 숨기고 공감은 지우며 다시 쓸 수 없다', () => {
    const { game, clock, join } = setup();
    const a = join('가');
    const b = join('나');
    const c = join('다');
    game.ask(a.playerId, '내보낼 사람의 질문', false);
    clock.advance(LIMITS.qaIntervalMs);
    game.ask(b.playerId, '남을 사람의 질문', false);
    const keep = game.publicState(null).qa.items.find((q) => q.text === '남을 사람의 질문')!;
    game.like(a.playerId, keep.id);
    const gone = game.publicState(null).qa.items.find((q) => q.text === '내보낼 사람의 질문')!;
    game.command({ type: 'qa-select', id: gone.id });

    game.command({ type: 'next' });
    game.answer(b.playerId, 0, 'O');
    game.answer(c.playerId, 0, 'X');
    expect(game.phase).toBe('question'); // 가가 아직 안 골랐다
    expect(game.command({ type: 'kick', playerId: a.playerId })).toEqual({ ok: true });
    expect(game.phase).toBe('locked'); // 남은 사람은 모두 답했다
    const pub = game.publicState(null);
    expect(pub.qa.items.map((q) => q.text)).toEqual(['남을 사람의 질문']);
    expect(pub.qa.items[0].likes).toBe(0);
    expect(pub.qa.selectedId).toBeNull();
    expect(pub.players.total).toBe(2);
    expect(game.join({ token: a.token })).toMatchObject({ ok: false, code: 'expired' });
    expect(game.command({ type: 'kick', playerId: a.playerId })).toMatchObject({ ok: false });
  });

  it('질문이 많아도 최신 질문과 아직 답하지 않은 질문은 목록에 남는다', () => {
    const { game, clock, join } = setup();
    const people = Array.from({ length: 9 }, (_, i) => join(`사람${i}`));
    let n = 0;
    for (let round = 0; round < LIMITS.qaPerPlayer; round++) {
      for (const p of people) {
        expect(game.ask(p.playerId, `질문 ${n++}번이에요`, true)).toEqual({ ok: true });
        clock.advance(10);
      }
      clock.advance(LIMITS.qaIntervalMs);
    }
    expect(n).toBeGreaterThan(LIMITS.qaTopMax + LIMITS.qaNewestMax);
    const items = game.publicState(null).qa.items;
    expect(items.length).toBeLessThanOrEqual(LIMITS.qaTopMax + LIMITS.qaNewestMax + 1);
    expect(items.some((q) => q.text === `질문 ${n - 1}번이에요`)).toBe(true); // 가장 최근 질문
    // 앞쪽 질문을 많이 답변 완료해도, 아직 답하지 않은 질문이 여전히 들어 있다
    for (const q of game.hostState(false).qa.slice(-80)) game.command({ type: 'qa-answered', id: q.id, answered: true });
    const after = game.publicState(null).qa.items;
    expect(after.filter((q) => !q.answered).length).toBeGreaterThanOrEqual(LIMITS.qaTopMax);
  });
});

describe('질문 받기', () => {
  it('미리 질문을 받고, 금칙어는 검토로 돌리며, 공감은 한 번씩만', () => {
    const { game, clock, join } = setup();
    const a = join('가');
    const b = join('나');
    expect(game.ask(a.playerId, '데이터베이스는 어떻게 골라요?', true)).toEqual({ ok: true });
    expect(game.ask(a.playerId, '바로 또 질문', true)).toMatchObject({ ok: false, error: '잠시 뒤에 다시 보내 주세요' });
    clock.advance(LIMITS.qaIntervalMs);
    expect(game.ask(a.playerId, '데이터베이스는 어떻게 골라요?', true)).toMatchObject({ ok: false, error: '같은 질문을 이미 보냈어요' });
    expect(game.ask(a.playerId, '가', true)).toMatchObject({ ok: false });
    expect(game.ask(a.playerId, '가'.repeat(LIMITS.qaMax + 1), true)).toMatchObject({ ok: false });
    expect(game.ask(b.playerId, '이거 시발 뭐임', false)).toEqual({ ok: true });

    let pub = game.publicState(null);
    expect(pub.qa.total).toBe(1);
    const [visible] = pub.qa.items;
    expect(visible).toMatchObject({ author: null, likes: 0 });
    const host = game.hostState(false);
    expect(host.qa.find((q) => q.flagged)).toMatchObject({ status: 'held', name: '나' });
    expect(game.meState(b.playerId)?.myQa[0]).toMatchObject({ status: 'held' });

    expect(game.like(a.playerId, visible.id)).toMatchObject({ ok: false }); // 내 질문
    expect(game.like(b.playerId, visible.id)).toEqual({ ok: true });
    expect(game.publicState(null).qa.items[0].likes).toBe(1);
    expect(game.meState(b.playerId)?.liked).toEqual([visible.id]);
    game.like(b.playerId, visible.id); // 한 번 더 누르면 취소
    expect(game.publicState(null).qa.items[0].likes).toBe(0);

    // 승인하면 보인다
    const held = host.qa.find((q) => q.flagged)!;
    game.command({ type: 'qa-status', id: held.id, status: 'visible' });
    expect(game.publicState(null).qa.total).toBe(2);

    // 띄운 질문을 숨기거나 답변 완료하면 화면에서 내려간다
    game.command({ type: 'qa-select', id: visible.id });
    pub = game.publicState(null);
    expect(pub.qa.selectedId).toBe(visible.id);
    game.command({ type: 'qa-answered', id: visible.id, answered: true });
    expect(game.publicState(null).qa.selectedId).toBeNull();
    game.command({ type: 'qa-select', id: held.id });
    game.command({ type: 'qa-status', id: held.id, status: 'hidden' });
    expect(game.publicState(null).qa.selectedId).toBeNull();
    expect(game.command({ type: 'qa-select', id: held.id })).toMatchObject({ ok: false });
  });

  it('미리 받기를 끄면 퀴즈가 끝난 뒤에만 받고, 닫으면 받지 않는다', () => {
    const { game, join } = setup({ early: false });
    const a = join('가');
    expect(game.ask(a.playerId, '미리 하는 질문', true)).toMatchObject({ ok: false, error: '질문은 퀴즈가 끝나면 받아요' });
    game.command({ type: 'goto-qa' });
    expect(game.ask(a.playerId, '이제 하는 질문', true)).toEqual({ ok: true });
    game.command({ type: 'qa-open', open: false });
    expect(game.ask(a.playerId, '닫힌 뒤 질문', true)).toMatchObject({ ok: false, error: '지금은 질문을 받지 않아요' });
  });

  it('한 사람이 보낼 수 있는 질문 수에 한도가 있다', () => {
    const { game, clock, join } = setup();
    const a = join('가');
    for (let i = 0; i < LIMITS.qaPerPlayer; i++) {
      expect(game.ask(a.playerId, `질문 ${i}번`, true)).toEqual({ ok: true });
      clock.advance(LIMITS.qaIntervalMs);
    }
    expect(game.ask(a.playerId, '하나 더', true)).toMatchObject({ ok: false });
  });
});

describe('저장과 복구', () => {
  it('같은 문제 파일이면 진행 상태를 그대로 이어 간다', () => {
    const { game, clock, quiz, join } = setup();
    const a = join('가');
    game.ask(a.playerId, '저장되나요?', false);
    game.command({ type: 'next' });
    game.answer(a.playerId, 0, 'O');
    game.command({ type: 'next' });
    const snap = JSON.parse(JSON.stringify(game.snapshot()));
    const { game: back, note } = Game.restore(quiz, snap, clock.now);
    expect(note).toBeNull();
    expect(back.phase).toBe('reveal');
    expect(back.sessionId).toBe(game.sessionId);
    expect(back.join({ token: a.token })).toMatchObject({ ok: true, playerId: a.playerId });
    expect(back.meState(a.playerId)).toMatchObject({ correct: 1, result: 'correct' });
    expect(back.publicState(null).qa.items[0]).toMatchObject({ text: '저장되나요?', author: '가' });
  });

  it('문제 중에 꺼졌다 시간이 지나 켜지면 마감 상태로 연다', () => {
    const { game, clock, quiz, join } = setup();
    join('가');
    game.command({ type: 'next' });
    const snap = JSON.parse(JSON.stringify(game.snapshot()));
    clock.advance(60_000);
    expect(Game.restore(quiz, snap, clock.now).game.phase).toBe('locked');
  });

  it('문제 파일이 바뀌면 참가자는 두고 진행만 처음으로', () => {
    const { game, clock, join } = setup();
    const a = join('가');
    game.command({ type: 'next' });
    game.answer(a.playerId, 0, 'O');
    const snap = JSON.parse(JSON.stringify(game.snapshot()));
    const changed = parseQuiz({ title: '바뀐 퀴즈', questions: [{ text: '새 문제', answer: 'X' }] });
    const { game: back, note } = Game.restore(changed, snap, clock.now);
    expect(note).toContain('문제 파일이 바뀌어');
    expect(back.phase).toBe('lobby');
    expect(back.join({ token: a.token })).toMatchObject({ ok: true });
    back.setOnline(a.playerId, 1);
    back.command({ type: 'next' });
    expect(back.answer(a.playerId, 0, 'X')).toEqual({ ok: true });
  });

  it('깨진 저장 형식이면 새로 시작한다', () => {
    const { quiz, clock } = setup();
    const { game, note } = Game.restore(quiz, { version: 99 } as never, clock.now);
    expect(note).toBeTruthy();
    expect(game.phase).toBe('lobby');
  });
});

describe('문제 파일 검사', () => {
  it('잘못된 정답 표기를 알아듣기 쉽게 알려 준다', () => {
    expect(() => parseQuiz({ title: '퀴즈', questions: [{ text: '문제', answer: 'o' }] })).toThrow(/정답은 "O" 또는 "X"/);
    expect(() => parseQuiz({ title: '퀴즈', questions: [] })).toThrow(/문제가 하나 이상/);
  });
});
