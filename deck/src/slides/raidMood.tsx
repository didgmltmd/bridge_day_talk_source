// RAIDROOM · 인벤 민심 분석기: 인벤 제목으로 민심을 재고, 라방 전후로 어떻게 바뀌었는지 보여 준다.
// 수치와 출처는 raidMood.data.ts 에 있다.

import { motion } from 'motion/react';
import { asset } from '../config';
import type { SlideDef, SlideProps } from '../deck/types';
import { CountUp, EASE, Reveal } from '../ui/motion';
import { Body, Credit, Step, Title } from './kit';
import { MOOD_COMPARE, MOOD_DAILY, MOOD_LIVES, MOOD_TITLES } from './raidMood.data';

const MOOD_SHOT = 'raid/mood-top.webp';

function Tool() {
  return (
    <Body className="grid grid-cols-[0.9fr_1.25fr] items-center gap-[5rem]">
      <div>
        <Reveal className="text-[1.8rem] font-bold text-accent">RAIDROOM 속 작은 기능</Reveal>
        <div className="mt-[1.6rem]">
          <Title text="인벤 글 제목으로 *민심*을 쟀습니다" className="text-[4.8rem]" delay={0.25} />
        </div>
        <Step on delay={0.8} className="mt-[4rem]">
          <p className="text-[7rem] leading-none font-extrabold tracking-[-0.04em]">
            <CountUp to={MOOD_TITLES} delay={0.9} duration={1.6} />
            <span className="ml-[0.6rem] text-[2.6rem] font-bold text-sub">개</span>
          </p>
          <p className="mt-[1.4rem] text-[1.9rem] leading-[1.5] font-semibold text-sub">
            20분마다 모은 자유게시판 제목을
            <br />
            AI가 부정 · 중립 · 긍정으로 나눴어요
          </p>
        </Step>
      </div>
      <Step on delay={0.4} y={40}>
        <div className="overflow-hidden rounded-[1.6rem] bg-[#0d1424] shadow-[0_3rem_6rem_-1.5rem_rgb(0_0_0/0.7)] ring-1 ring-white/10">
          <img src={asset(MOOD_SHOT)} alt="RAIDROOM 인벤 민심 분석 화면" draggable={false} className="block w-full" />
        </div>
      </Step>
      <Credit>인벤 로스트아크 자유게시판 제목만 수집 · 2026.10.26 ~ 11.10</Credit>
    </Body>
  );
}

/* ---------------- 라방 전후 그래프 ---------------- */

const W = 1000;
const H = 380;
const PAD = 24;
const Y_MAX = 45;
const Y_TICKS = [0, 20, 40];
const X_LABELS = ['10/26', '10/29', '11/1', '11/6', '11/9'];

const xAt = (i: number) => PAD + (i * (W - PAD * 2)) / (MOOD_DAILY.length - 1);
const yAt = (v: number) => H - (v / Y_MAX) * H;
const indexOf = (day: string) => MOOD_DAILY.findIndex((d) => d.day === day);
const pathOf = (from: number, to: number) =>
  MOOD_DAILY.slice(from, to + 1)
    .map((d, k) => `${k === 0 ? 'M' : 'L'}${xAt(from + k).toFixed(1)},${yAt(d.neg).toFixed(1)}`)
    .join(' ');

const LINE = pathOf(0, MOOD_DAILY.length - 1);
const AFTER_FROM = indexOf('11/6');
const AFTER = pathOf(AFTER_FROM, MOOD_DAILY.length - 1);
const pct = (v: number) => `${Math.round(v)}%`;

function MoodChart({ step }: SlideProps) {
  return (
    <div className="pt-[4.6rem] pb-[3.4rem] pl-[5rem]">
      <div className="relative" style={{ aspectRatio: `${W} / ${H}` }}>
        {/* 눈금 글자(SVG 글자는 크기 검사가 어긋나서 HTML로 얹는다) */}
        {Y_TICKS.map((t) => (
          <span
            key={t}
            className="absolute right-[calc(100%+1.2rem)] -translate-y-1/2 text-[1.4rem] font-semibold text-faint tabular-nums"
            style={{ top: `${(yAt(t) / H) * 100}%` }}
          >
            {t}%
          </span>
        ))}
        {X_LABELS.map((day) => (
          <span
            key={day}
            className="absolute top-[calc(100%+1rem)] -translate-x-1/2 text-[1.4rem] font-semibold text-faint tabular-nums"
            style={{ left: `${(xAt(indexOf(day)) / W) * 100}%` }}
          >
            {day}
          </span>
        ))}

        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {Y_TICKS.map((t) => (
            <line key={t} x1={0} x2={W} y1={yAt(t)} y2={yAt(t)} stroke="rgb(255 255 255 / 0.08)" strokeWidth={1.5} />
          ))}

          {/* 라방 세로선 */}
          {MOOD_LIVES.map((live, k) => {
            const x = xAt(indexOf(live.day));
            return (
              <motion.line
                key={live.day}
                x1={x}
                x2={x}
                y1={-14}
                y2={H}
                stroke="var(--accent)"
                strokeWidth={2.5}
                strokeDasharray="7 7"
                initial={{ opacity: 0, pathLength: 0 }}
                animate={step >= 1 ? { opacity: 1, pathLength: 1 } : { opacity: 0, pathLength: 0 }}
                transition={{ duration: 0.7, ease: EASE, delay: step >= 1 ? k * 0.35 : 0 }}
              />
            );
          })}

          {/* 하루 부정 비율 선 */}
          <motion.path
            d={LINE}
            fill="none"
            stroke="var(--color-x)"
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.8, ease: EASE, delay: 0.5 }}
          />
          {/* 8주년 라방 뒤 구간: 마지막 동작에서 초록으로 덮는다 */}
          <motion.path
            d={AFTER}
            fill="none"
            stroke="var(--color-ok)"
            strokeWidth={5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={step >= 2 ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: step >= 2 ? 0.2 : 0 }}
          />
          {MOOD_DAILY.map((d, i) => (
            <motion.circle
              key={d.day}
              cx={xAt(i)}
              cy={yAt(d.neg)}
              r={6.5}
              stroke="var(--color-bg)"
              strokeWidth={3}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1, fill: step >= 2 && i >= AFTER_FROM ? 'var(--color-ok)' : 'var(--color-x)' }}
              transition={{ duration: 0.4, ease: EASE, delay: step >= 2 ? 0.2 : 0.5 + (i / MOOD_DAILY.length) * 1.6 }}
              style={{ transformOrigin: `${xAt(i)}px ${yAt(d.neg)}px` }}
            />
          ))}
        </svg>

        {/* 라방 꼬리표 */}
        {MOOD_LIVES.map((live, k) => (
          <motion.span
            key={live.day}
            className="absolute bottom-[calc(100%+1.2rem)] -translate-x-1/2 rounded-full bg-accent/15 px-[1.2rem] py-[0.45rem] text-[1.5rem] font-bold whitespace-nowrap text-accent ring-1 ring-accent/35"
            style={{ left: `${(xAt(indexOf(live.day)) / W) * 100}%` }}
            initial={{ opacity: 0, y: 10 }}
            animate={step >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.6, ease: EASE, delay: step >= 1 ? 0.3 + k * 0.35 : 0 }}
          >
            {live.day} {live.name}
          </motion.span>
        ))}
      </div>
    </div>
  );
}

function Live({ step }: SlideProps) {
  const { anniversary, roigwaen } = MOOD_COMPARE;
  return (
    <Body className="flex flex-col">
      <Title text="라방이 끝나면, *민심*부터 확인했습니다" className="text-[4.6rem]" />
      <Reveal delay={0.4} className="mt-[1rem] text-[1.8rem] font-semibold text-sub">
        인벤 자유게시판 · 하루 동안 올라온 글 중 <span className="text-ink">부정 글 비율</span>
      </Reveal>
      <div className="mt-[1.6rem] grid grid-cols-[1fr_25rem] items-center gap-[4.5rem]">
        <MoodChart step={step} />
        <Step on={step >= 2} delay={0.5}>
          <p className="text-[1.6rem] font-bold text-sub">8주년 라방 앞뒤 3일</p>
          <p className="mt-[1.4rem] text-[3rem] leading-none font-bold text-sub tabular-nums">{pct(anniversary.before)} →</p>
          <p className="mt-[0.8rem] text-[9rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums">
            {Math.round(anniversary.after)}
            <span className="ml-[0.4rem] text-[3.4rem] font-bold text-sub">%</span>
          </p>
          <p className="mt-[1.4rem] text-[1.9rem] font-bold">부정 글이 절반으로</p>
          <p className="mt-[2.6rem] text-[1.5rem] leading-[1.5] font-semibold text-faint">
            로이괜 라방 땐 {pct(roigwaen.before)} → {pct(roigwaen.after)}
            <br />
            거의 그대로였어요
          </p>
        </Step>
      </div>
    </Body>
  );
}

export const RAID_MOOD: SlideDef[] = [
  {
    id: 'game-mood-tool',
    section: 'game',
    title: 'RAIDROOM · 인벤 민심 분석기',
    stage: 'find',
    steps: 1,
    images: [asset(MOOD_SHOT)],
    notes: 'RAIDROOM에는 공대 일정 말고 작은 기능이 하나 더 있었어요. 인벤 로스트아크 자유게시판 새 글 제목을 20분마다 모아서, AI가 부정·중립·긍정으로 나눴어요. 10월 26일부터 11월 10일까지 제목만 5만 3천 개쯤 모였어요.\n(근거: RAIDROOM DB inven_posts 53,387개, 본문은 모으지 않음)',
    Component: Tool,
  },
  {
    id: 'game-mood-live',
    section: 'game',
    title: 'RAIDROOM · 라방 전후 민심',
    stage: 'find',
    steps: 3,
    notes: '저는 로아 라방이 끝나면 인벤 민심부터 봤어요. 빨간 선이 하루 동안 올라온 글 중 부정 글 비율이에요.\n(넘기며) 10월 29일 "로이괜" 방송에서 디렉터 사임이 발표됐는데, 앞뒤 3일 부정 비율은 29%에서 28%, 거의 그대로였어요. 그리고 11월 6일 8주년 라방.\n(넘기며) 새 디렉터가 골드 획득 캐릭터 제한 완화 같은 걸 발표하자 25%에서 13%로 절반이 됐어요. 그날 저녁 7시 한 시간에만 글이 941개, 평소 같은 시간의 9배 가까이 올라왔어요.\n(근거: inven_posts 라방 날을 뺀 앞뒤 3일 합산 부정 비율 / 날짜: 인벤 기사 322753, Inven Global 28281)',
    Component: Live,
  },
];
