import { motion } from 'motion/react';
import { EASE } from '../ui/motion';
import { useDeck } from './DeckContext';
import { SECTIONS } from './sections';

/** 전체 보기(O 키): 장 목록을 한눈에 보고 눌러서 이동한다 */
export function Overview({ onClose }: { onClose: () => void }) {
  const { slides, index, goto } = useDeck();
  return (
    <motion.div
      className="absolute inset-0 z-40 overflow-y-auto bg-night px-[6rem] py-[5rem]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <div className="mb-[2.4rem] flex items-baseline justify-between">
        <h2 className="text-[3rem] font-extrabold">전체 보기</h2>
        <p className="text-[1.4rem] text-sub">눌러서 이동 · O 또는 Esc로 닫기</p>
      </div>
      <ol className="grid grid-cols-6 gap-[1.2rem]">
        {slides.map((s, i) => {
          const meta = SECTIONS[s.section];
          return (
            <motion.li
              key={s.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.015, duration: 0.35, ease: EASE }}
            >
              <button
                type="button"
                onClick={() => {
                  goto(i);
                  onClose();
                }}
                className={`flex aspect-video w-full flex-col justify-between rounded-[1.2rem] bg-surface p-[1.2rem] text-left ring-2 transition-colors ${
                  i === index ? 'ring-brand' : 'ring-transparent hover:ring-line'
                }`}
              >
                <span data-fine-print className="flex items-center gap-[0.6rem] text-[1.1rem] font-bold text-sub">
                  <span className="h-[0.8rem] w-[0.8rem] rounded-full" style={{ background: meta.accent }} />
                  {i + 1} · {meta.label}
                </span>
                <span className="line-clamp-2 text-[1.35rem] font-bold">{s.title ?? (s.opener ? `${meta.node} · ${meta.label}` : s.id)}</span>
              </button>
            </motion.li>
          );
        })}
      </ol>
    </motion.div>
  );
}
