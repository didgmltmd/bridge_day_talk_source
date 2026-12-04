import { motion } from 'motion/react';
import { CONFIG } from '../config';
import { Roadmap } from '../deck/Roadmap';
import { ROAD, STAGES } from '../deck/sections';
import type { SlideDef, SlideProps } from '../deck/types';
import { EASE, Reveal, TypeLines, Words } from '../ui/motion';
import { Body, Title } from './kit';

/** 1. 표지: "개발자가 아니라" → 다음 동작에 "해결사다"가 떠오르고 밑줄이 그어진다 */
function Cover({ step }: SlideProps) {
  return (
    <div className="absolute inset-0 flex flex-col justify-center px-[10rem]">
      <Reveal delay={0.1} className="flex items-center gap-[1.2rem] text-[1.9rem] font-bold text-sub">
        <span className="h-[0.9rem] w-[0.9rem] rounded-full bg-accent" />
        {CONFIG.event} · {CONFIG.slot}
      </Reveal>
      <h1 className="mt-[3rem] text-[11.5rem] leading-[1.04] font-extrabold tracking-[-0.045em]">
        <span className="block">
          <Words text="개발자가 아니라" delay={0.3} />
        </span>
        <span className="relative inline-block pb-[1.6rem]">
          <Words text="해결사다" show={step >= 1} wordClassName="ink-accent" />
          <svg className="absolute bottom-0 left-0 h-[2.4rem] w-full overflow-visible" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true">
            <motion.path
              d="M4 16 C 90 4, 210 4, 396 14"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="5"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={step >= 1 ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: step >= 1 ? 0.55 : 0 }}
            />
          </svg>
        </span>
      </h1>
      <Reveal show={step >= 1} delay={0.75} className="mt-[4rem] text-[2.2rem] font-semibold text-sub">
        {CONFIG.dept} {CONFIG.presenter}
      </Reveal>
    </div>
  );
}

const PROMPT = '공대 6명 일정 보고 이번 주 파티 짜 줘';
const CODE = ['function makeParties(members, raids) {', '  const slots = groupByFreeTime(members);', '  return fillSupportLast(slots, raids);', '}'];

/** 2. 요즘 코드는 AI와 함께 쓴다 → 그럼 개발자는? → 해결사의 4단계 */
function Question({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <div className="grid flex-1 grid-cols-[1.05fr_1fr] items-center gap-[6rem]">
        <div>
          <Title text="요즘 코드는 *AI와 함께* 씁니다" className="text-[5.6rem]" />
          <Reveal show={step >= 1} className="mt-[3.2rem]">
            <p className="text-[4.2rem] leading-[1.2] font-extrabold tracking-[-0.03em] text-sub">
              그럼 개발자는
              <br />
              <span className="text-ink">무엇을 할까요?</span>
            </p>
          </Reveal>
        </div>
        <motion.div
          className="rounded-[2rem] bg-surface p-[2.4rem] ring-1 ring-white/5"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: step >= 2 ? 0.35 : 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
        >
          <div className="flex items-center gap-[0.6rem]">
            <span className="h-[0.8rem] w-[0.8rem] rounded-full bg-[#ff5f57]" />
            <span className="h-[0.8rem] w-[0.8rem] rounded-full bg-[#febc2e]" />
            <span className="h-[0.8rem] w-[0.8rem] rounded-full bg-[#28c840]" />
            <span className="ml-[1rem] text-[1.2rem] font-semibold text-faint">AI 코딩 도구</span>
          </div>
          <div className="mt-[1.8rem] min-h-[19rem] font-mono text-[1.7rem] leading-[1.8]">
            <TypeLines
              lines={[PROMPT, ...CODE]}
              play
              render={(line, i, typing) =>
                i === 0 ? (
                  <p className="mb-[1rem] rounded-[1rem] bg-accent/15 px-[1.2rem] py-[0.6rem] font-sans text-[1.7rem] font-bold text-accent">
                    {line}
                    {typing && <Caret />}
                  </p>
                ) : (
                  <p className="whitespace-pre text-ink/90">
                    {line}
                    {typing && <Caret />}
                  </p>
                )
              }
            />
          </div>
        </motion.div>
      </div>
      <div className="mt-[3rem] grid grid-cols-4 gap-[1.6rem]">
        {STAGES.map((s, i) => (
          <motion.div
            key={s.id}
            className="rounded-[1.6rem] bg-surface px-[2rem] py-[1.6rem] ring-1 ring-accent/25"
            initial={{ opacity: 0, y: 30 }}
            animate={step >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.6, ease: EASE, delay: step >= 2 ? 0.1 + i * 0.16 : 0 }}
          >
            {/* 4단계 띠의 이름표와 굵기를 맞춰 둔다(layoutId로 옮겨 갈 때 글자 비율이 틀어지지 않게) */}
            <motion.span layoutId={`rail-${s.id}`} className="inline-block text-[1.6rem] font-bold text-accent">
              {s.label}
            </motion.span>
            <p className="mt-[0.4rem] text-[2.4rem] font-extrabold tracking-[-0.02em]">{s.verb}</p>
          </motion.div>
        ))}
      </div>
    </Body>
  );
}

function Caret() {
  return (
    <motion.span
      className="ml-[0.15rem] inline-block h-[1.4em] w-[0.12em] translate-y-[0.2em] bg-current"
      animate={{ opacity: [1, 0, 1] }}
      transition={{ duration: 0.9, repeat: Infinity }}
    />
  );
}

/** 3. 로드맵: 나 → 학교 → 기업 → 내 서비스 */
function Road({ step }: SlideProps) {
  return (
    <Body className="flex flex-col items-center justify-center gap-[7rem]">
      <div className="text-center">
        <Title text="문제의 크기만 달라졌고, *방법은 같았습니다*" className="text-[5rem]" />
        <Reveal delay={0.6} className="mt-[1.6rem] text-[2rem] font-semibold text-sub">
          오늘은 {['', '한', '두', '세', '네', '다섯'][ROAD.length]} 곳에서 만난 문제를 이야기할게요
        </Reveal>
      </div>
      <Roadmap current={-1} size="full" show={step >= 0} />
    </Body>
  );
}

export const INTRO: SlideDef[] = [
  {
    id: 'cover',
    section: 'intro',
    steps: 2,
    rail: 'none',
    notes:
      '안녕하세요, AI소프트웨어학과 양희승입니다.\n(넘기며) 오늘 제목은 "개발자가 아니라 해결사다"예요. 제가 만든 것들을 이 말 하나로 묶어 보려고 해요.',
    Component: Cover,
  },
  {
    id: 'question',
    section: 'intro',
    steps: 3,
    rail: 'none',
    notes:
      '요즘은 코드를 AI와 함께 씁니다. 저도 대부분 AI 코딩 도구와 같이 만들었어요.\n(넘기며) 그럼 개발자는 무엇을 할까요?\n(넘기며) 저는 이 네 가지라고 생각해요. 문제를 찾고, 다시 정의하고, 해결하고, 써 보며 고친다. 오늘 이야기는 전부 이 네 단계로 보시면 돼요.',
    Component: Question,
  },
  {
    id: 'road',
    section: 'intro',
    title: '오늘 이야기',
    steps: 1,
    rail: 'plain',
    notes: '나 → 학교 → 기업 → 내 서비스. 문제의 크기는 점점 커지지만, 방법은 같았어요. 아래 네 단계가 계속 따라다닐 거예요.',
    Component: Road,
  },
];
