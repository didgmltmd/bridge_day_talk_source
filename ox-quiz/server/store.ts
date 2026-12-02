import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { GameSnapshot } from './game.js';

/** 저장된 진행 상태를 읽는다. 깨진 파일은 옆에 옮겨 두고 새로 시작한다(덮어써서 잃지 않게) */
export function loadSnapshot(file: string, log: (msg: string) => void): GameSnapshot | null {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as GameSnapshot;
  } catch (err) {
    const broken = file.replace(/\.json$/, '') + `.broken-${Date.now()}.json`;
    try {
      renameSync(file, broken);
    } catch {
      /* 옮기지 못해도 새로 시작은 한다 */
    }
    log(`저장된 상태를 읽지 못해 새로 시작해요 (${(err as Error).message}). 원본: ${broken}`);
    return null;
  }
}

/** 쓰다가 꺼져도 반쯤 쓴 파일이 남지 않게 임시 파일에 쓰고 바꿔 끼운다 */
export function saveSnapshot(file: string, snap: GameSnapshot): void {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(snap));
  renameSync(tmp, file);
}
