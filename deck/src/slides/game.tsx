import { motion } from 'motion/react';
import { asset } from '../config';
import { Opener } from '../deck/Roadmap';
import type { SlideDef, SlideProps } from '../deck/types';
import { Browser, Bubble, Chip, EASE, Phone, Reveal } from '../ui/motion';
import { Body, Credit, Step, Title } from './kit';

const GAME_CREDIT = '게임 화면·이미지 © Smilegate RPG · NEXON — 비상업 개인 프로젝트';

function Open() {
  return <Opener section="game" title="좋아하는 게임에서 시작했습니다" sub="2024 첫 개인 프로젝트부터 지금까지" />;
}

/** 쓰는 사람: 나 → 친구 → 공대 */
function Users({ n, label, on, delay }: { n: number; label: string; on: boolean; delay: number }) {
  return (
    <div className="mt-[1.6rem] flex items-center gap-[1rem]">
      <div className="flex gap-[0.4rem]">
        {Array.from({ length: n }, (_, i) => (
          <motion.span
            key={i}
            className="h-[1.3rem] w-[1.3rem] rounded-full bg-accent"
            initial={{ scale: 0 }}
            animate={{ scale: on ? 1 : 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22, delay: on ? delay + 0.4 + i * 0.07 : 0 }}
          />
        ))}
      </div>
      <span className="text-[1.6rem] font-bold text-sub">{label}</span>
    </div>
  );
}

const LOA_LOG = ['2024-09-22  4T 이상 캐릭터 판별', '2024-09-22  검색 시 데이터 불러오기', '2024-09-23  직업 이미지 표시', '2024-09-26  무기·보석까지 표시'];

function Timeline({ step }: SlideProps) {
  const cards = [
    {
      year: '2024',
      name: '로스트아크 캐릭터 조회',
      what: '첫 개인 프로젝트',
      users: { n: 1, label: '쓴 사람: 나' },
      visual: (
        <div className="h-[22rem] rounded-[1.4rem] bg-[#0d1424] p-[1.6rem] font-mono text-[1.25rem] leading-[1.9] ring-1 ring-white/10">
          <p className="mb-[0.6rem] text-faint">$ git log --oneline</p>
          {LOA_LOG.map((l, i) => (
            <motion.p
              key={l}
              className="text-ink/85"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: step >= 0 ? 1 : 0, x: 0 }}
              transition={{ delay: 0.8 + i * 0.18, duration: 0.4 }}
            >
              <span className="text-accent">●</span> {l}
            </motion.p>
          ))}
        </div>
      ),
    },
    {
      year: '2025',
      name: '메이플 랭킹',
      what: '친구 6명의 전투력 비교',
      users: { n: 6, label: '쓴 사람: 친구들' },
      visual: <Browser src={asset('maple/maple_project.webp')} alt="메이플 랭킹 화면" url="didgmltmd.github.io/Maple_Project" ratio={1800 / 950} />,
    },
    {
      year: '2026',
      name: 'RAIDROOM',
      what: '6인 공대의 일정·파티 편성',
      users: { n: 6, label: '쓴 사람: 공대 6명 · 9~11월 매주' },
      visual: (
        <div className="flex h-[22rem] justify-center">
          <Phone src={asset('raid/phone-04.webp')} alt="RAIDROOM 이번 주 일정 화면" className="h-full" ratio={830 / 1800} />
        </div>
      ),
    },
  ];
  return (
    <Body>
      <Title text="쓰는 사람이 *나 → 친구 → 공대로* 늘었습니다" className="text-[4.4rem]" />
      <div className="mt-[3.2rem] grid grid-cols-3 gap-[2.4rem]">
        {cards.map((c, i) => (
          <Step key={c.name} on={step >= i} delay={0.05} className="flex flex-col rounded-[2rem] bg-surface p-[2rem] ring-1 ring-white/5">
            <div className="flex items-baseline justify-between">
              <span className="text-[1.6rem] font-extrabold text-accent tabular-nums">{c.year}</span>
              <span className="text-[1.4rem] font-semibold text-sub">{c.what}</span>
            </div>
            <p className="mt-[0.6rem] mb-[1.4rem] text-[2.6rem] font-extrabold tracking-[-0.02em]">{c.name}</p>
            <div className="flex-1">{c.visual}</div>
            <Users n={c.users.n} label={c.users.label} on={step >= i} delay={0.1} />
          </Step>
        ))}
      </div>
      <Credit>{GAME_CREDIT}</Credit>
    </Body>
  );
}

function Ask({ step }: SlideProps) {
  return (
    <Body className="grid grid-cols-[1fr_1.05fr] items-center gap-[6rem]">
      <div>
        <Reveal className="text-[1.8rem] font-bold text-accent">매주 수요일 06:00, 모든 레이드가 초기화</Reveal>
        <div className="mt-[1.6rem]">
          <Title text="그때마다 단톡방에 *같은 질문*이 올라왔습니다" className="text-[4.8rem]" delay={0.25} />
        </div>
        <Reveal delay={0.9} className="mt-[3rem] flex gap-[1rem]">
          <Chip>공대원 6명</Chip>
          <Chip>캐릭터 86개</Chip>
          <Chip>레이드 × 난이도 × 역할</Chip>
        </Reveal>
      </div>
      <div className="flex flex-col gap-[2.4rem] rounded-[2.4rem] bg-surface/70 p-[3rem] ring-1 ring-white/5">
        <Bubble name="공대원" text="이번 주 누가 언제 돼?" show={step >= 0} delay={0.6} />
        <Bubble name="공대원" text="어떤 캐릭터로 어느 파티 가?" show={step >= 1} />
        <Bubble name="공대원" text="몇 시 출발이었지…?" show={step >= 2} />
      </div>
    </Body>
  );
}

const APP = [
  { src: 'raid/phone-04.webp', title: '요일마다 되는 시간만 콕', sub: '일정 입력' },
  { src: 'raid/phone-05.webp', title: '버튼 한 번에 파티 자동 편성', sub: '11/4~10 한 주 25파티 · 마지막 자리는 서포터' },
  { src: 'raid/phone-10.webp', title: '출발 30분 전 휴대폰 알림', sub: '편성이 바뀌어도 바로 알림' },
];

function App({ step }: SlideProps) {
  return (
    <Body className="grid grid-cols-[1.1fr_1fr] items-center gap-[5rem]">
      <div>
        <Title text="질문 세 개에, *화면 세 개*로 답했습니다" className="text-[4.6rem]" />
        <ol className="mt-[3.6rem] flex flex-col gap-[1.2rem]">
          {APP.map((a, i) => (
            <li key={a.src} className="relative rounded-[1.6rem] px-[2.2rem] py-[1.6rem]">
              {step === i && (
                <motion.span layoutId="raid-active" className="absolute inset-0 rounded-[1.6rem] bg-surface ring-1 ring-accent/40" transition={{ type: 'spring', stiffness: 320, damping: 32 }} />
              )}
              <div className={`relative flex items-baseline gap-[1.4rem] transition-opacity duration-300 ${step >= i ? 'opacity-100' : 'opacity-30'}`}>
                <span className="text-[2rem] font-extrabold text-accent tabular-nums">{i + 1}</span>
                <div>
                  <p className="text-[2.6rem] font-extrabold tracking-[-0.02em]">{a.title}</p>
                  <p className="mt-[0.3rem] text-[1.5rem] font-semibold text-sub">{a.sub}</p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <motion.div className="flex h-full items-center justify-center" initial={{ opacity: 0, y: 60, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.9, ease: EASE }}>
        <Phone src={asset(APP[Math.min(step, 2)].src)} alt={APP[Math.min(step, 2)].title} className="h-[46rem]" ratio={830 / 1800} />
      </motion.div>
      <Credit>{GAME_CREDIT}</Credit>
    </Body>
  );
}

const V1 = ['기능을 빠르게 추가', '자꾸 늘어나는 메뉴', '고치기 어려운 코드'];
const V2 = ['우리 공대에 맞는 기능만', '데이터·계정은 그대로 옮김'];

function Twice({ step }: SlideProps) {
  return (
    <Body>
      <Title text="그리고, *두 번* 만들었습니다" className="text-[4.8rem]" />
      <div className="mt-[3.6rem] grid grid-cols-[1fr_auto_1fr] items-stretch gap-[3rem]">
        <Step on className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-white/5" delay={0.3}>
          <p className="text-[1.6rem] font-bold text-sub">첫 판 · 2026.09</p>
          <p className="mt-[0.6rem] text-[3rem] font-extrabold tracking-[-0.02em]">빠르게, 많이</p>
          <div className="mt-[2rem] flex flex-wrap gap-[0.9rem]">
            {V1.map((v, i) => (
              <motion.span
                key={v}
                initial={{ opacity: 0, y: 12 }}
                animate={step >= 1 ? { opacity: 0.25, y: 0, filter: 'grayscale(1)' } : { opacity: 1, y: 0, filter: 'grayscale(0)' }}
                transition={{ delay: step >= 1 ? i * 0.06 : 0.5 + i * 0.08, duration: 0.45 }}
              >
                <Chip tone={i >= 3 ? 'x' : 'plain'}>{v}</Chip>
              </motion.span>
            ))}
          </div>
          <p className="mt-[2.2rem] text-[1.7rem] font-semibold text-sub">6명이 쓰기엔 무겁고, 고치기 어려워졌습니다</p>
        </Step>
        <div className="flex items-center">
          <motion.span className="text-[4rem] font-extrabold text-accent" initial={{ opacity: 0, x: -20 }} animate={{ opacity: step >= 1 ? 1 : 0, x: step >= 1 ? 0 : -20 }} transition={{ duration: 0.5 }}>
            →
          </motion.span>
        </div>
        <Step on={step >= 1} className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-accent/40" delay={0.15}>
          <p className="text-[1.6rem] font-bold text-accent">둘째 판 · 2026.10.25</p>
          <p className="mt-[0.6rem] text-[3rem] font-extrabold tracking-[-0.02em]">우리 공대에 딱 맞게</p>
          <div className="mt-[2rem] flex flex-wrap gap-[0.9rem]">
            {V2.map((v, i) => (
              <motion.span key={v} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: step >= 1 ? 1 : 0, scale: step >= 1 ? 1 : 0.9 }} transition={{ delay: step >= 1 ? 0.4 + i * 0.12 : 0 }}>
                <Chip tone="accent">{v}</Chip>
              </motion.span>
            ))}
          </div>
          <p className="mt-[2.2rem] text-[1.7rem] font-semibold text-sub">쓰는 사람에게 필요한 것만 남겼습니다</p>
        </Step>
      </div>
      <Reveal show={step >= 1} delay={0.9} className="mt-[3.4rem] text-center text-[3rem] font-extrabold tracking-[-0.02em]">
        <span className="ink-accent">덜 만드는 것</span>도 실력입니다
      </Reveal>
    </Body>
  );
}

function Lesson() {
  return (
    <Body className="flex flex-col justify-center">
      <Reveal className="text-[1.8rem] font-bold text-accent">게임에서 배운 것</Reveal>
      <div className="mt-[2rem]">
        <Title text="쓰는 사람이 늘수록, *진짜 문제*가 보였습니다" className="text-[6rem]" delay={0.2} />
      </div>
      <Reveal delay={1.1} className="mt-[2.6rem] text-[2.3rem] font-semibold text-sub">
        나 혼자 쓸 땐 몰랐던 불편을, 친구와 공대가 알려 줬어요
      </Reveal>
    </Body>
  );
}

export const GAME: SlideDef[] = [
  {
    id: 'game-open',
    section: 'game',
    opener: true,
    steps: 1,
    notes: '첫 번째는 "나"의 문제예요. 저는 게임을 좋아해서 시작했어요.',
    Component: Open,
  },
  {
    id: 'game-timeline',
    section: 'game',
    title: '나 → 친구 → 공대',
    stage: 'find',
    steps: 3,
    images: [asset('maple/maple_project.webp'), asset('raid/phone-04.webp')],
    notes:
      '2024년 첫 개인 프로젝트는 로스트아크 캐릭터 조회였어요. 쓰는 사람은 저 하나.\n(넘기며) 2025년엔 친구 6명의 메이플 캐릭터 전투력을 비교하는 랭킹을 만들었고,\n(넘기며) 올해는 6명 공대가 9월부터 11월까지 매주 실제로 쓴 RAIDROOM을 만들었어요. 11월 10일에 운영을 마쳤어요.',
    Component: Timeline,
  },
  {
    id: 'game-ask',
    section: 'game',
    title: 'RAIDROOM · 공대의 불편',
    stage: 'find',
    steps: 3,
    notes:
      '매주 수요일 아침 6시에 레이드가 초기화되면, 단톡방에 늘 같은 질문이 올라와요.\n(넘기며) 어떤 캐릭터로 어느 파티에 갈지,\n(넘기며) 몇 시 출발이었는지. 이 반복이 문제였어요.',
    Component: Ask,
  },
  {
    id: 'game-app',
    section: 'game',
    title: 'RAIDROOM · 해결',
    stage: 'solve',
    steps: 3,
    images: APP.map((a) => asset(a.src)),
    notes:
      '그래서 질문 하나에 화면 하나로 답했어요. 요일마다 되는 시간만 콕 찍고,\n(넘기며) 버튼 한 번에 파티가 자동으로 짜여요. 11월 4일부터 10일까지 한 주에 25파티를 이렇게 짰어요.\n(넘기며) 출발 30분 전에는 휴대폰으로 알림이 와요.',
    Component: App,
  },
  {
    id: 'game-twice',
    section: 'game',
    title: 'RAIDROOM · 다시 만들기',
    stage: 'iterate',
    steps: 2,
    notes:
      '사실 두 번 만들었어요. 처음엔 AI 도구로 기능을 빠르게 많이 붙였더니, 6명이 쓰기엔 무겁고 고치기 어려워졌어요.\n(넘기며) 그래서 10월 25일에 처음부터 다시, 우리 공대에 딱 맞게 만들었어요. 덜 만드는 것도 실력이더라고요.',
    Component: Twice,
  },
  {
    id: 'game-lesson',
    section: 'game',
    title: '배운 것',
    stage: 'find',
    steps: 1,
    notes: '쓰는 사람이 늘수록 진짜 문제가 보였어요. 혼자 쓸 땐 몰랐던 불편을 친구와 공대가 알려 줬어요.',
    Component: Lesson,
  },
];
