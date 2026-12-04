import { motion } from 'motion/react';
import { PUBLIC_BUILD } from '../config';
import type { SlideDef, SlideProps } from '../deck/types';
import { CountUp, EASE } from '../ui/motion';
import { Body, Title } from './kit';

type Group = 'campus' | 'industry' | 'family' | 'friends' | 'service' | 'contest' | 'class' | 'way';

const GROUPS: { id: Group; label: string; color: string; wave: number }[] = [
  { id: 'campus', label: '학과·학생', color: '#38bdf8', wave: 0 },
  { id: 'industry', label: '기업·연구소', color: '#34d399', wave: 1 },
  { id: 'family', label: '가족', color: '#fbbf24', wave: 1 },
  { id: 'friends', label: '나·친구', color: '#a78bfa', wave: 2 },
  { id: 'service', label: '서비스', color: '#60a5fa', wave: 2 },
  { id: 'contest', label: '해커톤·공모전·연구', color: '#fb923c', wave: 3 },
  { id: 'class', label: '수업·교육', color: '#94a3b8', wave: 4 },
  { id: 'way', label: '일하는 방식', color: '#2dd4bf', wave: 4 },
];

/** 오늘 다룬 프로젝트는 star */
const ALL_CARDS: { g: Group; name: string; line: string; star?: boolean }[] = [
  { g: 'campus', name: '이랑', line: 'GitHub 협업을 배우는 팀 플랫폼' },
  { g: 'campus', name: 'HackScope', line: '해커톤 멘토·심사, 57명 실사용' },
  { g: 'campus', name: 'Actions 관리', line: 'AI가 태운 CI 3,000분 막기' },
  { g: 'campus', name: '러닝메이트 홈페이지', line: '질문게시판·QR 출석' },
  { g: 'campus', name: '러닝메이트 실습', line: '과목별 실습·모의고사 8개' },
  { g: 'campus', name: '브릿지데이 사이트', line: '바로 이 행사 안내' },
  { g: 'campus', name: 'OT 플랫폼', line: '신입생 OT 현장 운영' },
  { g: 'campus', name: 'DormMate', line: '기숙사 입사·생활 관리' },
  { g: 'campus', name: '밤티명단', line: '층장들의 가벼운 기록' },
  { g: 'campus', name: '영수증 포토부스', line: '체험부스 사진을 영수증 프린터로' },
  { g: 'campus', name: 'HoneyCoin', line: '축제 QR 결제' },
  { g: 'campus', name: 'Honey Barrel', line: '학과 프로젝트 전시(팀장)' },
  { g: 'campus', name: '축제 키오스크', line: '주문 한 번, 세 곳 실시간', star: true },
  { g: 'campus', name: 'OX 퀴즈', line: '잠시 뒤 쓸 퀴즈' },
  { g: 'industry', name: '석유한잔', line: '공장 안전 통합관제', star: true },
  { g: 'industry', name: 'KTL 시험자동화', line: '연구원 현장 업무 연결(PM)' },
  { g: 'industry', name: 'SiC XRT 분석기', line: '웨이퍼 결함 검수(세라믹기술원)' },
  { g: 'industry', name: '진주 산단 UX', line: '캡스톤 업무 시나리오' },
  { g: 'family', name: '스마트라이드', line: '택시 기사 앱·관리자' },
  { g: 'friends', name: '로아 캐릭터 조회', line: '첫 개인 프로젝트', star: true },
  { g: 'friends', name: '메이플 랭킹', line: '친구 6명 전투력 비교', star: true },
  { g: 'friends', name: 'RAIDROOM', line: '6인 공대 일정·편성', star: true },
  { g: 'friends', name: 'StarRail Archive', line: '친구들 캐릭터 세팅' },
  { g: 'friends', name: 'Tripin', line: '릴스 맛집을 지도로' },
  { g: 'friends', name: '마인크래프트 서버', line: '아이패드로 포켓몬 모드' },
  { g: 'service', name: '글자리', line: '한글 문서를 대신 써 주는 AI', star: true },
  { g: 'service', name: 'Codeway', line: 'AI가 쓴 코드 읽어 주기' },
  { g: 'service', name: 'Form Studio', line: '3D 조각 편집기 실험' },
  { g: 'contest', name: '안심길찾기', line: '밤길, CCTV 많은 길로(팀장)' },
  { g: 'contest', name: '병원 찾기 API', line: '가까운 병원·진료과 찾기' },
  { g: 'contest', name: '복약안내 OCR', line: '어르신 약 안내 요약(일부 기여)' },
  { g: 'contest', name: '진주 긴급돌봄', line: '돌봄 공백 매칭(팀장)' },
  { g: 'contest', name: 'AI 문서 비서', line: '찍고 말로 고치는 문서' },
  { g: 'contest', name: '하루결', line: '전기 패턴으로 고독사 감지' },
  { g: 'contest', name: '설명해봐', line: '과제를 말로 설명하게' },
  { g: 'contest', name: 'TokenPass', line: '셀프결제 출구 인증 논문' },
  { g: 'contest', name: '현대차 공모전', line: '차 안의 눈치 빠른 동승자(아이디어)' },
  { g: 'class', name: '정산 앱', line: '영수증 OCR 모임 정산' },
  { g: 'class', name: 'ScanAndGo', line: '셀프 쇼핑 앱' },
  { g: 'class', name: 'JoinUs', line: '동아리 지원 플랫폼' },
  { g: 'class', name: 'PushForm', line: 'AI 운동 자세 분석' },
  { g: 'class', name: '멋사 프론트 교육', line: '주차별 실습 슬라이드' },
  { g: 'class', name: '군인 진로체험', line: '한국어·베트남어 강의' },
  { g: 'way', name: '지식 보관함', line: '프로젝트 지식을 한곳에' },
  { g: 'way', name: '스킬 모음', line: '일하는 방법 정리' },
  { g: 'way', name: '멀티 에이전트', line: 'Claude·Codex·Gemini 분업' },
];

/** 공개본(GitHub Pages)에서 빼는 카드 */
const PUBLIC_HIDDEN = new Set(['석유한잔', 'OX 퀴즈']);
const CARDS = PUBLIC_BUILD ? ALL_CARDS.filter((c) => !PUBLIC_HIDDEN.has(c.name)) : ALL_CARDS;

const WAVES = 5;
const FINAL = WAVES; // 마지막 동작: 전체 숫자

function Wall({ step }: SlideProps) {
  const waveOf = (g: Group) => GROUPS.find((x) => x.id === g)!.wave;
  const color = (g: Group) => GROUPS.find((x) => x.id === g)!.color;
  return (
    <Body className="flex flex-col">
      <div className="flex items-end justify-between gap-[3rem]">
        <Title text="그 밖에도, *이런 문제들*을 풀었습니다" className="text-[4.2rem]" />
        <div className="flex shrink-0 flex-wrap justify-end gap-x-[1.4rem] gap-y-[0.5rem]">
          {GROUPS.map((g) => (
            <motion.span
              key={g.id}
              className="flex items-center gap-[0.5rem] text-[1.2rem] font-bold"
              animate={{ opacity: step >= g.wave ? (step === g.wave || step === FINAL ? 1 : 0.55) : 0.2 }}
              transition={{ duration: 0.4 }}
            >
              <span className="h-[0.8rem] w-[0.8rem] rounded-full" style={{ background: g.color }} />
              {g.label}
            </motion.span>
          ))}
        </div>
      </div>
      <div className="relative mt-[2.2rem] grid flex-1 grid-cols-8 content-start gap-[0.7rem]">
        {CARDS.map((c, i) => {
          const w = waveOf(c.g);
          const shown = step >= w;
          const current = step === w;
          const dim = step === FINAL && !c.star;
          return (
            <motion.div
              key={c.name}
              className={`relative h-[6rem] overflow-hidden rounded-[1.1rem] bg-surface py-[0.7rem] pr-[0.9rem] pl-[1.15rem] ${c.star ? 'ring-2 ring-accent/70' : 'ring-1 ring-white/5'}`}
              initial={{ opacity: 0, scale: 0.85, y: 18 }}
              animate={shown ? { opacity: dim ? 0.28 : current || step === FINAL ? 1 : 0.6, scale: 1, y: 0 } : { opacity: 0, scale: 0.85, y: 18 }}
              transition={{ duration: 0.5, ease: EASE, delay: shown && current ? (i % 16) * 0.03 : 0 }}
            >
              <span className="absolute inset-y-0 left-0 w-[0.35rem]" style={{ background: color(c.g) }} />
              <p className="truncate text-[1.3rem] font-extrabold tracking-[-0.015em]">{c.name}</p>
              <p data-fine-print className="mt-[0.15rem] line-clamp-2 text-[1.15rem] leading-[1.25] font-semibold text-sub">{c.line}</p>
            </motion.div>
          );
        })}
        <motion.div
          data-overlay
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: step === FINAL ? 1 : 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="rounded-[2.4rem] bg-night px-[5rem] py-[3rem] text-center shadow-[0_2rem_6rem_rgb(0_0_0/0.6)] ring-1 ring-accent/40">
            <p className="text-[10rem] leading-none font-extrabold tracking-[-0.05em]">
              <span className="ink-accent">
                <CountUp to={CARDS.length} show={step === FINAL} duration={1.6} />
              </span>
              <span className="ml-[0.6rem] text-[3.4rem] font-bold text-sub">개</span>
            </p>
            <p className="mt-[1.2rem] text-[2.2rem] font-bold text-sub">2024년부터 참여한 프로젝트</p>
            <p className="mt-[0.8rem] text-[1.4rem] font-semibold text-sub">굵은 테두리는 오늘 이야기한 프로젝트</p>
          </div>
        </motion.div>
      </div>
    </Body>
  );
}

export const WALL: SlideDef[] = [
  {
    id: 'wall',
    section: 'wall',
    title: '그 밖에도',
    steps: WAVES + 1,
    rail: 'none',
    notes:
      '그 밖에도 이런 문제들을 풀었어요. 학과와 학생들의 불편,\n(넘기며) 기업·연구소와 가족 회사,\n(넘기며) 친구들과의 취미, 서비스,\n(넘기며) 해커톤과 공모전, 논문,\n(넘기며) 수업 과제와 교육, 그리고 제가 일하는 방식까지.\n(넘기며) 2024년부터 참여한 프로젝트들이에요. 아이디어만 낸 공모전, 조금 거든 해커톤도 있어요. 문제는 어디에나 있었어요.',
    Component: Wall,
  },
];

export const WALL_COUNT = CARDS.length;
