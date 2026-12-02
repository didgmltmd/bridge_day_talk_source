import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { CONFIG, PUBLIC_BUILD } from '../config';
import { Background } from './Background';
import { useDeck, useDeckKeys } from './DeckContext';
import { SECTIONS } from './sections';
import type { SlideDef } from './types';

/** 발표자 창의 미리보기: 1920×1080 판을 상자에 맞게 줄여 보여 준다(움직임 없이 마지막 모습) */
function Preview({ slide, step, label, empty }: { slide: SlideDef | null; step: number; label: string; empty?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(0.3);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setK(entry.contentRect.width / 1920));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const Slide = slide?.Component;
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-faint">{label}</p>
      <div ref={box} className="relative aspect-video w-full overflow-hidden rounded-xl bg-night ring-1 ring-line">
        {slide && Slide ? (
          <div
            className="deck-canvas absolute top-0 left-0"
            style={{ width: 1920, height: 1080, transform: `scale(${k})`, transformOrigin: 'top left', ['--accent' as string]: SECTIONS[slide.section].accent }}
          >
            <MotionConfig reducedMotion="always">
              <Background section={slide.section} still />
              <div className="absolute inset-0">
                <Slide step={step} />
              </div>
            </MotionConfig>
          </div>
        ) : (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-base leading-relaxed text-sub">{empty}</p>
        )}
      </div>
    </div>
  );
}

function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 같은 출처의 무대가 진행 열쇠를 읽을 수 있는지(진행 콘솔을 이 브라우저·이 주소로 한 번 열었는지) */
function useHostKeyReady(): boolean {
  const read = () => {
    try {
      return Boolean(window.localStorage.getItem(CONFIG.quiz.hostKeyName));
    } catch {
      return false;
    }
  };
  const [ready, setReady] = useState(read);
  useEffect(() => {
    const update = () => setReady(read());
    window.addEventListener('storage', update);
    window.addEventListener('focus', update);
    const id = window.setInterval(update, 3000);
    return () => {
      window.removeEventListener('storage', update);
      window.removeEventListener('focus', update);
      window.clearInterval(id);
    };
  }, []);
  return ready;
}

/** 발표자 창: 지금 장, 다음 동작, 대본 메모, 지난 시간. 청중 화면과 같이 넘어간다 */
export function Presenter() {
  const { slides, index, step, next, prev, globalStep, totalSteps, black, stage, toggleBlack, closeStage } = useDeck();
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const keyReady = useHostKeyReady();
  useDeckKeys((e) => {
    if (e.key.toLowerCase() === 't') {
      setStarted(Date.now());
      return true;
    }
    return false;
  });
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  // 처음 넘기는 순간부터 시간을 잰다
  useEffect(() => {
    if (started === null && globalStep > 1) setStarted(Date.now());
  }, [globalStep, started]);
  useEffect(() => {
    document.documentElement.style.fontSize = '16px';
    document.title = '발표자 창 · 개발자가 아니라 해결사다';
  }, []);

  const slide = slides[index];
  const last = index === slides.length - 1 && step === slide.steps - 1;
  const upcoming: { slide: SlideDef | null; step: number } =
    step < slide.steps - 1 ? { slide, step: step + 1 } : index < slides.length - 1 ? { slide: slides[index + 1], step: 0 } : { slide: null, step: 0 };
  const quizNote = !CONFIG.quiz.enabled
    ? '마지막 장이에요.'
    : CONFIG.quiz.embed
    ? keyReady
      ? '다음을 누르면 청중 화면에 OX 퀴즈 무대가 떠요. 그 뒤로는 다음을 누를 때마다 퀴즈가 넘어가요.'
      : '다음을 누르면 OX 퀴즈 무대가 떠요. 클리커로 퀴즈를 넘기려면 진행 열쇠가 필요해요(아래 안내).'
    : '다음을 누르면 청중 화면이 OX 퀴즈 무대 주소로 이동해요(이때 전체 화면이 풀려요).';

  return (
    <div className="flex h-screen flex-col gap-4 bg-night p-5 text-ink" style={{ fontSize: 16 }}>
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="h-3 w-3 rounded-full" style={{ background: SECTIONS[slide.section].accent }} />
          <span className="text-lg font-bold">{stage ? 'OX 퀴즈' : SECTIONS[slide.section].label}</span>
          <span className="text-sub">
            {stage ? '청중 화면에 퀴즈 무대가 떠 있어요' : `${index + 1} / ${slides.length} 장 · 동작 ${step + 1} / ${slide.steps}`}
          </span>
          {black && (
            <button type="button" onClick={toggleBlack} className="rounded-full bg-x/15 px-3 py-1 text-sm font-bold text-x ring-1 ring-x/40">
              청중 화면 가림 중 · B로 풀기
            </button>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sub tabular-nums">전체 {Math.round((globalStep / totalSteps) * 100)}%</span>
          <button type="button" onClick={() => setStarted(Date.now())} className="rounded-lg bg-surface px-3 py-1.5 text-sm font-semibold hover:bg-raised">
            시간 다시 재기 (T)
          </button>
          <span className="text-3xl font-extrabold tabular-nums">{started ? clock(now - started) : '00:00'}</span>
        </div>
      </header>
      {CONFIG.quiz.embed && !keyReady && (
        <p className="rounded-xl bg-warn/10 px-4 py-3 text-[15px] leading-relaxed text-warn ring-1 ring-warn/30">
          이 브라우저에 퀴즈 진행 열쇠가 없어요. 클리커로 퀴즈를 넘기려면 같은 브라우저에서{' '}
          <b className="font-bold">{new URL('host', CONFIG.quiz.stageUrl).href}</b> 을 열어 열쇠를 한 번 넣어 두세요. 진행 콘솔에서 직접 넘겨도 돼요.
        </p>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-[1.55fr_1fr] gap-5">
        <div className="flex min-h-0 flex-col gap-4">
          {stage ? (
            <div>
              <p className="mb-2 text-[13px] font-semibold text-faint">지금</p>
              <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-xl bg-surface p-8 text-center ring-1 ring-brand/40">
                <p className="text-3xl font-extrabold">OX 퀴즈 무대</p>
                <p className="text-lg leading-relaxed text-sub">→ 퀴즈 넘기기 · ← 마지막 장으로 돌아가기</p>
              </div>
            </div>
          ) : (
            <Preview slide={slide} step={step} label="지금" />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={stage ? closeStage : prev} className="h-12 flex-1 rounded-xl bg-surface text-base font-bold hover:bg-raised">
              {stage ? '← 슬라이드로' : '← 이전'}
            </button>
            <button type="button" onClick={next} className="h-12 flex-[2] rounded-xl bg-brand text-base font-extrabold text-night">
              {stage ? '퀴즈 넘기기 →' : last ? (CONFIG.quiz.enabled ? 'OX 퀴즈 무대 →' : '마지막 장') : '다음 →'}
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-4">
          <Preview slide={stage ? null : upcoming.slide} step={upcoming.step} label="다음" empty={stage ? '퀴즈가 끝나면 무대에서 바로 질문을 받아요.' : quizNote} />
          {!PUBLIC_BUILD && (
            <div className="min-h-0 flex-1 overflow-y-auto rounded-xl bg-surface p-5">
              <p className="mb-2 text-[13px] font-semibold text-faint">메모</p>
              <p className="text-[22px] leading-[1.6] font-medium whitespace-pre-line">{slide.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
