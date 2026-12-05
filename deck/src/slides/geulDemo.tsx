// 글자리 · 실제 시연 영상: 양식함의 빈 추진 계획서(5쪽)에 한 문장으로 부탁하면 AI가 끝까지 써 내려간다.
// '이렇다 저렇다' 설명(geul-flow) 대신 실제 화면을 보여 준다(2026-12-05 주인 요청).
// 영상은 2026-12-05 geuljari.com 관리자 계정으로 녹화(AI는 Claude, 590초 작업). 작업 구간은 30배 빨리 감기.

import { useEffect, useRef } from 'react';
import { asset } from '../config';
import type { SlideDef, SlideProps } from '../deck/types';
import { Reveal } from '../ui/motion';
import { Body, Step, Title } from './kit';

/** 영상 파일(public/assets 아래). 문서 화면만 찍혀 개인정보가 없어 공개본에도 넣는다 */
export const GEUL_DEMO_SRC = 'geul/demo.mp4';

function Demo({ step }: SlideProps) {
  const video = useRef<HTMLVideoElement>(null);
  // 장이 열리면 처음부터 재생(앞뒤로 오가도 다시 처음부터)
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play().catch(() => {});
  }, []);
  return (
    <Body className="flex flex-col">
      <Title text="빈 계획서, *한 문장*이면 끝까지 씁니다" className="text-[4.4rem]" />
      <Reveal delay={0.4} className="mt-[1rem] text-[1.8rem] font-semibold text-sub">
        실제 화면 · geuljari.com · 10분 작업을 30배 빨리 감기
      </Reveal>
      <Step on={step >= 0} delay={0.3} y={30} className="mt-[2.4rem] flex min-h-0 flex-1 justify-center">
        <video
          ref={video}
          src={asset(GEUL_DEMO_SRC)}
          muted
          playsInline
          preload="auto"
          className="h-full max-h-full rounded-[1.6rem] object-contain shadow-[0_3rem_6rem_-1.5rem_rgb(0_0_0/0.7)] ring-1 ring-white/10"
          aria-label="글자리 시연: 빈 추진 계획서에 한 문장으로 부탁하자 AI가 목적·일정표·예산까지 채운다"
        />
      </Step>
    </Body>
  );
}

export const GEUL_DEMO: SlideDef[] = [
  {
    id: 'geul-demo',
    section: 'geul',
    title: '해결',
    stage: 'solve',
    steps: 1,
    notes: '말로 설명하는 것보다 실제로 보여 드릴게요. 양식함에 있는 빈 추진 계획서 5쪽짜리에, 신입생 30명 대상으로 3월부터 6월까지 매주 목요일, 일정표와 예산까지 써 달라고 한 문장으로 부탁했어요.\n(영상) AI가 양식 구조부터 파악하고, 화면이 AI를 따라가면서 목적, 대상, 일정표, 프로그램 표, 예산까지 칸을 채워 나가요. 실제로는 10분 걸린 작업을 30배 빨리 감았어요.\n마지막엔 표가 밀리거나 잘린 곳이 없는지 스스로 다시 확인하고, 한글 파일 그대로 받을 수 있어요.',
    Component: Demo,
  },
];
