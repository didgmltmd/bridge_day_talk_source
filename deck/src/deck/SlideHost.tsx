import { AnimatePresence, motion, type Variants } from 'motion/react';
import { EASE } from '../ui/motion';
import { useDeck } from './DeckContext';

/** 장 전환: 앞으로 가면 아래에서 올라오고, 뒤로 가면 위에서 내려온다. 겹쳐 지나가며 끊김이 없다 */
const FRAME: Variants = {
  enter: (dir: number) => ({ opacity: 0, y: dir > 0 ? 40 : -40 }),
  center: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
  exit: (dir: number) => ({ opacity: 0, y: dir > 0 ? -40 : 40, transition: { duration: 0.42, ease: EASE } }),
};

/**
 * 지금 장을 그린다. 처음 연 장도 넘겨 온 장과 똑같이 등장한다.
 * (AnimatePresence에 initial={false}를 주면 처음 그린 장 안에서 나중에 붙는 요소까지 첫 움직임이 막힌다)
 */
export function SlideHost() {
  const { slides, index, step, dir } = useDeck();
  const slide = slides[index];
  const Slide = slide.Component;
  return (
    <AnimatePresence mode="popLayout" custom={dir}>
      <motion.section
        key={slide.id}
        custom={dir}
        variants={FRAME}
        initial="enter"
        animate="center"
        exit="exit"
        className="absolute inset-0 z-10"
        data-slide={slide.id}
        data-step={step}
      >
        <Slide step={step} />
      </motion.section>
    </AnimatePresence>
  );
}
