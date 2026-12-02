import { AnimatePresence, motion } from 'motion/react';
import { asset } from '../config';
import { Opener } from '../deck/Roadmap';
import type { SlideDef, SlideProps } from '../deck/types';
import { Browser, Chip, CountUp, EASE, EASE_INOUT, Phone, Reveal } from '../ui/motion';
import { Body, Credit, Step, Title } from './kit';

const PETRO_CREDIT = '자료: 석유한잔 성과공유회 발표자료 · 공장 지도는 흐리게 처리한 판';

function Open() {
  return <Opener section="petro" title="공장 전체의 안전을, 한 화면에서" sub="이래가꼬 프로젝트 · 금호석유화학 울산수지공장 · 4인 팀" />;
}

function Problem({ step }: SlideProps) {
  return (
    <Body className="grid grid-cols-[1.35fr_1fr] items-center gap-[5rem]">
      <div className="flex flex-col gap-[4.4rem]">
        <div>
          <Title text="지게차가 과속해도, *아무도 모릅니다.*" className="text-[4.6rem]" />
        </div>
        <div>
          <Title text="경보는 울렸습니다. 그런데 안에 누가 남았는지, *아무도 모릅니다.*" className="text-[4.6rem]" show={step >= 1} delay={0.1} />
        </div>
      </div>
      <div className="flex flex-col gap-[3rem]">
        <Step on className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-white/5" delay={0.6}>
          <p className="text-[6.4rem] leading-none font-extrabold tracking-[-0.04em]">
            <CountUp to={58} delay={0.7} />
            <span className="ml-[0.4rem] text-[2.4rem] font-bold text-sub">대</span>
          </p>
          <p className="mt-[0.8rem] text-[1.7rem] font-semibold text-sub">공장 안에서 움직이는 지게차</p>
        </Step>
        <Step on={step >= 1} className="rounded-[2rem] bg-surface p-[2.6rem] ring-1 ring-white/5" delay={0.5}>
          <p className="text-[6.4rem] leading-none font-extrabold tracking-[-0.04em]">
            <CountUp to={300} show={step >= 1} delay={0.6} />
            <span className="ml-[0.4rem] text-[2.4rem] font-bold text-sub">명</span>
          </p>
          <p className="mt-[0.8rem] text-[1.7rem] font-semibold text-sub">대정비 기간 하루 출입 인원</p>
        </Step>
      </div>
    </Body>
  );
}

const RISKS = [
  { id: 'R1', risk: '위치정보는 개인정보다', fix: '동의 · 보관 기간 · 열람 기록' },
  { id: 'R2', risk: 'GPS가 틀리면 경보도 틀린다', fix: '잘못된 과속 경고 0건' },
  { id: 'R3', risk: '공장 지도를 쓸 수 없다', fix: '12개 레이어 직접 제작' },
  { id: 'R4', risk: '앱이 꺼지면 위치도 끊긴다', fix: '직접 만든 위치 플러그인' },
  { id: 'R5', risk: '정보가 회사 밖으로 나가면 안 된다', fix: '사내 서버 · 사내 AI' },
  { id: 'R6', risk: '수백 명 실시간을 화면이 버틸까', fix: '300명 실시간에도 멈춤 0번' },
];

const FLIP = 0.8; // 카드 한 장이 뒤집히는 시간(초)

function Risks({ step }: SlideProps) {
  const flipped = step >= 1;
  return (
    <Body className="flex flex-col">
      {/* 제목을 바꿀 때 옛 제목이 먼저 빠지고 새 제목이 올라온다(빈 틈 없이) */}
      <AnimatePresence mode="wait">
        <motion.div key={flipped ? 'b' : 'a'} exit={{ opacity: 0, y: -14, transition: { duration: 0.25, ease: EASE } }}>
          <Title text={flipped ? '꼽았던 리스크, *하나씩 지웠습니다*' : '첫 회의에서, *리스크부터* 꼽았습니다'} className="text-[4.6rem]" delay={0.05} />
        </motion.div>
      </AnimatePresence>
      <div className="mt-[3.4rem] grid flex-1 grid-cols-3 grid-rows-2 gap-[1.8rem]" style={{ perspective: '140rem' }}>
        {RISKS.map((r, i) => {
          const delay = flipped ? 0.15 + i * 0.14 : 0;
          // 카드가 옆으로 선 순간(90°)에 안 보이는 면을 투명하게 바꾼다. 화면 읽기 도구도 보이는 면만 읽는다
          const face = (show: boolean) => ({ animate: { opacity: show ? 1 : 0 }, transition: { duration: 0.01, delay: delay + FLIP / 2 } });
          return (
            <motion.div
              key={r.id}
              className="relative"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE, delay: 0.4 + i * 0.09 }}
            >
              <motion.div
                className="relative h-full w-full"
                style={{ transformStyle: 'preserve-3d' }}
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: FLIP, ease: EASE_INOUT, delay }}
              >
                <motion.div
                  className="absolute inset-0 flex flex-col justify-between rounded-[1.8rem] bg-surface p-[2.2rem] ring-1 ring-white/5"
                  style={{ backfaceVisibility: 'hidden' }}
                  initial={false}
                  aria-hidden={flipped}
                  {...face(!flipped)}
                >
                  <span className="text-[1.6rem] font-extrabold text-accent">{r.id}</span>
                  <p className="text-[2.5rem] leading-[1.3] font-extrabold tracking-[-0.02em]">{r.risk}</p>
                </motion.div>
                <motion.div
                  className="absolute inset-0 flex flex-col justify-between rounded-[1.8rem] bg-accent/10 p-[2.2rem] ring-1 ring-accent/50"
                  style={{ backfaceVisibility: 'hidden', rotateY: 180 }}
                  initial={false}
                  aria-hidden={!flipped}
                  {...face(flipped)}
                >
                  <span className="flex items-center justify-between text-[1.6rem] font-extrabold text-accent">
                    {r.id}
                    <span className="flex h-[2.6rem] w-[2.6rem] items-center justify-center rounded-full bg-accent text-[1.5rem] text-night">✓</span>
                  </span>
                  <div>
                    <p className="text-[1.4rem] font-semibold text-sub line-through decoration-sub/60">{r.risk}</p>
                    <p className="mt-[0.4rem] text-[2.5rem] leading-[1.3] font-extrabold tracking-[-0.02em]">{r.fix}</p>
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>
          );
        })}
      </div>
    </Body>
  );
}

/** GPS 그래프: 서 있는 지게차의 속도(가짜로 튄 값 2번 포함). 좌표는 1000×360 */
const N = 60;
function series(spikes: boolean): number[] {
  const out: number[] = [];
  for (let i = 0; i < N; i++) {
    const base = 1.2 + Math.sin(i * 1.7) * 0.8 + Math.cos(i * 0.9) * 0.5;
    let v = Math.max(0.2, base);
    if (spikes && (i === 17 || i === 42)) v = 18.5;
    if (spikes && (i === 16 || i === 41)) v = 6;
    out.push(v);
  }
  return out;
}
const MAXV = 24;
const toY = (v: number) => 340 - (v / MAXV) * 320;
const toX = (i: number) => (i / (N - 1)) * 1000;
const pathOf = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`).join(' ');
const RAW = pathOf(series(true));
const CLEAN = pathOf(series(false));
const LIMIT = 12.5;

function Gps({ step }: SlideProps) {
  return (
    <Body className="flex flex-col">
      <Title text="세워 둔 지게차가 *과속으로* 잡혔습니다" className="text-[4.4rem]" />
      <div className="mt-[2.6rem] grid flex-1 grid-cols-[1.6fr_1fr] gap-[3rem]">
        <div className="relative rounded-[2rem] bg-surface p-[2.4rem] ring-1 ring-white/5">
          <div className="flex items-center gap-[2rem] text-[1.35rem] font-semibold text-sub">
            <span className="flex items-center gap-[0.6rem]">
              <span className="h-[0.35rem] w-[2.4rem] rounded-full bg-accent" />
              {step >= 1 ? '튀는 기록을 걸러낸 뒤' : '그대로 계산하면'}
            </span>
            <span className="flex items-center gap-[0.6rem]">
              <span className="h-[0.2rem] w-[2.4rem] border-t-2 border-dashed border-x" />
              과속 기준 {LIMIT} km/h
            </span>
          </div>
          <svg className="mt-[1.4rem] h-[24rem] w-full overflow-visible" viewBox="0 0 1000 360" preserveAspectRatio="none" aria-label="GPS 속도 그래프">
            <line x1="0" x2="1000" y1={toY(LIMIT)} y2={toY(LIMIT)} stroke="var(--color-x)" strokeWidth="2.5" strokeDasharray="10 10" vectorEffect="non-scaling-stroke" />
            <motion.path
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              initial={{ pathLength: 0, d: RAW }}
              animate={{ pathLength: 1, d: step >= 1 ? CLEAN : RAW }}
              transition={{ pathLength: { duration: 1.6, ease: EASE_INOUT, delay: 0.5 }, d: { duration: 0.9, ease: EASE_INOUT } }}
            />
          </svg>
          {[17, 42].map((i, k) => (
            <motion.div
              key={i}
              className="absolute rounded-full bg-x px-[1.2rem] py-[0.45rem] text-[1.4rem] font-extrabold text-night"
              style={{ left: `calc(2.4rem + (100% - 4.8rem) * ${(toX(i) / 1000).toFixed(3)})`, top: '7.6rem', x: '-50%' }}
              initial={{ opacity: 0, scale: 0.5, y: 10 }}
              animate={step >= 1 ? { opacity: 0, scale: 0.6, y: -20 } : { opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22, delay: step >= 1 ? 0 : 1.4 + k * 0.5 }}
            >
              경보!
            </motion.div>
          ))}
          <p className="mt-[1rem] text-[1.35rem] font-semibold text-sub">서 있어도 GPS 위치가 몇 m씩 튑니다. 1초에 5m 튀면 시속 18km로 계산돼요.</p>
        </div>
        <div className="flex flex-col gap-[1.6rem]">
          <Step on={step >= 1} className="rounded-[2rem] bg-surface p-[2.4rem] ring-1 ring-accent/40">
            <p className="text-[1.6rem] font-bold text-accent">판정 규칙</p>
            <ul className="mt-[1.2rem] flex flex-col gap-[0.9rem] text-[1.7rem] leading-snug font-bold">
              <li>정확도 15m 이하 → 연속 2회 넘어야 과속</li>
              <li>정확도 15~30m → 연속 3회 넘어야 과속</li>
              <li className="text-sub">30m보다 부정확한 기록은 판정에서 제외</li>
            </ul>
          </Step>
          <Step on={step >= 2} className="flex flex-1 flex-col justify-center rounded-[2rem] bg-surface p-[2.4rem] ring-1 ring-white/5">
            <div className="flex items-baseline justify-between gap-[1rem] text-[1.5rem] font-semibold text-sub">
              <span>실측</span>
              <span>신뢰도 미달 제외</span>
            </div>
            <div className="flex items-baseline justify-between gap-[1rem] text-[3.4rem] font-extrabold">
              <span>
                <CountUp to={1922} show={step >= 2} delay={0.3} />건
              </span>
              <span className="text-sub">
                <CountUp to={219} show={step >= 2} delay={0.5} />건
              </span>
            </div>
            <p className="mt-[1.6rem] text-[1.6rem] font-semibold text-sub">잘못된 과속 경고</p>
            <p className="text-[6rem] leading-none font-extrabold text-accent">
              0<span className="ml-[0.3rem] text-[2.4rem]">건</span>
            </p>
          </Step>
        </div>
      </div>
    </Body>
  );
}

/** 성과공유회 자료 13쪽의 '지금' 화면(10/19 캡처, 공장 지도는 흐리게 처리) */
function Mine({ step }: SlideProps) {
  return (
    <Body className="grid grid-cols-[1.55fr_1fr] items-center gap-[4rem]">
      <div className="relative">
        <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE }}>
          <Browser src={asset('petro/dashboard.webp')} alt="석유한잔 관제 대시보드" url="안전운영 통합관제 · 사내망 전용" ratio={1440 / 900} />
        </motion.div>
        <motion.div
          className="absolute -right-[3rem] -bottom-[4rem] w-[13rem]"
          initial={{ opacity: 0, y: 60, rotate: 6 }}
          animate={{ opacity: 1, y: 0, rotate: 4 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.5 }}
        >
          <Phone src={asset('petro/app-alert.webp')} alt="현장 앱 비상 경보 화면" className="w-full" ratio={777 / 1800} />
        </motion.div>
      </div>
      <div>
        <Reveal className="text-[1.8rem] font-bold text-accent">내가 맡은 것 · 관제 대시보드(프론트엔드)</Reveal>
        <div className="mt-[1.4rem]">
          <Title text="수백 명이 움직여도, *화면은 멈추지 않게*" className="text-[4rem]" delay={0.3} />
        </div>
        <Reveal delay={0.6} className="mt-[2rem] flex flex-wrap gap-[1rem]">
          <Chip>실제 위성 지도(흐리게 처리)</Chip>
          <Chip>300명 실시간 위치</Chip>
          <Chip>비상 경보 · 미대피자 확인</Chip>
        </Reveal>
        <Step on={step >= 1} delay={0.2} className="mt-[1.8rem]">
          <p className="text-[1.5rem] font-semibold text-sub">300명이 1초마다 위치를 보내는 부하 시험(30초)</p>
          <div className="mt-[1.2rem] grid grid-cols-3 gap-[1.2rem]">
            {[
              { v: 0, u: '번', l: '화면 멈춤' },
              { v: 60, u: '번', l: '초당 화면 갱신' },
              { v: 2, u: '%', l: '브라우저가 일한 시간' },
            ].map((s, i) => (
              <div key={s.l} className="rounded-[1.6rem] bg-surface p-[1.6rem] ring-1 ring-white/5">
                <p className="text-[4rem] leading-none font-extrabold">
                  <CountUp to={s.v} show={step >= 1} delay={0.4 + i * 0.12} />
                  <span className="ml-[0.2rem] text-[1.8rem] font-bold text-sub">{s.u}</span>
                </p>
                <p className="mt-[0.8rem] text-[1.35rem] font-semibold text-sub">{s.l}</p>
              </div>
            ))}
          </div>
        </Step>
      </div>
      <Credit>{PETRO_CREDIT}</Credit>
    </Body>
  );
}

/** 성과공유회 자료 14쪽(9/22 실주행)·19쪽(테스트 운영) 그대로. 동작마다 앞쪽 두 점 → 뒤쪽 두 점으로 선이 이어진다 */
const TIMELINE = [
  { d: '9/22', t: '차량 실주행 시험' },
  { d: '10/21', t: '테스트 운영 시작' },
  { d: '10/28', t: '개선 요청 7건 도착' },
  { d: '11/02', t: '7건 반영 · 206명 적용' },
];
const REQUESTS = ['이름 검색 오류', '첫 비밀번호 단순화', '경사로·주차장 구간 조정', "앱 이름 '안전지킴이'", '비밀번호 보기 버튼', '앱 메뉴 잘 보이게', '배터리 절약'];

function Field({ step }: SlideProps) {
  const reached = step >= 1 ? TIMELINE.length - 1 : 1; // 지금까지 이어진 마지막 점
  return (
    <Body className="flex flex-col">
      <Title text="테스트 운영을 시작하자, *현장에서 요청서*가 왔습니다" className="text-[4.2rem]" />
      <div className="relative mt-[3.4rem]">
        {/* 첫 점 가운데(1.3rem)에서 마지막 점 가운데(75% + 1.3rem)까지 */}
        <div className="absolute top-[1.125rem] left-[1.3rem] h-[0.35rem] w-[75%] rounded-full bg-white/10" />
        <motion.div
          className="absolute top-[1.125rem] left-[1.3rem] h-[0.35rem] w-[75%] origin-left rounded-full bg-accent"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: reached / (TIMELINE.length - 1) }}
          transition={{ duration: 1.1, ease: EASE_INOUT, delay: step >= 1 ? 0.1 : 0.4 }}
        />
        <ol className="relative grid grid-cols-4">
          {TIMELINE.map((x, i) => {
            const on = i <= reached;
            return (
              <motion.li key={x.d} initial={{ opacity: 0, y: 14 }} animate={{ opacity: on ? 1 : 0.35, y: 0 }} transition={{ delay: on ? (step >= 1 ? Math.max(0, 0.3 + (i - 2) * 0.35) : 0.5 + i * 0.4) : 0.3, duration: 0.5 }}>
                <span className={`block h-[2.6rem] w-[2.6rem] rounded-full border-[0.5rem] border-night transition-colors duration-500 ${on ? 'bg-accent' : 'bg-raised'}`} />
                <p className="mt-[1rem] text-[1.8rem] font-extrabold text-accent tabular-nums">{x.d}</p>
                <p className="mt-[0.2rem] text-[2rem] font-bold">{x.t}</p>
              </motion.li>
            );
          })}
        </ol>
      </div>
      <div className="mt-[3.4rem] grid flex-1 grid-cols-[1fr_1.45fr] gap-[2.4rem]">
        <Step on className="flex flex-col justify-center rounded-[2rem] bg-accent/10 p-[2.6rem] ring-1 ring-accent/40" delay={1.1}>
          <p className="text-[4rem] leading-none font-extrabold text-accent">“</p>
          <p className="text-[3rem] leading-[1.3] font-extrabold tracking-[-0.02em]">실사용 단계로 넘어가도 좋다</p>
          <p className="mt-[1.2rem] text-[1.5rem] font-semibold text-sub">금호석유화학 담당자 · 9/22 차량 실주행 시험 뒤</p>
        </Step>
        <Step on={step >= 1} className="flex flex-col rounded-[2rem] bg-surface p-[2.4rem] ring-1 ring-white/5" delay={0.2}>
          <p className="text-[1.5rem] font-bold text-sub">개선 요청 7건 · 10/28 금호석유화학</p>
          <ul className="mt-[1.2rem] grid grid-cols-2 gap-x-[2rem] gap-y-[0.9rem]">
            {REQUESTS.map((r, i) => (
              <li key={r} className="flex items-center gap-[0.9rem] text-[1.75rem] font-bold">
                <motion.span
                  className="flex h-[2.2rem] w-[2.2rem] shrink-0 items-center justify-center rounded-full bg-accent text-[1.2rem] text-night"
                  initial={{ scale: 0 }}
                  animate={{ scale: step >= 1 ? 1 : 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 20, delay: step >= 1 ? 0.6 + i * 0.13 : 0 }}
                >
                  ✓
                </motion.span>
                {r}
              </li>
            ))}
          </ul>
          <p className="mt-auto pt-[1.4rem] text-[1.6rem] font-bold text-accent">7건 모두 반영 · 11/02 기준 테스트 운영 중</p>
        </Step>
      </div>
    </Body>
  );
}

function Lesson() {
  return (
    <Body className="flex flex-col justify-center">
      <Reveal className="text-[1.8rem] font-bold text-accent">기업 현장에서 배운 것</Reveal>
      <div className="mt-[2rem]">
        <Title text="요구를 그대로 만드는 게 아니라, *현장의 제약 안에서* 되는 방법을 찾습니다" className="text-[5.2rem]" delay={0.2} />
      </div>
      <Reveal delay={1.2} className="mt-[3.4rem] flex flex-wrap gap-[1rem]">
        <Chip>17주</Chip>
        <Chip>커밋 1,032</Chip>
        <Chip>PR 230 · 222건 리뷰 후 반영</Chip>
        <Chip>현장 방문 2번 · 부서 협의 2번</Chip>
      </Reveal>
    </Body>
  );
}

export const PETRO: SlideDef[] = [
  {
    id: 'petro-open',
    section: 'petro',
    opener: true,
    steps: 1,
    notes: '세 번째는 "기업"의 문제예요. 이래가꼬 프로젝트로 금호석유화학 울산수지공장과 4명이 함께했어요.',
    Component: Open,
  },
  {
    id: 'petro-problem',
    section: 'petro',
    title: '기업이 가져온 문제',
    stage: 'find',
    steps: 2,
    notes:
      '공장에는 지게차가 58대 다녀요. 그런데 지게차가 과속해도 아무도 몰라요.\n(넘기며) 대정비 기간엔 하루 300명이 드나드는데, 경보가 울려도 안에 누가 남았는지 아무도 몰라요.',
    Component: Problem,
  },
  {
    id: 'petro-risks',
    section: 'petro',
    title: '문제 정의 · 리스크',
    stage: 'define',
    steps: 2,
    notes:
      '그래서 첫 회의에서 기능보다 리스크부터 꼽았어요. 위치정보는 개인정보고, GPS는 틀리고, 공장 지도는 쓸 수 없고, 앱이 꺼지면 위치가 끊기고, 정보는 회사 밖으로 나가면 안 되고, 수백 명을 화면이 버텨야 했어요.\n(넘기며) 그리고 이걸 하나씩 지웠어요.',
    Component: Risks,
  },
  {
    id: 'petro-gps',
    section: 'petro',
    title: '해결 · 데이터로',
    stage: 'solve',
    steps: 3,
    notes:
      '재미있는 문제가 있었어요. 세워 둔 지게차가 과속으로 잡힌 거예요. 서 있어도 GPS가 몇 m씩 튀거든요.\n(넘기며) 그래서 정확도에 따라 연속으로 넘을 때만 과속으로 보고, 너무 부정확한 기록은 뺐어요.\n(넘기며) 실측 1,922건 중 219건을 빼고 다시 보니 잘못된 과속 경고가 0건이 됐어요.',
    Component: Gps,
  },
  {
    id: 'petro-mine',
    section: 'petro',
    title: '내가 맡은 것',
    stage: 'solve',
    steps: 2,
    images: [asset('petro/dashboard.webp'), asset('petro/app-alert.webp')],
    notes:
      '저는 관제 대시보드, 프론트엔드를 맡았어요. 실제 위성 지도 위에서 300명의 위치가 1초마다 움직이고, 비상 경보가 뜨면 미대피자를 바로 확인해요.\n(넘기며) 30초 부하 시험에서 화면 멈춤 0번, 초당 60번 갱신, 브라우저는 2%만 일했어요.',
    Component: Mine,
  },
  {
    id: 'petro-field',
    section: 'petro',
    title: '써 보며 고치기',
    stage: 'iterate',
    steps: 2,
    notes:
      '9월 22일, 실제 차량으로 공장 안을 달려 과속 판정을 확인했고, 담당자분이 "실사용 단계로 넘어가도 좋다"고 하셨어요. 그래서 10월 21일부터 테스트 운영을 시작했는데,\n(넘기며) 일주일 만에 현장에서 개선 요청 7건이 왔어요. 이름 검색 오류부터 배터리 절약까지 7건을 모두 반영해서 11월 2일 206명에게 적용했어요. [12월 5일 기준 운영 상태를 확인해서 한마디 — 성과공유회(11/18) 때는 테스트 운영 기간이었어요]',
    Component: Field,
  },
  {
    id: 'petro-lesson',
    section: 'petro',
    title: '배운 것',
    stage: 'define',
    steps: 1,
    notes: '기업이 준 요구를 그대로 만드는 게 아니라, 비용·개인정보·보안·GPS 오차 같은 현장의 제약 안에서 되는 방법을 찾는 게 해결사의 일이었어요.',
    Component: Lesson,
  },
];
