// 입장 정보·진행 열쇠 저장. 이 탭의 메모리 사본을 기준으로 쓰고, localStorage는 새로고침용 보조로 쓴다.
// 사생활 보호 모드 등에서 localStorage가 막혀도 연결이 끊겼다 붙을 때 같은 사람으로 이어진다.

const memory = new Map<string, string>();

export function readText(key: string): string | null {
  const inMemory = memory.get(key);
  if (inMemory !== undefined) return inMemory;
  try {
    const saved = window.localStorage.getItem(key);
    if (saved !== null) memory.set(key, saved);
    return saved;
  } catch {
    return null;
  }
}

export function writeText(key: string, value: string): void {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 새로고침하면 사라지지만, 이 탭에서는 계속 이어진다 */
  }
}

export function removeText(key: string): void {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* 무시 */
  }
}

export function readJson<T>(key: string): T | null {
  const raw = readText(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  writeText(key, JSON.stringify(value));
}
