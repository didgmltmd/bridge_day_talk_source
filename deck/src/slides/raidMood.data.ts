// 인벤 민심 분석기 장에 쓰는 수치. 그래프에 필요한 점만 남긴 요약값이다(원자료 아님).
//
// 출처: RAIDROOM 운영 DB(inven_posts) 보존 사본, 2026-12-04 읽기 전용으로 집계.
//  - 수집: 인벤 로스트아크 자유게시판 새 글 제목을 20분마다 모음(본문 없음). 첫 수집 2026-10-26 13:05,
//    마지막 수집 2026-11-10 16:03(KST). 시각이 있는 글 52,946개 + 추천 목록에서만 본 날짜뿐인 글 441개 = 53,387개.
//  - 분류: 전부 AI 라벨(labeled_by = 'AI')이라, 앱의 negativeShare()(apps/server/src/services/inven-mood.ts)의
//    보정은 적용되지 않고 '부정 글 수 ÷ 전체 글 수'와 같다. 시각이 있는 글만 KST 날짜로 묶었다(앱 화면과 같은 방식).
//  - 10/25(수집 시작 전날 오후부터)와 11/10(16시에 수집 종료)은 하루가 다 차지 않아 그래프에서 뺐다.
//
// 라방 날짜 출처
//  - 10/29(목) '로스트아크 이대로 괜찮은가'(로이괜): 인벤 기사 https://www.inven.co.kr/webzine/news/?news=322753 ,
//    게임메카 https://www.gamemeca.com/view.php?gid=1782680 (전재학 디렉터 사임, 이병탁 디렉터 지명)
//  - 11/6(금) 8주년 기념 라이브(이병탁 디렉터): Inven Global https://www.invenglobal.com/articles/28281/single-player-content-as-the-goal-of-progression-director-byung-tak-lee-hosts-lost-ark-8th-anniversary-stream ,
//    루리웹 정리글 https://m.ruliweb.com/pc/board/1003/read/2358897 (골드 획득 6캐릭터 제한 완화 등)

/** 일별 부정 비율(%)과 글 수. 날짜는 KST */
export const MOOD_DAILY: { day: string; neg: number; posts: number }[] = [
  { day: '10/26', neg: 24.6, posts: 3591 },
  { day: '10/27', neg: 22.8, posts: 3147 },
  { day: '10/28', neg: 39.5, posts: 3495 },
  { day: '10/29', neg: 30.3, posts: 7096 },
  { day: '10/30', neg: 28.8, posts: 5715 },
  { day: '10/31', neg: 26.6, posts: 2958 },
  { day: '11/1', neg: 29.3, posts: 2282 },
  { day: '11/2', neg: 29.1, posts: 3125 },
  { day: '11/3', neg: 25.9, posts: 2799 },
  { day: '11/4', neg: 23.9, posts: 2874 },
  { day: '11/5', neg: 26.0, posts: 2339 },
  { day: '11/6', neg: 18.9, posts: 4211 },
  { day: '11/7', neg: 13.9, posts: 2530 },
  { day: '11/8', neg: 13.7, posts: 1859 },
  { day: '11/9', neg: 11.5, posts: 2555 },
];

/** 그래프에 세로선으로 표시할 라방(MOOD_DAILY의 day와 같은 표기) */
export const MOOD_LIVES: { day: string; name: string }[] = [
  { day: '10/29', name: '로이괜 라방' },
  { day: '11/6', name: '8주년 라방' },
];

/**
 * 가장 크게 끓은 날: 10/28(수, 로이괜 하루 전). 2026-12-05 같은 DB 사본으로 다시 집계.
 * - 전날 10/27: 3,147개 중 부정 717개 22.8% → 10/28: 3,495개 중 부정 1,379개 39.5%
 * - 그날 10추 이상 인기글 98개 중 부정 53.1%
 * - 그날 추천 많은 글: '로이괜에서 절대 언급 안 할 패치들 모음'(353추), '로이괜이 잘된다고 해도 칭찬해주면 안됨'(211추)
 * 8주년 라방(11/6) 뒤 부정 글 비율이 낮아진 것은 '민심이 좋아졌다'로 단정하지 않는다(2026-12-05 주인 판단:
 * 그럴 리 없다). 제목만 보는 지표라, 장에서는 라방 시점 표시만 하고 해석은 하지 않는다.
 */
export const MOOD_SPIKE = { day: '10/28', before: 22.8, after: 39.5, popular: 53.1 } as const;

/** 모은 제목 수(시각 없는 글 포함) */
export const MOOD_TITLES = 53387;

/** 11/6 19시 한 시간에 올라온 글 수, 그리고 11/1~5 같은 19시 평균 */
export const MOOD_LIVE_HOUR = { posts: 941, usual: 109 } as const;
