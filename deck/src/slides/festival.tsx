import { motion } from 'motion/react';
import { asset } from '../config';
import { Opener } from '../deck/Roadmap';
import type { SlideDef, SlideProps } from '../deck/types';
import { Browser, Chip, EASE, EASE_INOUT, Reveal } from '../ui/motion';
import { Body, Step, Title } from './kit';

function Open() {
  return <Opener section="festival" title="축제 부스를 하루 운영한다면?" sub="2025·2026 학교 축제 · 주문 키오스크" />;
}

type NodeId = 'counter' | 'a' | 'b' | 'c' | 'serve' | 'drink';

const NODES: Record<NodeId, { title: string; sub: string }> = {
  counter: { title: '카운터', sub: '주문·계산' },
  a: { title: 'A 조리', sub: '통삼겹·제육' },
  b: { title: 'B 조리', sub: '소면·만두' },
  c: { title: 'C 조리', sub: '감자' },
  serve: { title: '서빙', sub: '손님 자리로 배달' },
  drink: { title: '주류 부스', sub: '외부 손님' },
};

/** 노드 판 크기(rem). 좌표도 모두 rem으로 적는다 */
const BOARD = { w: 106, h: 39 };
const NODE = { w: 22, h: 7.6 };
const HUB_NODE = { w: 24, h: 12 };

/** 실제 부스 배치(문제): 왼쪽 카운터, 가운데 A·B·C 조리 구역, 그 뒤 벽에 구역별 보드 */
const BOOTH: Partial<Record<NodeId, [number, number]>> = {
  counter: [2, 12],
  a: [28, 13],
  b: [52, 13],
  c: [76, 13],
};
const BOOTH_SIZE = { w: 100, h: 29 };
/** 구역 뒤 보드(메모를 붙이는 곳) */
const BOARDS: { id: 'a' | 'b' | 'c'; label: string; x: number }[] = [
  { id: 'a', label: 'A 보드', x: 28 },
  { id: 'b', label: 'B 보드', x: 52 },
  { id: 'c', label: 'C 보드', x: 76 },
];
const SEATS = ['1', '2', '3', '4', '부스석', '외부'];

/** 카운터를 가운데 두고 정렬한 자리(정의) */
const HUB: Record<NodeId, [number, number]> = {
  counter: [4, 13],
  a: [74, 0],
  b: [74, 7.85],
  c: [74, 15.7],
  serve: [74, 23.55],
  drink: [74, 31.4],
};

const NODE_SPRING = { type: 'spring', stiffness: 120, damping: 20 } as const;

/** 흩어진 자리 ↔ 모인 자리를 layoutId로 오간다. 글자에도 layout을 줘서 상자 비율이 바뀌는 동안 찌그러지지 않게 한다 */
function FestNode({ id, pos, hub = false }: { id: NodeId; pos: [number, number]; hub?: boolean }) {
  const n = NODES[id];
  const big = hub && id === 'counter';
  const size = big ? HUB_NODE : NODE;
  return (
    <motion.div
      layoutId={`fest-${id}`}
      className={`absolute flex flex-col justify-center rounded-[1.6rem] bg-surface ring-1 ${big ? 'px-[2.4rem] ring-accent/60' : 'px-[2rem] ring-white/10'}`}
      style={{ left: `${pos[0]}rem`, top: `${pos[1]}rem`, width: `${size.w}rem`, height: `${size.h}rem` }}
      transition={NODE_SPRING}
    >
      <motion.p layout transition={NODE_SPRING} className={`font-extrabold tracking-[-0.02em] ${big ? 'text-[3.2rem]' : 'text-[2.2rem]'}`}>
        {n.title}
      </motion.p>
      <motion.p layout transition={NODE_SPRING} className={`font-semibold text-sub ${big ? 'text-[1.6rem]' : 'text-[1.3rem]'}`}>
        {n.sub}
      </motion.p>
    </motion.div>
  );
}

function Tag({ on, text, at, delay = 0, tone = 'accent' }: { on: boolean; text: string; at: [number, number]; delay?: number; tone?: 'accent' | 'x' }) {
  return (
    <motion.div
      className={`absolute z-10 rounded-full px-[1.4rem] py-[0.6rem] text-[1.5rem] font-extrabold whitespace-nowrap text-night shadow-[0_1rem_2rem_rgb(0_0_0/0.35)] ${tone === 'x' ? 'bg-x' : 'bg-accent'}`}
      style={{ left: `${at[0]}rem`, top: `${at[1]}rem` }}
      initial={{ opacity: 0, scale: 0.6, y: 10 }}
      animate={on ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.6, y: 10 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24, delay: on ? delay : 0 }}
    >
      {text}
    </motion.div>
  );
}

/** 종이 주문 메모 */
function Memo({ menu, seat }: { menu: string; seat: string }) {
  return (
    <div className="w-[10rem] rounded-[0.5rem] bg-[#fde68a] px-[0.9rem] py-[0.55rem] text-night shadow-[0_0.6rem_1.4rem_rgb(0_0_0/0.45)]">
      <p className="text-[1.35rem] leading-tight font-extrabold">{menu}</p>
      <p className="text-[1.2rem] leading-tight font-bold">{seat}</p>
    </div>
  );
}

/**
 * 실제 겪은 문제(2025 축제 전): 카운터에서 받은 주문을 메모에 적어, 만들 구역 뒤 보드에 붙이러 뛰어갔다.
 * 동작 1: 메모가 보드로 날아가 붙는다 → 동작 2: 다음 메모가 가다가 떨어진다(누락) → 동작 3: 다 만든 음식, 손님은 어느 자리?
 */
function Problem({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <Title text="주문은 받았는데, *주문서가 뛰어다녔습니다*" className="text-[4.6rem]" />
      <div className="relative mt-[3rem]" style={{ width: `${BOARD.w}rem`, height: `${BOARD.h}rem` }}>
        {/* 부스 테두리 */}
        <div className="absolute rounded-[2rem] bg-white/[0.02] ring-1 ring-white/10" style={{ left: 0, top: 0, width: `${BOOTH_SIZE.w}rem`, height: `${BOOTH_SIZE.h}rem` }} />
        {/* 뒤 벽의 보드 */}
        {BOARDS.map((b) => (
          <div
            key={b.id}
            className="absolute flex items-center rounded-[0.8rem] border-2 border-dashed border-white/15 px-[1.2rem]"
            style={{ left: `${b.x}rem`, top: '1.4rem', width: `${NODE.w}rem`, height: '6rem' }}
          >
            <span className="text-[1.3rem] font-bold text-sub">{b.label}</span>
          </div>
        ))}
        {(Object.keys(BOOTH) as NodeId[]).map((id) => (
          <FestNode key={id} id={id} pos={BOOTH[id]!} />
        ))}

        {/* 1. 메모가 A 보드로 날아가 붙는다 */}
        <motion.div
          className="absolute"
          style={{ left: '38rem', top: '2.1rem' }}
          initial={{ opacity: 0, x: '-25rem', y: '13rem', rotate: 0 }}
          animate={{ opacity: [0, 1, 1, 1], x: ['-25rem', '-25rem', '-12rem', '0rem'], y: ['13rem', '13rem', '-1.5rem', '0rem'], rotate: [0, 0, -6, 3] }}
          transition={{ duration: 1.6, ease: EASE_INOUT, delay: 0.9, times: [0, 0.2, 0.6, 1] }}
        >
          <Memo menu="통삼겹 2" seat="3번 자리" />
        </motion.div>

        {/* 2. 다음 메모는 B 보드로 가다가 떨어진다 */}
        <motion.div
          data-overlay
          className="absolute"
          style={{ left: '40rem', top: '22.6rem' }}
          initial={{ opacity: 0, x: '-27rem', y: '-9.6rem', rotate: 0 }}
          animate={
            step >= 1
              ? { opacity: [0, 1, 1, 0.9], x: ['-27rem', '-27rem', '6rem', '0rem'], y: ['-9.6rem', '-9.6rem', '-17rem', '0rem'], rotate: [0, 0, 8, -16] }
              : { opacity: 0, x: '-27rem', y: '-9.6rem', rotate: 0 }
          }
          transition={step >= 1 ? { duration: 1.8, ease: EASE_INOUT, delay: 0.2, times: [0, 0.15, 0.55, 1] } : { duration: 0.2 }}
        >
          <Memo menu="소면 1" seat="부스석" />
        </motion.div>

        {/* 손님 자리 */}
        <div className="absolute flex items-center gap-[0.8rem]" style={{ left: '2rem', top: '31.4rem' }}>
          <span className="mr-[0.6rem] text-[1.5rem] font-bold text-sub">손님 자리</span>
          {SEATS.map((s, i) => (
            <div key={s} className="relative flex h-[4rem] w-[6.5rem] items-center justify-center rounded-[1rem] bg-surface text-[1.4rem] font-bold ring-1 ring-white/10">
              {s}
              <motion.span
                className="absolute -top-[1.2rem] -right-[0.8rem] flex h-[2.4rem] w-[2.4rem] items-center justify-center rounded-full bg-x text-[1.4rem] font-extrabold text-night"
                initial={{ scale: 0 }}
                animate={{ scale: step >= 2 ? 1 : 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20, delay: step >= 2 ? 0.2 + i * 0.08 : 0 }}
              >
                ?
              </motion.span>
            </div>
          ))}
        </div>

        <Tag on text="주문을 메모에 적어 보드로 뛰어가요" at={[2, 23.2]} delay={1.6} />
        <Tag on={step >= 1} text="메모가 떨어지면, 주문이 사라져요" at={[53, 23.2]} delay={1.6} tone="x" />
        <Tag on={step >= 2} text="손님이 어디 앉았는지 몰라요" at={[58, 31.4]} delay={0.7} tone="x" />
      </div>
    </Body>
  );
}

/** 3차 베지어 곡선 위의 점들(점이 선을 따라 흐르게 할 때 쓴다) */
function bezierPoints(p0: number[], p1: number[], p2: number[], p3: number[], n = 24) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const u = 1 - t;
    xs.push(u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]);
    ys.push(u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]);
  }
  return { xs, ys };
}

/** 카운터에서 각 자리로 주문이 흘러가는 선과 점 (좌표는 판과 같은 rem) */
function Flows({ on }: { on: boolean }) {
  const targets: NodeId[] = ['a', 'b', 'c', 'serve', 'drink'];
  const from = [HUB.counter[0] + HUB_NODE.w, HUB.counter[1] + HUB_NODE.h / 2];
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox={`0 0 ${BOARD.w} ${BOARD.h}`} aria-hidden="true">
      {targets.map((id, i) => {
        const to = [HUB[id][0], HUB[id][1] + NODE.h / 2];
        const c1 = [from[0] + 16, from[1]];
        const c2 = [to[0] - 16, to[1]];
        const d = `M ${from[0]} ${from[1]} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${to[0]} ${to[1]}`;
        const pts = bezierPoints(from, c1, c2, to);
        return (
          <g key={id}>
            <motion.path
              d={d}
              fill="none"
              stroke="var(--accent)"
              strokeOpacity={0.5}
              strokeWidth={0.22}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: on ? 1 : 0 }}
              transition={{ duration: 0.9, ease: EASE_INOUT, delay: on ? 0.9 + i * 0.12 : 0 }}
            />
            {on && (
              <motion.circle
                r={0.55}
                fill="var(--accent)"
                initial={{ cx: pts.xs[0], cy: pts.ys[0], opacity: 0 }}
                animate={{ cx: pts.xs, cy: pts.ys, opacity: [0, 1, 1, 1, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'linear', delay: 1.9 + i * 0.28, repeatDelay: 0.8 }}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Define({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <div className="flex items-end justify-between gap-[4rem]">
        <Title text="메모 대신, *주문이 화면으로* 갑니다" className="text-[4.6rem]" />
      </div>
      <div className="relative mt-[3rem]" style={{ width: `${BOARD.w}rem`, height: `${BOARD.h}rem` }}>
        <Flows on={step >= 1} />
        {(Object.keys(NODES) as NodeId[]).map((id) => (
          <FestNode key={id} id={id} pos={HUB[id]} hub />
        ))}
        <Reveal show={step >= 1} delay={0.4} className="absolute top-[28rem] left-[4rem] max-w-[46rem] text-[2.2rem] leading-[1.45] font-bold">
          만들 구역과 손님 자리가 주문에 붙어서,
          <br />
          <span className="ink-accent">구역·서빙 화면에 바로</span> 뜹니다
        </Reveal>
      </div>
    </Body>
  );
}

const SHOTS = [
  { src: 'festival/makeorder_1.webp', caption: '카운터 주문서: 메뉴마다 만들 구역(A·B·C)이 붙어 있어요' },
  { src: 'festival/makeorder_4.webp', caption: '손님 자리도 주문에 같이: 테이블 · 부스 · 외부 테이블' },
  { src: 'festival/makeorder_6.webp', caption: '같은 주문도 재학생 50,000원, 외부인 54,000원' },
  { src: 'festival/servingpage_1.webp', caption: '구역마다 만들 것만 실시간으로, 떨어질 메모가 없어요' },
];

function Solve({ step }: SlideProps) {
  const s = SHOTS[Math.min(step, SHOTS.length - 1)];
  return (
    <Body className="flex flex-col">
      <div className="flex items-end justify-between gap-[3rem]">
        <Title text="실제로 *축제에서 쓴* 화면" className="text-[4.4rem]" />
        <Reveal delay={0.5} className="flex shrink-0 flex-wrap justify-end gap-[0.8rem] pb-[0.8rem]">
          <Chip tone="accent">2025년 5월 축제</Chip>
          <Chip>프론트·백엔드 혼자</Chip>
          <Chip>실시간 연결(Socket.IO)</Chip>
        </Reveal>
      </div>
      {/* 본문 높이(약 40rem)에 맞춰 브라우저 틀 너비를 정한다: 58rem → 그림 36.25rem + 주소 줄 2.8rem */}
      <div className="mt-[2.4rem] grid min-h-0 flex-1 grid-cols-[34rem_1fr] items-center gap-[3.6rem]">
        <ol className="flex flex-col gap-[0.9rem]">
          {SHOTS.map((x, i) => (
            <li key={x.src} className="relative rounded-[1.4rem] px-[1.8rem] py-[1.2rem]">
              {step === i && <motion.span layoutId="fest-shot" className="absolute inset-0 rounded-[1.4rem] bg-surface ring-1 ring-accent/40" transition={{ type: 'spring', stiffness: 320, damping: 32 }} />}
              <p className={`relative text-[1.75rem] leading-snug font-bold transition-opacity duration-300 ${step >= i ? 'opacity-100' : 'opacity-30'}`}>
                <span className="mr-[0.8rem] text-accent tabular-nums">{i + 1}</span>
                {x.caption}
              </p>
            </li>
          ))}
        </ol>
        <motion.div className="flex justify-end" initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, ease: EASE }}>
          <Browser src={asset(s.src)} alt={s.caption} url="didgmltmd.github.io/festival_front" ratio={16 / 10} fit="contain" className="w-[58rem]" />
        </motion.div>
      </div>
    </Body>
  );
}

const ADDED = ['키오스크 주문 화면', '메뉴 관리', '1일차·2일차 기록', '결제·누락 로그', '판매 요약'];

function Iterate({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <Title text="2026년 축제, *다시 고쳐* 썼습니다" className="text-[4.8rem]" />
      <div className="mt-[3.6rem] grid grid-cols-[1fr_1.3fr] gap-[3rem]">
        <Step on className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-white/5" delay={0.3}>
          <p className="text-[1.6rem] font-bold text-sub">2025 첫 판</p>
          <p className="mt-[0.6rem] text-[2.8rem] font-extrabold">주문 → 조리 → 서빙 → 주류</p>
          <p className="mt-[1.4rem] text-[1.8rem] leading-relaxed font-semibold text-sub">카운터에서 받은 주문을 각 자리로 실시간 전달</p>
        </Step>
        <Step on className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-accent/40" delay={0.5}>
          <p className="text-[1.6rem] font-bold text-accent">2026 다시 쓴 판</p>
          <div className="mt-[1.6rem] flex flex-wrap gap-[1rem]">
            {ADDED.map((a, i) => (
              <motion.span key={a} initial={{ opacity: 0, y: 14, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.8 + i * 0.12, type: 'spring', stiffness: 380, damping: 24 }}>
                <Chip tone={a.includes('누락') ? 'x' : 'accent'} className="!text-[1.6rem]">
                  + {a}
                </Chip>
              </motion.span>
            ))}
          </div>
          <p className="mt-[1.6rem] text-[1.7rem] leading-snug font-semibold text-sub">
            운영하고 고치려면, <span className="font-bold text-ink">무엇이 빠졌는지 기록이 남아야</span> 합니다
          </p>
        </Step>
      </div>
      <Reveal show={step >= 1} delay={0.2} className="mt-auto pb-[1rem] text-center text-[4rem] font-extrabold tracking-[-0.03em]">
        한 번 써 보면, <span className="ink-accent">다음 문제</span>가 보입니다
      </Reveal>
    </Body>
  );
}

export const FESTIVAL: SlideDef[] = [
  {
    id: 'fest-open',
    section: 'festival',
    opener: true,
    steps: 1,
    notes: '두 번째는 "학교"의 문제예요. 학교 축제 부스를 하루 운영한다고 생각해 보세요.',
    Component: Open,
  },
  {
    id: 'fest-problem',
    section: 'festival',
    title: '부스에서 겪은 일',
    stage: 'find',
    steps: 3,
    notes:
      '축제 부스는 이렇게 생겼어요. 왼쪽 카운터에서 주문을 받고, 가운데 A·B·C 세 구역에서 요리해요. 손님은 자리를 먼저 잡고 주문하러 와서 어디 앉았는지 알려 줘요. 그러면 주문을 메모에 적어서, 그 메뉴를 만드는 구역 뒤 보드에 붙이러 뛰어갔어요.\n(넘기며) 그러다 메모가 떨어지면, 그 주문은 그냥 사라졌어요. 누락이에요.\n(넘기며) 다 만든 음식을 손님 자리로 가져다줘야 하는데, 손님이 어디 앉았는지 모르는 일도 생겼어요.',
    Component: Problem,
  },
  {
    id: 'fest-define',
    section: 'festival',
    title: '문제 정의',
    stage: 'define',
    steps: 2,
    notes:
      '문제는 주문 받기가 아니라, 주문이 종이로 옮겨 다니는 거였어요. 그래서 메모 대신 주문이 화면으로 가게 하자고 정했어요.\n(넘기며) 만들 구역과 손님 자리가 주문에 붙어서, 구역 화면과 서빙 화면에 바로 뜨면 돼요.',
    Component: Define,
  },
  {
    id: 'fest-solve',
    section: 'festival',
    title: '해결',
    stage: 'solve',
    steps: 4,
    images: SHOTS.map((s) => asset(s.src)),
    notes:
      '실제로 축제에서 쓴 화면이에요. 프론트와 백엔드를 혼자 만들었어요. 주문서 메뉴마다 만들 구역이 붙어 있고,\n(넘기며) 손님 자리도 주문에 같이 적어요,\n(넘기며) 같은 주문도 재학생·외부인 가격이 따로 계산돼요.\n(넘기며) 그러면 구역마다 자기가 만들 것만 실시간으로 떠요. 떨어질 메모가 없어요.',
    Component: Solve,
  },
  {
    id: 'fest-iterate',
    section: 'festival',
    title: '다시 고치기',
    stage: 'iterate',
    steps: 2,
    notes:
      '올해 2026년 축제에서 다시 고쳐 썼어요. 키오스크 주문 화면, 메뉴 관리, 날짜별 기록, 결제·누락 로그, 판매 요약을 넣었어요.\n결제·누락 로그는 운영하고 유지보수하려면 당연히 있어야 했어요. 종이 메모 때처럼 사라지면 끝이 아니라, 무엇이 빠졌는지 기록으로 찾아서 고칠 수 있어야 하니까요.\n(넘기며) 한 번 써 보면 다음 문제가 보여요.',
    Component: Iterate,
  },
];
