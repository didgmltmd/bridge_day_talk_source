// 공개본(GitHub Pages) 빌드에서 './petro' 대신 쓰는 빈 목록.
// 석유한잔(이래가꼬) 구간의 글·수치·그림이 공개본 JS에 아예 들어가지 않게 한다(vite.config.ts 의 alias).
import type { SlideDef } from '../deck/types';

export const PETRO: SlideDef[] = [];
