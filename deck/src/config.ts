// 발표 정보와 OX 퀴즈 주소.
// - ?quiz=https://…/ox/  청중이 QR로 들어올 주소(공개 주소)
// - ?stage=…             마지막 장 다음에 띄울 무대 주소(보통은 자동)
//
// 공개본(`npm run build:pages`, GitHub Pages)에는 퀴즈 주소를 넣지 않는다.
// 이 PC의 테일넷 주소가 공개 페이지에 새지 않게 하고, 퀴즈 서버가 없는 곳에서 QR·무대 이동을 끈다.

/** GitHub Pages 공개본으로 빌드했나(발표자 메모·석유한잔 구간·OX 퀴즈가 빠진다) */
export const PUBLIC_BUILD = import.meta.env.MODE === 'pages';
const DEFAULT_QUIZ = PUBLIC_BUILD ? '' : 'https://pc1.tail23f008.ts.net/ox/';

const params = new URLSearchParams(window.location.search);
const rawQuiz = params.get('quiz') ?? DEFAULT_QUIZ;
const quizBase = rawQuiz ? rawQuiz.replace(/\/?$/, '/') : '';

// 퀴즈 서버가 덱을 함께 내주면(http://127.0.0.1:8799/deck/) 무대도 같은 서버의 /stage 를 쓴다
const servedByQuiz = /\/deck\/(index\.html)?$/.test(window.location.pathname);
const stageUrl = quizBase
  ? new URL(params.get('stage') ?? (servedByQuiz ? '../stage' : `${quizBase}stage`), window.location.href).href
  : '';

export const CONFIG = {
  event: 'BRIDGE DAY 2026',
  slot: '선배 포트폴리오',
  presenter: '양희승',
  dept: 'AI소프트웨어학과',
  quiz: {
    /** 퀴즈를 쓰나(주소가 없으면 QR을 감추고, 마지막 장 다음에 무대로 넘어가지 않는다) */
    enabled: !PUBLIC_BUILD && Boolean(quizBase),
    /** 청중이 QR로 들어올 주소 */
    joinUrl: quizBase,
    /** 마지막 장에서 넘어갈 무대 화면 */
    stageUrl,
    /**
     * 무대가 덱과 같은 출처면 덱 안에 iframe으로 띄운다: 전체 화면이 유지되고 클리커의 '다음'이 무대로 이어진다.
     * 출처가 다르면 무대 주소로 이동한다(이때는 전체 화면이 풀린다).
     */
    embed: Boolean(stageUrl) && new URL(stageUrl).origin === window.location.origin,
    /** 진행 콘솔이 진행 열쇠를 저장하는 이름(ox-quiz/src/host/keys.ts 와 같아야 한다) */
    hostKeyName: 'oxq:hostKey',
  },
} as const;

/** public/assets 아래 파일 주소(배포 경로가 바뀌어도 맞게) */
export function asset(path: string): string {
  return `${import.meta.env.BASE_URL}assets/${path}`;
}
