import { motion } from 'motion/react';
import { EASE, EASE_INOUT, Reveal, Words } from '../ui/motion';
import { SectionBadge } from './Chrome';
import { ROAD, SECTIONS } from './sections';
import type { SectionId } from './types';

const PROJECT: Record<string, string> = {
  game: '게임',
  festival: '축제 키오스크',
  petro: '석유한잔',
  geul: '글자리',
};

/**
 * 나 → 학교 → 기업 → 내 서비스 로드맵.
 * current: 지금 구간(0~3), -1이면 처음 그리는 여는 말.
 * 구간 첫 장마다 앞 구간 점에서 지금 점까지 선이 이어지며 시작한다.
 */
export function Roadmap({ current, size, show = true }: { current: number; size: 'full' | 'mini'; show?: boolean }) {
  const full = size === 'full';
  const dot = full ? 4.6 : 2.6; // rem
  const from = current <= 0 ? 0 : (current - 1) / (ROAD.length - 1);
  const to = current < 0 ? 1 : current / (ROAD.length - 1);
  return (
    <div className={`relative ${full ? 'w-[90rem]' : 'w-[66rem]'}`}>
      <div className="absolute rounded-full bg-white/10" style={{ left: `${dot / 2}rem`, right: `${dot / 2}rem`, top: `${dot / 2 - 0.2}rem`, height: '0.4rem' }} />
      <motion.div
        className="absolute origin-left rounded-full"
        style={{
          left: `${dot / 2}rem`,
          right: `${dot / 2}rem`,
          top: `${dot / 2 - 0.2}rem`,
          height: '0.4rem',
          background: current < 0 ? `linear-gradient(90deg, ${ROAD.map((id) => SECTIONS[id].accent).join(', ')})` : 'var(--accent)',
        }}
        initial={{ scaleX: from }}
        animate={{ scaleX: show ? to : from }}
        transition={{ duration: current < 0 ? 1.6 : 1.1, delay: current < 0 ? 0.2 : 0.35, ease: EASE_INOUT }}
      />
      <div className="relative flex justify-between">
        {ROAD.map((id, i) => {
          const state = current < 0 ? 'intro' : i < current ? 'done' : i === current ? 'now' : 'todo';
          const color = current < 0 ? SECTIONS[id].accent : undefined;
          return (
            <div key={id} className="flex flex-col items-center" style={{ width: `${dot}rem` }}>
              <motion.div
                className="relative flex items-center justify-center rounded-full"
                style={{ width: `${dot}rem`, height: `${dot}rem` }}
                initial={current < 0 ? { scale: 0, opacity: 0 } : false}
                animate={current < 0 ? { scale: show ? 1 : 0, opacity: show ? 1 : 0 } : undefined}
                transition={{ duration: 0.6, ease: EASE, delay: current < 0 ? 0.25 + i * 0.38 : 0 }}
              >
                <span
                  className={`absolute inset-0 rounded-full transition-colors duration-700 ${
                    state === 'now' || state === 'done' ? 'bg-accent' : state === 'intro' ? '' : 'bg-raised ring-1 ring-line'
                  }`}
                  style={color ? { background: color } : undefined}
                />
                {state === 'now' && (
                  <motion.span
                    className="absolute -inset-[0.7rem] rounded-full ring-2 ring-accent/50"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 1.2, duration: 0.6, ease: EASE }}
                  />
                )}
              </motion.div>
              <div className={`mt-[1.2rem] text-center whitespace-nowrap ${full ? '' : 'text-[1.35rem]'}`}>
                <motion.p
                  className={`font-extrabold ${full ? 'text-[2.4rem]' : ''} ${state === 'todo' ? 'text-faint' : 'text-ink'}`}
                  initial={current < 0 ? { opacity: 0, y: 12 } : false}
                  animate={current < 0 ? { opacity: show ? 1 : 0, y: show ? 0 : 12 } : undefined}
                  transition={{ duration: 0.5, delay: current < 0 ? 0.45 + i * 0.38 : 0 }}
                >
                  {SECTIONS[id].node}
                </motion.p>
                <motion.p
                  className={`font-semibold ${full ? 'mt-[0.4rem] text-[1.6rem]' : 'text-[1.2rem]'} ${state === 'todo' ? 'text-faint' : 'text-sub'}`}
                  initial={current < 0 ? { opacity: 0 } : false}
                  animate={current < 0 ? { opacity: show ? 1 : 0 } : undefined}
                  transition={{ duration: 0.5, delay: current < 0 ? 0.6 + i * 0.38 : 0 }}
                >
                  {PROJECT[id]}
                </motion.p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 구간 첫 장: 위에 로드맵이 이어지고, 큰 꼬리표와 제목이 떠오른다 */
export function Opener({ section, title, sub }: { section: SectionId; title: string; sub?: string }) {
  const i = ROAD.indexOf(section);
  return (
    <div className="absolute inset-0 flex flex-col justify-between px-[10rem] pt-[7.5rem] pb-[11rem]">
      <Roadmap current={i} size="mini" />
      <div>
        <SectionBadge section={section} size="lg" />
        <h1 className="mt-[2.6rem] text-[8.4rem] leading-[1.1] font-extrabold tracking-[-0.035em]">
          <Words text={title} delay={0.55} />
        </h1>
        {sub && (
          <Reveal delay={1.15} className="mt-[2.2rem] text-[2.4rem] font-medium text-sub">
            {sub}
          </Reveal>
        )}
      </div>
    </div>
  );
}
