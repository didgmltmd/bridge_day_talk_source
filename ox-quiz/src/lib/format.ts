/** 응답 시간 합: 12.3초 */
export function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}초`;
}

/** 질문이 언제 왔는지: 방금 / 3분 전 */
export function ago(createdAt: number, now: number): string {
  const diff = Math.max(0, now - createdAt);
  if (diff < 60_000) return '방금';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes}분 전`;
  return `${Math.floor(minutes / 60)}시간 전`;
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}
