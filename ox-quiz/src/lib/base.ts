/**
 * 지금 화면이 올라가 있는 경로의 폴더 부분. Funnel 아래(/ox/)든 이 PC(/)든 같은 결과물이 돌게 한다.
 * /ox/ → /ox/, /ox/stage → /ox/, / → /, /stage → /
 */
export function basePath(): string {
  const p = window.location.pathname;
  return p.endsWith('/') ? p : p.slice(0, p.lastIndexOf('/') + 1);
}

export function pageUrl(page: '' | 'stage' | 'host'): string {
  return `${window.location.origin}${basePath()}${page}`;
}

/** 화면에 크게 보여 줄 짧은 주소: https:// 와 끝의 / 를 뗀다 */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}
