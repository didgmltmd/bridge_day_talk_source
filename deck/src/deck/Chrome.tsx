import { AnimatePresence, motion } from 'motion/react';
import { EASE } from '../ui/motion';
import { useDeck } from './DeckContext';
import { SECTIONS, STAGES } from './sections';
import type { SectionId, Stage } from './types';

const BADGE_SPRING = { type: 'spring', stiffness: 240, damping: 30 } as const;

/**
 * 구간 표시 꼬리표. 구간 첫 장에서는 크게, 그 뒤 장에서는 왼쪽 위 머리글에 작게 뜬다.
 * 같은 layoutId라 첫 장의 큰 꼬리표가 머리글 자리로 줄어들며 옮겨 간다.
 * 안쪽 글자에도 layout을 줘야 상자 비율이 바뀌는 동안 글자가 찌그러지지 않는다.
 */
export function SectionBadge({ section, size }: { section: SectionId; size: 'lg' | 'sm' }) {
  const m = SECTIONS[section];
  const big = size === 'lg';
  return (
    <motion.div
      layoutId={`badge-${section}`}
      transition={BADGE_SPRING}
      className={`inline-flex items-center rounded-full bg-accent/10 ring-1 ring-accent/40 ${big ? 'gap-[1rem] px-[1.7rem] py-[0.75rem]' : 'gap-[0.6rem] px-[1.05rem] py-[0.4rem]'}`}
    >
      {m.no && (
        <motion.span layout transition={BADGE_SPRING} className={`font-extrabold text-accent tabular-nums ${big ? 'text-[1.9rem]' : 'text-[1.2rem]'}`}>
          {m.no}
        </motion.span>
      )}
      <motion.span layout transition={BADGE_SPRING} className={`font-bold ${big ? 'text-[1.9rem]' : 'text-[1.2rem]'}`}>
        {m.node ? `${m.node} · ${m.label}` : m.label}
      </motion.span>
    </motion.div>
  );
}

/** 해결사의 4단계 띠. 지금 이야기가 어느 단계인지 표시가 미끄러져 옮겨 간다 */
export function Rail({ mode, active }: { mode: 'stage' | 'all' | 'plain' | 'none'; active?: Stage }) {
  return (
    <AnimatePresence>
      {mode !== 'none' && (
        <motion.div
          key="rail"
          data-chrome="4단계 띠"
          className="absolute bottom-[3.4rem] left-[10rem] z-20 flex items-center rounded-full bg-surface p-[0.4rem] ring-1 ring-white/5"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          transition={{ duration: 0.5, ease: EASE }}
        >
          {STAGES.map((s, i) => {
            const on = mode === 'all' || active === s.id;
            return (
              <div key={s.id} className="flex items-center">
                <div className="relative flex h-[3rem] items-center px-[1.35rem]">
                  {on && mode === 'stage' && (
                    <motion.span
                      layoutId="rail-active"
                      className="absolute inset-0 rounded-full bg-accent/20 ring-1 ring-accent/60"
                      transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                    />
                  )}
                  {on && mode === 'all' && (
                    <motion.span
                      className="absolute inset-0 rounded-full bg-accent/15 ring-1 ring-accent/40"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.15 + i * 0.14, duration: 0.45, ease: EASE }}
                    />
                  )}
                  <motion.span
                    layoutId={`rail-${s.id}`}
                    className={`relative text-[1.3rem] font-bold transition-colors duration-300 ${on ? 'text-ink' : 'text-faint'}`}
                  >
                    {s.label}
                  </motion.span>
                </div>
                {i < STAGES.length - 1 && (
                  <span data-fine-print className="px-[0.15rem] text-[1.1rem] text-line">
                    ›
                  </span>
                )}
              </div>
            );
          })}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** 장이 바뀌어도 자리를 지키는 요소들: 머리글, 4단계 띠, 쪽 번호, 진행 막대 */
export function Chrome() {
  const { slides, index, globalStep, totalSteps } = useDeck();
  const slide = slides[index];
  const showHeader = !slide.opener && slide.section !== 'intro';
  const railMode = slide.rail ?? (slide.stage ? 'stage' : 'none');

  return (
    <>
      {/* 머리글은 나타날 때 바로 보여야 구간 첫 장의 큰 꼬리표가 이 자리로 줄어드는 모습이 이어진다. 사라질 때만 흐려진다 */}
      <AnimatePresence>
        {showHeader && (
          <motion.header
            key="header"
            data-chrome="머리글"
            className="absolute top-[4.2rem] left-[10rem] z-20 flex items-center gap-[1.4rem]"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3, ease: EASE } }}
          >
            <SectionBadge key={slide.section} section={slide.section} size="sm" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={slide.id}
                className="text-[1.45rem] font-semibold text-sub"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                {slide.title}
              </motion.span>
            </AnimatePresence>
          </motion.header>
        )}
      </AnimatePresence>
      <Rail mode={railMode} active={slide.stage} />
      <div data-chrome="쪽 번호" className="absolute right-[10rem] bottom-[4.2rem] z-20 text-[1.2rem] font-semibold text-faint tabular-nums">
        {index + 1} <span className="text-line">/</span> {slides.length}
      </div>
      <div className="absolute inset-x-0 bottom-0 z-20 h-[0.3rem] bg-white/5">
        <motion.div
          className="h-full w-full origin-left bg-accent"
          initial={false}
          animate={{ scaleX: globalStep / totalSteps }}
          transition={{ duration: 0.6, ease: EASE }}
        />
      </div>
    </>
  );
}
