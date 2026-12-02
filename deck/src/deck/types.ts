import type { ComponentType } from 'react';

export type SectionId = 'intro' | 'game' | 'festival' | 'petro' | 'geul' | 'wall' | 'closing';

/** 해결사의 4단계: 발견 → 정의 → 해결 → 고치기 */
export type Stage = 'find' | 'define' | 'solve' | 'iterate';

export interface SlideProps {
  /** 지금 몇 번째 동작까지 보여 줄지(0부터) */
  step: number;
}

export interface SlideDef {
  id: string;
  section: SectionId;
  /** 머리글에 보일 장 제목. 구간 첫 장은 크게 따로 보여 주므로 비운다 */
  title?: string;
  /** 4단계 띠에서 강조할 단계 */
  stage?: Stage;
  /** 4단계 띠: all = 네 단계 모두 켜기, plain = 보이되 강조 없음, none = 숨기기 */
  rail?: 'all' | 'plain' | 'none';
  /** 구간 첫 장(머리글 대신 큰 제목) */
  opener?: boolean;
  /** 클리커로 넘길 동작 수(1이면 한 번에 다 보임) */
  steps: number;
  /** 발표자 창에 보일 대본·메모 */
  notes: string;
  /** 미리 받아 둘 이미지 */
  images?: string[];
  Component: ComponentType<SlideProps>;
}
