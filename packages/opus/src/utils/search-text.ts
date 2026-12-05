const hangulInitials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const initialQueryPattern = new RegExp(`^[${hangulInitials}\\u1100-\\u1112]+$`, "u");

function toHangulInitials(text: string): string {
  return text.replace(/[\u1100-\u1112\uAC00-\uD7A3]/gu, character => {
    const code = character.charCodeAt(0);
    const index = code < 0xAC00 ? code - 0x1100 : Math.floor((code - 0xAC00) / (21 * 28));
    return hangulInitials[index]!;
  });
}

/** 대소문자를 구분하지 않고 검색어가 텍스트에 포함되는지 확인합니다. 한글 초성만 입력하면 공백을 무시하고 연속된 초성을 찾습니다. */
export function isSearchMatch(text: string, query: string): boolean {
  const term = query.trim().normalize("NFC").toLocaleLowerCase();
  if (!term) return true;

  const value = text.normalize("NFC").toLocaleLowerCase();
  if (value.includes(term)) return true;

  const initials = term.replace(/\s+/gu, "");
  return initialQueryPattern.test(initials)
    && toHangulInitials(value.replace(/\s+/gu, "")).includes(toHangulInitials(initials));
}
