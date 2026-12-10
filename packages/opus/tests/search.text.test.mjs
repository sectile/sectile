import assert from "node:assert/strict";
import test from "node:test";
import { isSearchMatch } from "@connextable/ui";

test("text search supports ordinary substrings and contiguous Korean initials", () => {
  const matches = [
    ["Cloud Console", "  CLoud  "],
    ["검증", "증"],
    ["검증 환경", "ㄱㅈ ㅎㄱ"],
    ["검증".normalize("NFD"), "ᄀᄌ"],
    ["까치", "ㄲㅊ"],
    ["운영", "  "],
  ];
  for (const [text, query] of matches) assert.equal(isSearchMatch(text, query), true, `${text} / ${query}`);

  const misses = [
    ["검증", "겸징"],
    ["검증 환경", "ㄱㅎ"],
    ["까치", "ㄱㅊ"],
    ["Deployment", "ㄷ"],
  ];
  for (const [text, query] of misses) assert.equal(isSearchMatch(text, query), false, `${text} / ${query}`);
});
