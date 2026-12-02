import { motion } from 'motion/react';
import { EASE_INOUT } from '../ui/motion';
import type { SectionId } from './types';

/**
 * 배경: 남색 바탕 + 강조색 빛 두 덩이 + 점 격자.
 * 구간이 바뀌면 빛이 천천히 다른 자리로 흘러가고 색이 바뀐다(하나의 톤은 유지).
 */
const GLOW: Record<SectionId, { a: [string, string]; b: [string, string] }> = {
  intro: { a: ['62rem', '-24rem'], b: ['-30rem', '38rem'] },
  game: { a: ['78rem', '-18rem'], b: ['-34rem', '30rem'] },
  festival: { a: ['-16rem', '-28rem'], b: ['82rem', '34rem'] },
  petro: { a: ['70rem', '30rem'], b: ['-36rem', '-26rem'] },
  geul: { a: ['-20rem', '20rem'], b: ['76rem', '-30rem'] },
  wall: { a: ['30rem', '-34rem'], b: ['30rem', '44rem'] },
  closing: { a: ['56rem', '-20rem'], b: ['-26rem', '36rem'] },
};

export function Background({ section, still = false }: { section: SectionId; still?: boolean }) {
  const g = GLOW[section];
  const t = { duration: still ? 0 : 2.6, ease: EASE_INOUT };
  return (
    <div className="absolute inset-0 overflow-hidden bg-night" aria-hidden="true">
      <motion.div
        className="absolute top-0 left-0 h-[70rem] w-[70rem] rounded-full"
        style={{ background: 'radial-gradient(circle, color-mix(in oklab, var(--accent) 26%, transparent) 0%, transparent 62%)' }}
        initial={false}
        animate={{ x: g.a[0], y: g.a[1] }}
        transition={t}
      />
      <motion.div
        className="absolute top-0 left-0 h-[64rem] w-[64rem] rounded-full"
        style={{ background: 'radial-gradient(circle, rgb(99 102 241 / 0.16) 0%, transparent 62%)' }}
        initial={false}
        animate={{ x: g.b[0], y: g.b[1] }}
        transition={t}
      />
      <div className="dot-grid absolute inset-0" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgb(3_6_14/0.7)_100%)]" />
    </div>
  );
}
