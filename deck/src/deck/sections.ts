import { PUBLIC_BUILD } from '../config';
import type { SectionId, Stage } from './types';

export interface SectionMeta {
  label: string;
  /** 로드맵 구간 번호 */
  no?: string;
  /** 로드맵 위 이름: 나 → 학교 → 기업 → 내 서비스 */
  node?: string;
  accent: string;
}

export const SECTIONS: Record<SectionId, SectionMeta> = {
  intro: { label: '여는 말', accent: '#38bdf8' },
  game: { label: '게임', no: '01', node: '나', accent: '#a78bfa' },
  festival: { label: '축제 키오스크', no: '02', node: '학교', accent: '#fb923c' },
  petro: { label: '석유한잔', no: '03', node: '기업', accent: '#34d399' },
  geul: { label: '글자리', no: '04', node: '내 서비스', accent: '#38bdf8' },
  wall: { label: '그 밖에도', accent: '#818cf8' },
  closing: { label: '맺음', accent: '#38bdf8' },
};

/** 로드맵 순서(공개본에는 석유한잔이 없다) */
export const ROAD: SectionId[] = PUBLIC_BUILD ? ['game', 'festival', 'geul'] : ['game', 'festival', 'petro', 'geul'];

// 구간 번호(01, 02, …)는 로드맵 순서로 다시 매긴다
for (const [i, id] of ROAD.entries()) SECTIONS[id].no = String(i + 1).padStart(2, '0');

export const STAGES: { id: Stage; label: string; verb: string }[] = [
  { id: 'find', label: '발견', verb: '문제를 찾고' },
  { id: 'define', label: '정의', verb: '다시 정의하고' },
  { id: 'solve', label: '해결', verb: '해결하고' },
  { id: 'iterate', label: '고치기', verb: '써 보며 고친다' },
];
