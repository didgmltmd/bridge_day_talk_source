import { motion } from 'motion/react';
import { CONFIG } from '../config';
import type { SlideDef, SlideProps } from '../deck/types';
import { EASE, Reveal } from '../ui/motion';
import { Qr } from '../ui/Qr';
import { Body, Step, Title } from './kit';

const ADVICE = [
  { t: '불편을 적어 두세요', s: '게임, 축제, 수업에서 겪는 불편이 첫 주제가 됩니다' },
  { t: '현장에 서 보고, 써 보고, 고치세요', s: '쓰는 사람이 다음에 할 일을 알려 줍니다' },
  { t: 'AI는 만들기를 빠르게 해 줍니다', s: '무엇이 문제이고 맞게 됐는지는 여러분이 정합니다' },
];

function Advice({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <Title text="신입생 여러분께, *세 가지*" className="text-[5rem]" />
      <ol className="mt-[3.6rem] flex flex-col gap-[1.8rem]">
        {ADVICE.map((a, i) => (
          <Step key={a.t} on={step >= i} className="flex items-baseline gap-[2.6rem] rounded-[2rem] bg-surface px-[3rem] py-[2.4rem] ring-1 ring-white/5">
            <span className="text-[3.6rem] leading-none font-extrabold text-accent tabular-nums">{i + 1}</span>
            <div>
              <p className="text-[3.4rem] leading-tight font-extrabold tracking-[-0.025em]">{a.t}</p>
              <p className="mt-[0.6rem] text-[1.9rem] font-semibold text-sub">{a.s}</p>
            </div>
          </Step>
        ))}
      </ol>
    </Body>
  );
}

function Quiz({ step }: SlideProps) {
  const url = CONFIG.quiz.joinUrl;
  return (
    <Body className="grid grid-cols-[1.2fr_1fr] items-center gap-[6rem]">
      <div>
        <div className="flex items-center gap-[2.4rem]">
          <svg viewBox="0 0 100 100" className="h-[12rem] w-[12rem]" aria-hidden="true">
            <motion.circle
              cx="50"
              cy="50"
              r="34"
              fill="none"
              stroke="var(--color-o)"
              strokeWidth="12"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.3 }}
            />
          </svg>
          <svg viewBox="0 0 100 100" className="h-[12rem] w-[12rem]" aria-hidden="true">
            <motion.path
              d="M24 24 L76 76"
              stroke="var(--color-x)"
              strokeWidth="12"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: EASE, delay: 0.9 }}
            />
            <motion.path
              d="M76 24 L24 76"
              stroke="var(--color-x)"
              strokeWidth="12"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: EASE, delay: 1.25 }}
            />
          </svg>
        </div>
        <div className="mt-[3rem]">
          <Title text="방금 들은 이야기로, *OX 퀴즈!*" className="text-[5.6rem]" delay={0.4} />
        </div>
        <Reveal delay={1.2} className="mt-[2rem] text-[2.2rem] font-semibold text-sub">
          많이, 빨리 맞힐수록 순위가 올라가요. 끝나면 질문도 받아요
        </Reveal>
      </div>
      {url && (
        <Step on={step >= 1} className="flex flex-col items-center">
          <div className="rounded-[2.4rem] bg-white p-[2rem] shadow-[0_2rem_6rem_rgb(0_0_0/0.45)]">
            <Qr value={url} className="h-[30rem] w-[30rem]" />
          </div>
          <p className="mt-[2rem] text-[2.2rem] font-extrabold">{url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</p>
          <p className="mt-[0.6rem] text-[1.6rem] font-semibold text-sub">폰으로 찍고 닉네임을 정해 주세요</p>
        </Step>
      )}
    </Body>
  );
}

export const CLOSING: SlideDef[] = [
  {
    id: 'advice',
    section: 'closing',
    title: '신입생에게',
    rail: 'all',
    steps: 3,
    notes:
      '마지막으로 세 가지만요. 불편을 적어 두세요. 게임, 축제, 수업에서 겪는 불편이 첫 주제가 돼요.\n(넘기며) 현장에 서 보고, 써 보고, 고치세요. 쓰는 사람이 다음 할 일을 알려 줘요.\n(넘기며) AI는 만들기를 빠르게 해 주지만, 무엇이 문제이고 맞게 됐는지는 여러분이 정하는 거예요.',
    Component: Advice,
  },
  {
    id: 'quiz',
    section: 'closing',
    title: 'OX 퀴즈',
    rail: 'none',
    steps: CONFIG.quiz.enabled ? 2 : 1, // 공개본(퀴즈 없음)은 QR 없이 한 번에
    notes:
      '이제 방금 들은 이야기로 OX 퀴즈를 해 볼게요.\n(넘기며) 폰으로 QR을 찍고 닉네임을 정해 주세요. 사람이 다 들어오면 한 번 더 넘겨서 퀴즈 화면으로 갑니다.\n(무대 화면에서) 퀴즈가 끝나면 그대로 질문을 받아요.',
    Component: Quiz,
  },
];
