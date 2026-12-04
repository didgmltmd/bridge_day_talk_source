import { AnimatePresence, motion } from 'motion/react';
import { Opener } from '../deck/Roadmap';
import type { SlideDef, SlideProps } from '../deck/types';
import { Bubble, Chip, CountUp, EASE, Reveal, Strike } from '../ui/motion';
import { Body, Credit, Step, Title } from './kit';

const GEUL_CREDIT = '서식 화면은 설명을 위해 다시 그린 예시 · 실제 개인정보 아님';

function Open() {
  return <Opener section="geul" title="말하면, 한글 문서가 됩니다" sub="글자리 · 한글 문서를 대신 써 주는 AI" />;
}

/** 예시 서식(글자리 소개 화면의 '해외 연수 참가 신청서'와 같은 가짜 값) */
const FIELDS = [
  { k: '성명', v: '김테스트' },
  { k: '학번', v: '2024••••' },
  { k: '학과', v: '컴퓨터공학과' },
  { k: '연락처', v: '010-••••-••••' },
];
const INTRO = '빠르게 변화하는 IT 분야의 기술 문화를 직접 경험하고 싶어 지원했습니다. 해커톤에서 협업의 힘을 배웠습니다. 그 경험을 더 넓혀 오고 싶습니다.';
const PASTED = '물론이죠! 아래처럼 써 보세요. 😊 ### 자기소개 저는 빠르게 변화하는 IT 분야에서 다양한 기술 문화를 직접 경험하고 싶어 이번 해외 연수에 지원하게 되었습니다. 특히 해커톤에 참여하며 협업의 힘을 배웠고, 이번 연수를 통해 그 경험을 더욱 넓혀 오고 싶습니다. 또한 여러 나라의 개발자들과 교류하며 시야를 넓히고, 돌아와서는 학과 후배들과 배운 점을 나누고 싶습니다. 필요하면 더 짧게도 줄여 드릴게요!';

/**
 * 한글 서식 한 장. 칸은 fill 순서대로 채워진다(성명·학번·학과·연락처 → 사진 → 자기소개).
 * paste: 일반 AI 답을 그대로 붙여 넣은 상태 — 자기소개 칸이 늘어나 쪽 밖으로 밀려난다.
 * mark: 이번에 바뀐 칸을 강조색으로 표시한다.
 */
function FormSheet({ fill, paste = false, mark = false, saved = false }: { fill: number; paste?: boolean; mark?: boolean; saved?: boolean }) {
  const cell = (i: number) => (mark && fill > i ? 'bg-accent/15' : 'bg-white');
  const pop = (i: number) => ({
    initial: { opacity: 0, y: 6 },
    animate: fill > i ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 },
    transition: { duration: 0.4, ease: EASE, delay: fill > i ? 0.35 + i * 0.32 : 0 },
  });
  return (
    <div className="relative h-[30rem] rounded-[1rem] bg-white px-[2.4rem] pt-[2rem] text-night shadow-[0_2rem_4rem_rgb(0_0_0/0.45)]">
      <div className="flex h-[3.4rem] items-start justify-between">
        <span className="rounded-[0.5rem] bg-[#1d4ed8] px-[0.8rem] py-[0.25rem] text-[1.2rem] font-extrabold text-white">HWP</span>
        <p className="text-[1.9rem] font-extrabold tracking-[-0.02em]">2026 해외 연수 참가 신청서</p>
        <motion.span
          className="rounded-full bg-accent px-[1rem] py-[0.25rem] text-[1.2rem] font-extrabold text-night"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={saved ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22, delay: saved ? 0.3 : 0 }}
        >
          저장됨 · 새 버전
        </motion.span>
      </div>
      <div className="grid grid-cols-[7.5rem_1fr_9rem] border-t-2 border-l-2 border-night/80 text-[1.5rem]">
        {FIELDS.map((f, i) => (
          <div key={f.k} className="contents">
            <div className="flex h-[3.2rem] items-center justify-center border-r-2 border-b-2 border-night/80 bg-[#e5e7eb] font-extrabold">{f.k}</div>
            <div className={`flex h-[3.2rem] items-center border-r-2 border-b-2 border-night/80 px-[1rem] font-bold transition-colors duration-500 ${cell(i)}`}>
              <motion.span {...pop(i)}>{f.v}</motion.span>
            </div>
            {i === 0 && (
              <div className={`relative row-span-4 flex items-center justify-center border-r-2 border-b-2 border-night/80 transition-colors duration-500 ${cell(4)}`}>
                <motion.div {...pop(4)} className="flex h-[10.4rem] w-[7.8rem] items-end justify-center overflow-hidden rounded-[0.3rem] bg-[#cbd5e1]">
                  <span className="mb-[-1.2rem] block h-[7rem] w-[6rem] rounded-t-full bg-[#64748b]" />
                </motion.div>
                {fill <= 4 && <span className="absolute text-[1.4rem] font-bold text-night/45">사진</span>}
              </div>
            )}
          </div>
        ))}
        <div className="flex items-center justify-center border-r-2 border-b-2 border-night/80 bg-[#e5e7eb] font-extrabold">자기소개</div>
        <motion.div
          className={`relative col-span-2 border-r-2 border-b-2 border-night/80 px-[1.2rem] py-[0.8rem] transition-colors duration-500 ${paste ? 'bg-white ring-4 ring-x' : cell(5)}`}
          initial={false}
          animate={{ height: paste ? 'auto' : '8.6rem' }}
          transition={{ duration: 0.8, ease: EASE, delay: paste ? 0.5 : 0 }}
        >
          <AnimatePresence mode="wait">
            {paste ? (
              <motion.p key="paste" className="text-[1.45rem] leading-[1.5] font-semibold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, delay: 0.3 }}>
                {PASTED}
              </motion.p>
            ) : (
              fill > 5 && (
                <motion.p key="ai" className="text-[1.45rem] leading-[1.5] font-semibold" {...pop(5)}>
                  {INTRO}
                </motion.p>
              )
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

const MOMENTS = [
  { when: '받을 때', what: '신청서·보고서가 한글 파일로 카톡에 온다' },
  { when: 'AI에게 물으면', what: '글은 써 주지만, 서식에 옮기는 건 내 몫' },
  { when: '옮겨 담으면', what: '칸이 넘치고 표가 밀려 다시 손본다' },
];

function Problem({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <Title text="서식은 *한글 파일*로 옵니다" className="text-[4.6rem]" />
      <div className="mt-[3rem] grid flex-1 grid-cols-[1.2fr_1fr] gap-[4rem]">
        <div className="relative">
          <Step on>
            <FormSheet fill={0} paste={step >= 2} />
          </Step>
          {/* 일반 AI의 답(채팅): 서식 위에 떠 있다가, 붙여 넣으면 사라진다 */}
          <motion.div
            data-overlay
            className="absolute top-[7rem] right-[-2rem] w-[30rem] rounded-[1.6rem] bg-raised p-[1.8rem] shadow-[0_1.6rem_3rem_rgb(0_0_0/0.5)] ring-1 ring-white/10"
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={step === 1 ? { opacity: 1, y: 0, scale: 1 } : step >= 2 ? { opacity: 0, y: 60, scale: 0.8 } : { opacity: 0, y: 20, scale: 0.94 }}
            transition={{ duration: 0.6, ease: EASE, delay: step === 1 ? 0.2 : 0 }}
          >
            <p className="text-[1.3rem] font-bold text-sub">AI 채팅의 답</p>
            <p className="mt-[0.6rem] text-[1.55rem] leading-[1.45] font-semibold">물론이죠! 아래처럼 써 보세요. 😊 저는 빠르게 변화하는 IT 분야에서…</p>
            <p className="mt-[1rem] text-[1.3rem] font-bold text-accent">복사 → 한글 파일에 붙여 넣기</p>
          </motion.div>
        </div>
        <div className="flex flex-col gap-[1.6rem]">
          {MOMENTS.map((m, i) => (
            <Step key={m.when} on={step >= i} className={`rounded-[1.8rem] p-[2.2rem] ring-1 ${i === 2 && step >= 2 ? 'bg-x/10 ring-x/40' : 'bg-surface ring-white/5'}`}>
              <p className={`text-[1.6rem] font-extrabold ${i === 2 && step >= 2 ? 'text-x' : 'text-accent'}`}>{m.when}</p>
              <p className="mt-[0.6rem] text-[2.2rem] leading-[1.35] font-extrabold tracking-[-0.02em]">{m.what}</p>
            </Step>
          ))}
        </div>
      </div>
    </Body>
  );
}

const RULES = [
  { t: '서식에 직접', s: '칸·표·사진 칸에 바로 써 넣고, 서식은 그대로' },
  { t: '자료에서 그대로', s: '숫자와 날짜는 첨부한 자료에서 옮겨 적기' },
  { t: '모르면 먼저 묻기', s: '자료에 없는 내 경험은 지어내지 않고 물어보기' },
];

function Define({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <div className="flex flex-col gap-[1.4rem]">
        <p className="text-[4rem] font-extrabold tracking-[-0.03em] text-sub">
          <Strike show={step >= 0} delay={0.5}>
            글만 대신 써 주는 AI
          </Strike>
        </p>
        <Title text="*내 서식에 직접* 써 넣고, 모르는 건 먼저 묻는 AI" className="text-[4.8rem]" show={step >= 1} />
      </div>
      <div className="mt-auto grid grid-cols-3 gap-[2rem]">
        {RULES.map((r, i) => (
          <Step key={r.t} on={step >= 1} className="rounded-[1.8rem] bg-surface p-[2.4rem] ring-1 ring-white/5" delay={0.5 + i * 0.14}>
            <p className="text-[1.6rem] font-extrabold text-accent tabular-nums">0{i + 1}</p>
            <p className="mt-[0.6rem] text-[2.6rem] font-extrabold tracking-[-0.02em]">{r.t}</p>
            <p className="mt-[0.8rem] text-[1.7rem] leading-snug font-semibold text-sub">{r.s}</p>
          </Step>
        ))}
      </div>
    </Body>
  );
}

const FLOW = ['올리기', '부탁하기', '채우기', '확인'];
const LOG = ['예전 서류에서 학번·연락처를 찾았어요', '사진을 사진 칸 크기에 맞췄어요', '자기소개를 3문장으로 썼어요', '쪽을 그려 보며 넘친 칸이 없는지 확인했어요'];

function Flow({ step }: SlideProps) {
  const at = Math.min(step, FLOW.length - 1);
  return (
    <Body className="flex flex-col">
      <div className="flex items-end justify-between gap-[3rem]">
        <Title text="받은 서식, *한 문장이면* 채워집니다" className="text-[4.4rem]" />
        <div className="flex shrink-0 items-center gap-[0.4rem] rounded-full bg-surface p-[0.4rem] ring-1 ring-white/5">
          {FLOW.map((k, i) => (
            <div key={k} className="relative px-[1.4rem] py-[0.7rem]">
              {i === at && <motion.span layoutId="geul-flow" className="absolute inset-0 rounded-full bg-accent" transition={{ type: 'spring', stiffness: 340, damping: 32 }} />}
              <span className={`relative text-[1.5rem] font-extrabold ${i === at ? 'text-night' : i < at ? 'text-ink' : 'text-faint'}`}>{k}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-[3rem] grid flex-1 grid-cols-[1.2fr_1fr] gap-[4rem]">
        <Step on>
          <FormSheet fill={step >= 2 ? 6 : 0} mark={step === 2} saved={step >= 3} />
        </Step>
        <div className="flex flex-col gap-[1.6rem]">
          <Step on className="flex items-center gap-[1.4rem] rounded-[1.6rem] bg-surface p-[1.8rem] ring-1 ring-white/5" delay={0.3}>
            <span className="rounded-[0.5rem] bg-[#1d4ed8] px-[0.8rem] py-[0.25rem] text-[1.3rem] font-extrabold text-white">HWP</span>
            <div>
              <p className="text-[1.9rem] font-extrabold">2026 해외 연수 참가 신청서.hwp</p>
              <p className="text-[1.4rem] font-semibold text-sub">카톡으로 받은 그대로 올리기</p>
            </div>
          </Step>
          <Bubble me name="나" text="내 정보로 채우고, 사진은 사진 칸에, 자기소개도 3문장으로 써줘" show={step >= 1} delay={0.2} />
          <ul className="flex flex-col gap-[0.8rem]">
            {LOG.map((l, i) => (
              <Step key={l} on={step >= 2} y={10} delay={0.4 + i * 0.32} className="flex items-center gap-[0.9rem] text-[1.6rem] font-bold">
                <span className="flex h-[2.2rem] w-[2.2rem] shrink-0 items-center justify-center rounded-full bg-accent text-[1.2rem] text-night">✓</span>
                {l}
              </Step>
            ))}
          </ul>
          <Step on={step >= 3} className="mt-auto flex flex-wrap gap-[1rem]" delay={0.4}>
            <Chip tone="accent">바꾼 곳은 표시</Chip>
            <Chip>새 버전으로 저장 · 언제든 되돌리기</Chip>
            <Chip>링크로 바로 보내기</Chip>
          </Step>
        </div>
      </div>
      <Credit>{GEUL_CREDIT}</Credit>
    </Body>
  );
}

function Round({ label, found, fix, showFound, showFix }: { label: string; found: string[]; fix: string[]; showFound: boolean; showFix: boolean }) {
  return (
    <div className="grid grid-cols-[14rem_1fr_auto_1fr] items-stretch gap-[1.8rem]">
      <Step on={showFound} className="flex items-center">
        <p className="text-[2.2rem] leading-tight font-extrabold">{label}</p>
      </Step>
      <Step on={showFound} delay={0.15} className="rounded-[1.6rem] bg-surface p-[2rem] ring-1 ring-x/30">
        <p className="text-[1.4rem] font-bold text-x">써 보니</p>
        <ul className="mt-[0.6rem] flex flex-col gap-[0.4rem] text-[1.8rem] leading-snug font-bold">
          {found.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </Step>
      <Step on={showFix} className="flex items-center text-[3rem] font-extrabold text-accent">
        →
      </Step>
      <Step on={showFix} delay={0.15} className="rounded-[1.6rem] bg-accent/10 p-[2rem] ring-1 ring-accent/40">
        <p className="text-[1.4rem] font-bold text-accent">그래서</p>
        <ul className="mt-[0.6rem] flex flex-col gap-[0.4rem] text-[1.8rem] leading-snug font-bold">
          {fix.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      </Step>
    </div>
  );
}

function Iterate({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <Title text="실제로 *돌려 보고, 고쳤습니다*" className="text-[4.6rem]" />
      <div className="mt-[3.2rem] flex flex-col gap-[2.4rem]">
        <Round
          label="실행 기록을 읽어 보니"
          found={['칸을 비웠다고 답했는데 그대로', '없는 연락처를 지어냄']}
          fix={['쓰고 나면 파일을 다시 열어 확인', '자료에 없는 값은 먼저 묻기']}
          showFound={step >= 0}
          showFix={step >= 1}
        />
        <Round
          label="직접 써 보니"
          found={['한 건에 4~7분, 너무 느림']}
          fix={['공통 원인을 고쳐 356초 → 89초']}
          showFound={step >= 2}
          showFix={step >= 2}
        />
      </div>
    </Body>
  );
}

function Numbers({ step }: SlideProps) {
  const stats = [
    { v: 19, u: '명', l: '가입' },
    { v: 427, u: '개', l: '문서' },
    { v: 236, u: '회', l: 'AI 작업' },
  ];
  return (
    <Body className="flex flex-col justify-center">
      <Reveal className="text-[1.8rem] font-bold text-accent">2026년 10월부터 실제 운영 · 11월 16일 기준</Reveal>
      <div className="mt-[1.4rem]">
        <Title text="지금, *실제로 쓰이는 중*입니다" className="text-[5rem]" delay={0.2} />
      </div>
      <div className="mt-[4rem] grid grid-cols-3 gap-[2rem]">
        {stats.map((s, i) => (
          <Step key={s.l} on className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-white/5" delay={0.5 + i * 0.12}>
            <p className="text-[7rem] leading-none font-extrabold tracking-[-0.04em]">
              <CountUp to={s.v} delay={0.6 + i * 0.12} />
              <span className="ml-[0.4rem] text-[2.6rem] font-bold text-sub">{s.u}</span>
            </p>
            <p className="mt-[1rem] text-[1.8rem] font-semibold text-sub">{s.l}</p>
          </Step>
        ))}
      </div>
      <Reveal show={step >= 1} className="mt-[3rem] flex flex-wrap gap-[1rem]">
        <Chip tone="accent">geuljari.com</Chip>
        <Chip>iOS 앱 시험 배포(TestFlight)</Chip>
        <Chip>AID 전환 우수사례 공모전 출품</Chip>
      </Reveal>
    </Body>
  );
}

function WithAi({ step }: SlideProps) {
  const checks = [
    { t: '점수만 보지 않는다', s: '37개 다 통과해도 기록을 읽어 결함 5개 더' },
    { t: '같은 종류를 한 번에', s: '땜질 대신 공통 원인을 고침' },
    { t: '다른 눈으로 다시', s: '다른 AI의 교차 검토로 결함 9건' },
  ];
  return (
    <Body className="flex flex-col">
      <Reveal className="text-[1.8rem] font-bold text-accent">2026년 6월부터 · AI 코딩 에이전트와 함께 · 커밋 770건 넘게</Reveal>
      <div className="mt-[1.4rem]">
        <Title text="AI와 함께 만들었지만, *그대로 쓰지 않았습니다*" className="text-[4.6rem]" delay={0.2} />
      </div>
      <div className="mt-[3.4rem] grid grid-cols-3 gap-[2rem]">
        {checks.map((c, i) => (
          <Step key={c.t} on={step >= 1} className="rounded-[1.8rem] bg-surface p-[2.4rem] ring-1 ring-white/5" delay={0.1 + i * 0.14}>
            <p className="text-[1.6rem] font-extrabold text-accent tabular-nums">0{i + 1}</p>
            <p className="mt-[0.6rem] text-[2.6rem] font-extrabold tracking-[-0.02em]">{c.t}</p>
            <p className="mt-[0.8rem] text-[1.6rem] leading-snug font-semibold text-sub">{c.s}</p>
          </Step>
        ))}
      </div>
      <Reveal show={step >= 1} delay={0.8} className="mt-auto text-center text-[3.2rem] font-extrabold tracking-[-0.02em]">
        AI는 만들기를 빠르게. <span className="ink-accent">무엇이 문제이고 맞게 됐는지</span>는 내가 정합니다
      </Reveal>
    </Body>
  );
}

export const GEUL: SlideDef[] = [
  {
    id: 'geul-open',
    section: 'geul',
    opener: true,
    steps: 1,
    notes: '마지막은 "내 서비스"예요. 한글 문서를 대신 써 주는 AI, 글자리예요. [처음 만들게 된 계기 한마디]',
    Component: Open,
  },
  {
    id: 'geul-problem',
    section: 'geul',
    title: '한글 서식의 불편',
    stage: 'find',
    steps: 3,
    notes:
      '학교에서 오는 신청서나 보고서는 한글 파일로, 카톡으로 오는 경우가 많아요.\n(넘기며) AI에게 물으면 글은 잘 써 줘요. 그런데 그 글을 서식에 옮겨 담는 건 결국 제 몫이에요.\n(넘기며) 붙여 넣으면 칸이 넘치고 표가 다음 쪽으로 밀려요. 결국 다시 손봐야 하죠.',
    Component: Problem,
  },
  {
    id: 'geul-define',
    section: 'geul',
    title: '문제 정의',
    stage: 'define',
    steps: 2,
    notes:
      '그래서 만들 것을 다시 정했어요. 글만 대신 써 주는 AI가 아니라,\n(넘기며) 내 서식에 직접 써 넣고, 모르는 건 먼저 묻는 AI. 숫자와 날짜는 자료에서 그대로 옮기고, 자료에 없는 제 경험은 지어내지 않고 물어봐요.',
    Component: Define,
  },
  {
    id: 'geul-flow',
    section: 'geul',
    title: '해결',
    stage: 'solve',
    steps: 4,
    notes:
      '카톡으로 받은 서식을 그대로 올리고,\n(넘기며) 한 문장으로 부탁해요. "내 정보로 채우고, 사진은 사진 칸에, 자기소개도 3문장으로."\n(넘기며) 예전 서류에서 학번과 연락처를 찾아 칸마다 쓰고, 사진도 칸에 맞추고, 다 쓴 뒤엔 쪽을 직접 그려 보며 넘친 칸이 없는지 확인해요.\n(넘기며) 바꾼 곳은 표시되고, 새 버전으로 저장돼서 언제든 되돌릴 수 있어요.',
    Component: Flow,
  },
  {
    id: 'geul-iterate',
    section: 'geul',
    title: '써 보며 고치기',
    stage: 'iterate',
    steps: 3,
    notes:
      '점수만 보지 않고 실행 기록을 읽어 봤어요. 칸을 비웠다고 답했는데 그대로이거나, 안 한 일을 했다고 하거나, 없는 연락처를 지어내기도 했어요.\n(넘기며) 그래서 쓰고 나면 파일을 다시 열어 확인하고, 끝내기 전에 요청과 대조하고, 자료에 없는 값은 먼저 묻게 했어요.\n(넘기며) 제가 직접 써 보니 한 건에 4~7분이라 너무 느렸어요. 특정 서식에 맞춰 땜질하지 않고 모든 실행에 걸린 원인을 고쳐서, 가장 느린 요청이 356초에서 89초가 됐어요.',
    Component: Iterate,
  },
  {
    id: 'geul-numbers',
    section: 'geul',
    title: '지금',
    stage: 'iterate',
    steps: 2,
    notes: '10월부터 실제로 운영하고 있어요. 11월 16일 기준 가입 19명, 문서 427개, AI 작업 236회.\n(넘기며) 도메인도 사고, 아이폰 앱도 시험 배포 중이에요.',
    Component: Numbers,
  },
  {
    id: 'geul-ai',
    section: 'geul',
    title: 'AI와 함께',
    rail: 'all',
    steps: 2,
    notes:
      '6월부터 AI 코딩 에이전트와 같이 만들었어요. 커밋만 770건이 넘어요.\n(넘기며) 하지만 그대로 쓰지 않았어요. 시험을 다 통과해도 실행 기록을 읽어 결함을 더 찾았고, 같은 종류는 한 번에 고쳤고, 다른 AI에게 다시 검토를 맡겼어요. AI는 만들기를 빠르게 해 주지만, 무엇이 문제이고 맞게 됐는지는 제가 정해요.',
    Component: WithAi,
  },
];
