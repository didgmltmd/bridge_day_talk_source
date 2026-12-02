// 슬라이드 전체가 같은 움직임 결로 이어지도록 쓰는 공용 애니메이션 부품.

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, animate, motion } from 'motion/react';

/** 빠르게 나와 부드럽게 멈춘다 */
export const EASE = [0.22, 1, 0.36, 1] as const;
/** 천천히 시작해 천천히 멈춘다(이동·색 전환) */
export const EASE_INOUT = [0.65, 0, 0.35, 1] as const;

const NBSP = String.fromCharCode(160);

export type AccentPiece = { t: string; accent: boolean };

/**
 * 제목 강조 표기 해석. *별표* 사이 글자를 강조로 표시하고, "*같은 질문*이"처럼 별표가 낱말 중간에 와도
 * 그 자리에서 강조를 켜고 끈다. 낱말(공백 기준)마다 조각 목록을 돌려주고, 별표 자체는 글자로 남기지 않는다.
 */
export function parseAccent(text: string): AccentPiece[][] {
  let accent = false;
  return text
    .split(' ')
    .map((word) => {
      const pieces: AccentPiece[] = [];
      let buf = '';
      for (const ch of word) {
        if (ch !== '*') {
          buf += ch;
          continue;
        }
        if (buf) pieces.push({ t: buf, accent });
        buf = '';
        accent = !accent;
      }
      if (buf) pieces.push({ t: buf, accent });
      return pieces;
    })
    .filter((pieces) => pieces.length > 0);
}

/** 낱말마다 가림막 아래에서 올라오는 글자(웹 퍼블리싱의 마스크 리빌). *별표* 강조 표기를 쓸 수 있다 */
export function Words({
  text,
  show = true,
  delay = 0,
  stagger = 0.055,
  className = '',
  wordClassName = '',
}: {
  text: string;
  show?: boolean;
  delay?: number;
  stagger?: number;
  className?: string;
  wordClassName?: string;
}) {
  const words = parseAccent(text);
  return (
    <span className={className} aria-label={text.replaceAll('*', '')} role="text">
      {words.map((pieces, i) => (
        <span key={`${pieces.map((p) => p.t).join('')}-${i}`} className="inline-block overflow-hidden pb-[0.12em] align-top" aria-hidden="true">
          <motion.span
            className={`inline-block ${wordClassName}`}
            initial={{ y: '115%' }}
            animate={{ y: show ? '0%' : '115%' }}
            transition={{ duration: 0.85, ease: EASE, delay: show ? delay + i * stagger : 0 }}
          >
            {pieces.map((p, j) => (
              <span key={j} className={p.accent ? 'ink-accent' : undefined}>
                {p.t}
              </span>
            ))}
            {i < words.length - 1 ? NBSP : ''}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** 아래에서 떠오르며 나타난다. blur를 켜면 흐림에서 또렷해진다(제목처럼 작은 글자에만) */
export function Reveal({
  show = true,
  delay = 0,
  y = 28,
  x = 0,
  scale = 1,
  blur = false,
  duration = 0.75,
  className = '',
  style,
  children,
}: {
  show?: boolean;
  delay?: number;
  y?: number | string;
  x?: number | string;
  scale?: number;
  blur?: boolean;
  duration?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const hidden = { opacity: 0, y, x, scale, ...(blur ? { filter: 'blur(12px)' } : {}) };
  const shown = { opacity: 1, y: 0, x: 0, scale: 1, ...(blur ? { filter: 'blur(0px)' } : {}) };
  return (
    <motion.div
      className={className}
      style={style}
      initial={hidden}
      animate={show ? shown : hidden}
      transition={{ duration, ease: EASE, delay: show ? delay : 0 }}
    >
      {children}
    </motion.div>
  );
}

/** 0에서 목표값까지 올라가는 숫자 */
export function CountUp({
  to,
  show = true,
  delay = 0,
  duration = 1.4,
  decimals = 0,
}: {
  to: number;
  show?: boolean;
  delay?: number;
  duration?: number;
  decimals?: number;
}) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!show) {
      setValue(0);
      return;
    }
    const controls = animate(0, to, { duration, delay, ease: EASE, onUpdate: setValue });
    return () => controls.stop();
  }, [show, to, delay, duration]);
  return (
    <span className="tabular-nums">
      {value.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
    </span>
  );
}

/** 글자 위로 지우는 줄을 긋는다 */
export function Strike({ show, delay = 0, children, className = '' }: { show: boolean; delay?: number; children: ReactNode; className?: string }) {
  return (
    <span className={`relative inline-block ${className}`}>
      <motion.span animate={{ opacity: show ? 0.45 : 1 }} transition={{ duration: 0.4, delay: show ? delay + 0.2 : 0 }} className="inline-block">
        {children}
      </motion.span>
      <motion.span
        aria-hidden="true"
        className="absolute top-[52%] right-[-0.08em] left-[-0.08em] h-[0.1em] origin-left rounded-full bg-x"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: show ? 1 : 0 }}
        transition={{ duration: 0.55, ease: EASE, delay: show ? delay : 0 }}
      />
    </span>
  );
}

/** 휴대폰 틀. 틀은 그대로 두고 안의 화면만 바뀐다 */
export function Phone({ src, alt, className = '', ratio = 9 / 19.5 }: { src: string; alt: string; className?: string; ratio?: number }) {
  return (
    <div
      className={`relative rounded-[3.2rem] bg-[#0d1424] p-[0.8rem] shadow-[0_3rem_6rem_-1.5rem_rgb(0_0_0/0.75)] ring-1 ring-white/10 ${className}`}
      style={{ aspectRatio: `${ratio}` }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[2.5rem] bg-black">
        <AnimatePresence initial={false}>
          <motion.img
            key={src}
            src={src}
            alt={alt}
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover object-top"
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
          />
        </AnimatePresence>
      </div>
    </div>
  );
}

/** 브라우저 창 틀. 실제 배포 주소를 주소창에 보여 준다 */
export function Browser({
  src,
  alt,
  url,
  className = '',
  ratio = 16 / 10,
  fit = 'cover',
}: {
  src: string;
  alt: string;
  url: string;
  className?: string;
  ratio?: number;
  fit?: 'cover' | 'contain';
}) {
  return (
    <div className={`overflow-hidden rounded-[1.4rem] bg-[#0d1424] shadow-[0_3rem_6rem_-1.5rem_rgb(0_0_0/0.7)] ring-1 ring-white/10 ${className}`}>
      <div className="flex h-[2.8rem] items-center gap-[0.55rem] border-b border-white/5 px-[1.1rem]">
        <span className="h-[0.75rem] w-[0.75rem] rounded-full bg-[#ff5f57]" />
        <span className="h-[0.75rem] w-[0.75rem] rounded-full bg-[#febc2e]" />
        <span className="h-[0.75rem] w-[0.75rem] rounded-full bg-[#28c840]" />
        <span data-fine-print className="ml-[0.9rem] flex-1 truncate rounded-full bg-white/5 px-[1rem] py-[0.25rem] text-[1.15rem] text-sub">
          {url}
        </span>
      </div>
      <div className="relative bg-white" style={{ aspectRatio: `${ratio}` }}>
        <AnimatePresence initial={false}>
          <motion.img
            key={src}
            src={src}
            alt={alt}
            draggable={false}
            className={`absolute inset-0 h-full w-full ${fit === 'cover' ? 'object-cover object-top' : 'object-contain'}`}
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
          />
        </AnimatePresence>
      </div>
    </div>
  );
}

/** 단톡방 말풍선 */
export function Bubble({ name, text, show, delay = 0, me = false }: { name: string; text: string; show: boolean; delay?: number; me?: boolean }) {
  return (
    <motion.div
      className={`flex items-end gap-[1.1rem] ${me ? 'flex-row-reverse' : ''}`}
      style={{ transformOrigin: me ? 'bottom right' : 'bottom left' }}
      initial={{ opacity: 0, y: 24, scale: 0.88 }}
      animate={show ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 24, scale: 0.88 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28, delay: show ? delay : 0 }}
    >
      <span className="flex h-[3.8rem] w-[3.8rem] shrink-0 items-center justify-center rounded-full bg-accent/20 text-[1.5rem] font-extrabold text-accent">
        {name.slice(0, 1)}
      </span>
      <div className={me ? 'text-right' : ''}>
        <p className="text-[1.25rem] font-semibold text-sub">{name}</p>
        <p
          className={`mt-[0.35rem] inline-block px-[1.8rem] py-[1.05rem] text-[2.2rem] font-bold leading-snug ${
            me ? 'rounded-[1.7rem] rounded-br-[0.45rem] bg-accent text-night' : 'rounded-[1.7rem] rounded-bl-[0.45rem] bg-raised'
          }`}
        >
          {text}
        </p>
      </div>
    </motion.div>
  );
}

/**
 * 한 줄씩 타이핑되는 글(코드 편집기·대화창 흉내).
 * play가 켜지면 앞줄부터 글자를 하나씩 찍고, 끝나면 그대로 둔다.
 */
export function TypeLines({
  lines,
  play,
  cps = 34,
  delay = 0.4,
  render,
}: {
  lines: string[];
  play: boolean;
  cps?: number;
  delay?: number;
  render: (line: string, index: number, typing: boolean) => ReactNode;
}) {
  const total = lines.reduce((n, l) => n + l.length, 0);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!play) {
      setCount(0);
      return;
    }
    let raf = 0;
    const start = performance.now() + delay * 1000;
    const tick = (t: number) => {
      const n = Math.max(0, Math.min(total, Math.floor(((t - start) / 1000) * cps)));
      setCount(n);
      if (n < total) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, total, cps, delay]);
  let left = count;
  return (
    <>
      {lines.map((line, i) => {
        const shown = Math.max(0, Math.min(line.length, left));
        left -= line.length;
        if (shown === 0 && i > 0) return null;
        return <div key={i}>{render(line.slice(0, shown), i, shown < line.length)}</div>;
      })}
    </>
  );
}

/** 칩(작은 꼬리표) */
export function Chip({ children, tone = 'plain', className = '' }: { children: ReactNode; tone?: 'plain' | 'accent' | 'x' | 'ok'; className?: string }) {
  const tones = {
    plain: 'bg-raised text-ink ring-white/5',
    accent: 'bg-accent/15 text-accent ring-accent/30',
    x: 'bg-x/10 text-x ring-x/30',
    ok: 'bg-ok/10 text-ok ring-ok/30',
  } as const;
  return <span className={`inline-flex items-center rounded-full px-[1.2rem] py-[0.5rem] text-[1.35rem] font-bold ring-1 ${tones[tone]} ${className}`}>{children}</span>;
}
