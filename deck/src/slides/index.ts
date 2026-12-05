import { PUBLIC_BUILD } from '../config';
import type { SlideDef } from '../deck/types';
import { CLOSING } from './closing';
import { FESTIVAL } from './festival';
import { GAME } from './game';
import { GEUL } from './geul';
import { GEUL_DEMO } from './geulDemo';
import { INTRO } from './intro';
import { PETRO } from './petro';
import { RAID_MOOD } from './raidMood';
import { WALL } from './wall';

/** 발표 순서: 여는 말 → 나(게임) → 학교(축제) → 기업(석유한잔) → 내 서비스(글자리) → 그 밖에도 → 맺음·OX 퀴즈 */
// 공개본(GitHub Pages): 석유한잔 구간과 OX 퀴즈 장을 뺀다. './petro'는 공개본 빌드에서 빈 목록으로 바뀐다(vite.config.ts).
export const SLIDES: SlideDef[] = [
  ...INTRO,
  // RAIDROOM: '두 번 만들었다' 뒤, 교훈 앞에 인벤 민심 분석기
  ...GAME.slice(0, -1),
  ...RAID_MOOD,
  ...GAME.slice(-1),
  ...FESTIVAL,
  ...PETRO,
  // 글자리: '해결' 설명 장(geul-flow) 대신 실제 시연 영상
  ...GEUL.flatMap((s) => (s.id === 'geul-flow' ? GEUL_DEMO : [s])),
  ...WALL,
  ...(PUBLIC_BUILD ? CLOSING.filter((s) => s.id !== 'quiz') : CLOSING),
];
