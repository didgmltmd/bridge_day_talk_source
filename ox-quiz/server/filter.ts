// 닉네임·질문의 금칙어 검사. 질문은 걸리면 숨기지 않고 '검토 필요'로 돌려 진행자가 고른다.

const BAD_WORDS = [
  '시발', '씨발', '씨빨', '시빨', 'ㅅㅂ', 'ㅆㅂ', 'ㅅ1ㅂ', '십알', '씹', '병신', '븅신', 'ㅂㅅ', '좆', 'ㅈ같', '존나', '졸라', 'ㅈㄴ',
  '개새', '새끼', '쌔끼', '니애미', '느금', '엠창', '지랄', 'ㅈㄹ', '염병', '닥쳐', '꺼져', '미친놈', '미친년', '또라이',
  // '보지'·'자지'는 "보지 마세요", "자지 않고" 같은 평범한 말에 걸려서 뺐다
  '섹스', 'tlqkf', 'qudtls', 'fuck', 'shit', 'bitch', 'sex', 'porn',
];

/** 띄어쓰기·숫자·기호를 끼워 넣어 피해 가는 것을 막으려고 비교 전에 걷어 낸다 */
function squash(text: string): string {
  return text.toLowerCase().replace(/[\s0-9._\-~!@#$%^&*()+=|\\/,<>?'"`:;[\]{}·•ㆍ]/g, '');
}

export function hasBadWord(text: string): boolean {
  const s = squash(text);
  return BAD_WORDS.some((w) => s.includes(w));
}

/**
 * 보이지 않는 글자(제어 문자, 폭 없는 공백, 줄 구분자, BOM)를 지운다.
 * 정규식 이스케이프 대신 코드 값으로 적는다(편집 도구가 이스케이프를 실제 글자로 바꿔 깨뜨린 적이 있다).
 */
const INVISIBLE: readonly [number, number][] = [
  [0x00, 0x08],
  [0x0b, 0x0c],
  [0x0e, 0x1f],
  [0x7f, 0x7f],
  [0x200b, 0x200f],
  [0x2028, 0x2029],
  [0xfeff, 0xfeff],
];

function isInvisible(code: number): boolean {
  return INVISIBLE.some(([from, to]) => code >= from && code <= to);
}

/** 앞뒤 공백을 지우고, 연달은 공백·줄바꿈을 하나로 줄인다 */
export function tidy(text: string): string {
  let out = '';
  for (const ch of text) {
    if (!isInvisible(ch.codePointAt(0) ?? 0)) out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** 화면에 보이는 글자 수(한글 한 글자 = 1, 이모지 하나 = 1) */
export function visibleLength(text: string): number {
  return Array.from(text).length;
}
