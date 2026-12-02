import type { SlideDef } from '../deck/types';
import { CLOSING } from './closing';
import { FESTIVAL } from './festival';
import { GAME } from './game';
import { GEUL } from './geul';
import { INTRO } from './intro';
import { PETRO } from './petro';
import { WALL } from './wall';

/** 발표 순서: 여는 말 → 나(게임) → 학교(축제) → 기업(석유한잔) → 내 서비스(글자리) → 그 밖에도 → 맺음·OX 퀴즈 */
export const SLIDES: SlideDef[] = [...INTRO, ...GAME, ...FESTIVAL, ...PETRO, ...GEUL, ...WALL, ...CLOSING];
