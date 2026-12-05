// RAIDROOM · 인벤 민심 분석기: 인벤 제목으로 민심을 재고, 커뮤니티가 끓는 날이 숫자로 보인다는 것을 보여 준다.
// 수치와 출처는 raidMood.data.ts 에 있다.

import { motion } from 'motion/react';
import { asset } from '../config';
import type { SlideDef, SlideProps } from '../deck/types';
import { CountUp, EASE, Reveal } from '../ui/motion';
import { Body, Credit, Step, Title } from './kit';
import { MOOD_DAILY, MOOD_LIVES, MOOD_SPIKE, MOOD_TITLES } from './raidMood.data';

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
const SPIKE_AT = indexOf(MOOD_SPIKE.day);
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
          {/* 가장 크게 끓은 날: 마지막 동작에서 점을 키우고 고리를 두른다 */}
          <motion.circle
            cx={xAt(SPIKE_AT)}
            cy={yAt(MOOD_DAILY[SPIKE_AT].neg)}
            r={22}
            fill="none"
            stroke="var(--color-x)"
            strokeWidth={3}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={step >= 2 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.6, ease: EASE, delay: step >= 2 ? 0.2 : 0 }}
            style={{ transformOrigin: `${xAt(SPIKE_AT)}px ${yAt(MOOD_DAILY[SPIKE_AT].neg)}px` }}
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
              fill="var(--color-x)"
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: EASE, delay: 0.5 + (i / MOOD_DAILY.length) * 1.6 }}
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
  return (
    <Body className="flex flex-col">
      <Title text="커뮤니티가 *끓는 날*이, 숫자로 보였습니다" className="text-[4.6rem]" />
      <Reveal delay={0.4} className="mt-[1rem] text-[1.8rem] font-semibold text-sub">
        인벤 자유게시판 · 하루 동안 올라온 글 중 <span className="text-ink">부정 글 비율</span>
      </Reveal>
      <div className="mt-[1.6rem] grid grid-cols-[1fr_25rem] items-center gap-[4.5rem]">
        <MoodChart step={step} />
        <Step on={step >= 2} delay={0.5}>
          <p className="text-[1.6rem] font-bold text-sub">{MOOD_SPIKE.day} · 로이괜 하루 전</p>
          <p className="mt-[1.4rem] text-[3rem] leading-none font-bold text-sub tabular-nums">{pct(MOOD_SPIKE.before)} →</p>
          <p className="mt-[0.8rem] text-[9rem] leading-none font-extrabold tracking-[-0.04em] text-x tabular-nums">
            {Math.round(MOOD_SPIKE.after)}
            <span className="ml-[0.4rem] text-[3.4rem] font-bold text-sub">%</span>
          </p>
          <p className="mt-[1.4rem] text-[1.9rem] font-bold">하루 만에 부정 글이 두 배 가까이</p>
          <p className="mt-[2.6rem] text-[1.5rem] leading-[1.5] font-semibold text-faint">
            추천 10개 넘은 인기글은
            <br />
            {pct(MOOD_SPIKE.popular)}가 부정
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
    title: 'RAIDROOM · 끓는 날의 민심',
    stage: 'find',
    steps: 3,
    notes: '저는 로아 라방 전후로 인벤 민심을 보곤 했어요. 빨간 선이 하루 동안 올라온 글 중 부정 글 비율이에요.\n(넘기며) 점선이 라방이에요. 10월 29일 로이괜, 11월 6일 8주년 라방.\n(넘기며) 가장 크게 끓은 날은 로이괜 하루 전인 10월 28일이었어요. 하루 만에 부정 글이 23%에서 40%로, 추천 10개 넘은 인기글은 절반 넘게 부정이었어요. "로이괜에서 절대 언급 안 할 패치들 모음" 같은 글이 맨 위에 있었어요. 커뮤니티 분위기가 숫자로 보이니까, 무엇이 문제인지도 같이 보였어요.\n(근거: RAIDROOM DB inven_posts 일별 집계, 제목만 보는 지표 / 로이괜 날짜: 인벤 기사 322753)',
    Component: Live,
  },
];
