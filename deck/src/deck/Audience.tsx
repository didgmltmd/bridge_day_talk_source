import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { CONFIG } from '../config';
import { EASE } from '../ui/motion';
import { Background } from './Background';
import { Chrome } from './Chrome';
import { PREV_KEYS, useDeck, useDeckKeys } from './DeckContext';
import { Overview } from './Overview';
import { SECTIONS } from './sections';
import { SlideHost } from './SlideHost';

/** 16:9 판을 창에 맞추고, 판 너비에 맞춰 1rem 크기를 정한다(1920px일 때 16px) */
function fit() {
  const w = Math.min(window.innerWidth, (window.innerHeight * 16) / 9);
  const h = (w * 9) / 16;
  document.documentElement.style.fontSize = `${w / 120}px`;
  return { w, h };
}

/** 발표자 창을 연다. 지금 주소의 설정(?quiz 등)과 위치(#/장/동작)를 그대로 넘긴다 */
export function openPresenter() {
  const params = new URLSearchParams(window.location.search);
  params.set('presenter', '');
  window.open(`${window.location.pathname}?${params.toString()}${window.location.hash}`, 'bridge-day-presenter', 'width=1440,height=900');
}

/**
 * 마지막 장 다음의 OX 퀴즈 무대.
 * - 같은 출처(퀴즈 서버가 덱도 내줄 때): 이 문서 안 iframe으로 띄운다. 문서가 바뀌지 않아 전체 화면이 유지되고,
 *   클리커의 '다음'을 무대에 건넨다(무대는 진행 열쇠가 있으면 클리커 키로 퀴즈를 넘긴다).
 *   한 번 띄운 무대는 마지막 장으로 돌아와도 닫지 않고 숨겨 둔다(퀴즈 연결 유지).
 * - 다른 출처: 덮개를 띄운 뒤 무대 주소로 이동한다. 뒤로 가기로 돌아오면 덮개를 걷는다.
 */
function QuizStage() {
  const deck = useDeck();
  const frame = useRef<HTMLIFrameElement>(null);
  const [mounted, setMounted] = useState(deck.stage);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(deck);
  latest.current = deck;

  useEffect(() => {
    if (deck.stage) setMounted(true);
  }, [deck.stage]);

  // 다른 출처: 잠깐 덮개를 보여 준 뒤 이동
  useEffect(() => {
    if (CONFIG.quiz.embed || !deck.stage) return;
    const t = window.setTimeout(() => window.location.assign(CONFIG.quiz.stageUrl), 900);
    return () => window.clearTimeout(t);
  }, [deck.stage]);

  // 뒤로 가기 캐시(bfcache)에서 되살아나면 무대 상태를 푼다(덮개가 남아 화면을 가리지 않게)
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) latest.current.closeStage();
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // '다음'을 무대에 건넨다. 무대는 클리커 키(→)를 듣고 퀴즈를 넘긴다
  const handed = useRef(deck.stageNext);
  useEffect(() => {
    if (deck.stageNext === handed.current) return;
    handed.current = deck.stageNext;
    const body = frame.current?.contentDocument?.body;
    if (!deck.stage || !body) return;
    body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', bubbles: true, cancelable: true }));
  }, [deck.stageNext, deck.stage]);

  // 무대를 눌러 초점이 무대로 가도 '이전'·화면 가리기는 덱이 받는다('다음'은 무대가 직접 받는다)
  const onLoad = () => {
    setLoaded(true);
    const win = frame.current?.contentWindow;
    if (!win) return;
    try {
      win.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
        if (PREV_KEYS.includes(e.key)) {
          e.preventDefault();
          latest.current.prev();
        } else if (e.key === 'b' || e.key === 'B' || e.key === '.') latest.current.toggleBlack();
      });
    } catch {
      /* 다른 출처로 바뀐 경우: 덱 키만 쓴다 */
    }
  };

  if (!CONFIG.quiz.embed) {
    return (
      <AnimatePresence>
        {deck.stage && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-night"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            <p className="text-[2.4rem] font-bold text-sub">OX 퀴즈로 넘어가는 중…</p>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-night"
      data-stage={deck.stage ? 'open' : 'closed'}
      aria-hidden={!deck.stage}
      initial={false}
      animate={{ opacity: deck.stage ? 1 : 0 }}
      transition={{ duration: 0.7, ease: EASE }}
      style={{ pointerEvents: deck.stage ? 'auto' : 'none' }}
    >
      {mounted && (
        <iframe
          ref={frame}
          src={CONFIG.quiz.stageUrl}
          title="OX 퀴즈 무대"
          allow="fullscreen"
          tabIndex={deck.stage ? 0 : -1}
          className="h-full w-full border-0"
          onLoad={onLoad}
        />
      )}
      {deck.stage && !loaded && <p className="absolute inset-0 flex items-center justify-center text-[2.4rem] font-bold text-sub">OX 퀴즈 무대를 여는 중…</p>}
    </motion.div>
  );
}

/**
 * 청중 화면(프로젝터).
 * 키: → / PageDown 다음, ← 이전, F 전체 화면, P 발표자 창, O 전체 보기, B 화면 가리기, Q 퀴즈 무대 새 탭.
 */
export function Audience() {
  const deck = useDeck();
  const [size, setSize] = useState(fit);
  const [overview, setOverview] = useState(false);
  const swipe = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setSize(fit());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 이미지는 처음에 미리 받아 둔다(넘길 때 빈 칸이 보이지 않게)
  useEffect(() => {
    for (const s of deck.slides) {
      for (const src of s.images ?? []) {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      }
    }
  }, [deck.slides]);

  useDeckKeys((e) => {
    const key = e.key.toLowerCase();
    if (overview && e.key === 'Escape') {
      setOverview(false);
      return true;
    }
    if (key === 'f') {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => undefined);
      return true;
    }
    if (key === 'p') {
      openPresenter();
      return true;
    }
    if (key === 'o') {
      setOverview((v) => !v);
      return true;
    }
    if (key === 'q' && CONFIG.quiz.enabled) {
      window.open(CONFIG.quiz.stageUrl, '_blank', 'noopener');
      return true;
    }
    return overview; // 전체 보기 중에는 넘기지 않는다
  });

  const slide = deck.slides[deck.index];
  return (
    <div
      className="flex h-screen w-screen items-center justify-center bg-night select-none"
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') swipe.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (swipe.current === null) return;
        const dx = e.clientX - swipe.current;
        swipe.current = null;
        if (Math.abs(dx) > 60) (dx < 0 ? deck.next : deck.prev)();
      }}
    >
      <div
        className="deck-canvas relative overflow-hidden"
        style={{ width: size.w, height: size.h, ['--accent' as string]: SECTIONS[slide.section].accent }}
      >
        <LayoutGroup>
          <Background section={slide.section} />
          <SlideHost />
          <Chrome />
        </LayoutGroup>
        <AnimatePresence>{overview && <Overview onClose={() => setOverview(false)} />}</AnimatePresence>
      </div>
      {CONFIG.quiz.enabled && <QuizStage />}
      <AnimatePresence>
        {deck.black && (
          <motion.div data-black className="fixed inset-0 z-[60] bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
        )}
      </AnimatePresence>
    </div>
  );
}
