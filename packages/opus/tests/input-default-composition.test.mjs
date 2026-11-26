import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { renderedElements } from "./rendered-elements.mjs";
import {
  CheckboxGroup as UICheckboxGroup, ColorPicker as UIColorPicker, Combobox as UICombobox, Editable as UIEditable, FieldClear as UIFieldClear, FileUpload as UIFileUpload, Listbox as UIListbox, NumberField as UINumberField,
  PinInput as UIPinInput, QuantityField as UIQuantityField, Rating as UIRating, SpinButton as UISpinButton, TagsInput as UITagsInput, ToggleGroup as UIToggleGroup, TreeSelect as UITreeSelect,
} from "@connextable/ui";

function render(component, props, slots) {
  return renderToString(createSSRApp({ render: () => h(component, props, slots) }));
}

test("PIN length controls how many inputs render, including with clearing enabled", async () => {
  const standard = await render(UIPinInput, { label: "인증 코드" });
  assert.equal([...standard.matchAll(/<input[^>]*type="text"/g)].length, 6);
  const masked = await render(UIPinInput, { length: 4, defaultValue: "2846", mask: true, clearable: true });
  assert.equal([...masked.matchAll(/<input[^>]*type="password"/g)].length, 4);
  assert.match(masked, /aria-label="인증 코드 지우기"/);
  const custom = await render(UIPinInput, { length: 1, label: "보안 키" });
  assert.match(custom, /aria-label="보안 키 1자리 중 1번째"/);
});

test("quantity defaults render the input and unit, and allow custom unit presentation", async () => {
  const props = {
    unit: "metre",
    unitSystem: "metric",
    defaultValue: { value: "1.25", unit: "metre" },
    label: "길이",
  };
  const standard = await render(UIQuantityField, {
    ...props, name: "length", clearable: true,
  });
  assert.match(standard, /<input[^>]+name="length"[^>]+value="1.25"/);
  assert.match(standard, />m<\/span>/);
  assert.match(standard, /class="ui-quantity-control">(?:(?!<\/div>)[\s\S])*aria-label="수량 지우기"/);
  const convertible = await render(UIQuantityField, { ...props, defaultDisplayUnit: "centimetre", displayUnits: ["centimetre", "metre"] });
  assert.match(convertible, /<input[^>]+value="125"/);
  assert.match(convertible, /aria-label="길이 표시 단위"/);
  const custom = await render(UIQuantityField, props, { unit: ({ unit }) => h("strong", unit) });
  assert.match(custom, /<input/);
  assert.match(custom, /<strong>metre<\/strong>/);
  assert.doesNotMatch(custom, />m<\/span>/);
});

test("simple choice roots render their options and preserve disabled choices", async () => {
  const options = [{ value: "email", label: "이메일" }, { value: "sms", label: "문자", disabled: true }];
  for (const component of [UICheckboxGroup, UIListbox, UIToggleGroup]) {
    const defaultValue = component === UIListbox ? "email" : ["email"];
    const html = await render(component, { options, defaultValue, clearable: true });
    assert.match(html, /이메일/);
    assert.match(html, /문자/);
    assert.match(html, /aria-disabled="true"| disabled/);
    assert.match(html, /aria-label="선택 지우기"/);
  }
  const combo = await render(UICombobox, { items: [{ id: "email", label: "이메일" }], defaultOpen: true, placeholder: "알림 검색" });
  assert.match(combo, /placeholder="알림 검색"/);
  assert.match(combo, /이메일/);
  const rating = await render(UIRating, { items: ["1", "2", "3"] });
  assert.equal([...rating.matchAll(/role="radio"/g)].length, 3);
});

test("a custom combobox editor still has the default results and accessible input", async () => {
  const html = await render(UICombobox, {
    items: [{ id: "design", label: "디자인" }],
    label: "팀 검색",
    defaultOpen: true,
  }, { editor: () => h("input", { placeholder: "팀 이름" }) });
  assert.match(html, /<input[^>]+role="combobox"[^>]+aria-label="팀 검색"/);
  assert.match(html, /role="option"[^>]*>[^]*디자인/);
});

test("decorating a tag preserves its text, delete action and the field controls", async () => {
  const props = { defaultValue: ["승인", "검토"], clearable: true, placeholder: "상태 추가" };
  const slots = { "tag-icon": ({ tag }) => tag === "승인" ? h("svg", { "data-status": "approved" }) : null };
  for (const reorderable of [false, true]) {
    const html = await render(UITagsInput, { ...props, reorderable }, slots);
    assert.match(html, /<span[^>]*aria-hidden="true"[^>]*>(?:<!--.*?-->)*<svg data-status="approved"/);
    assert.match(html, />승인<\/span>/);
    assert.match(html, /aria-label="승인 삭제"/);
    assert.match(html, /<input[^>]+placeholder="상태 추가"/);
    assert.match(html, /aria-label="태그 모두 지우기"/);
    assert.equal(html.includes('aria-label="승인 이동"'), reorderable);
  }
  const readonly = await render(UITagsInput, { ...props, readonly: true }, slots);
  assert.match(readonly, /data-status="approved"/);
  assert.doesNotMatch(readonly, /aria-label="승인 삭제"|aria-label="태그 모두 지우기"/);
});

test("editable and numeric roots supply the common input and actions", async () => {
  const editable = await render(UIEditable, { defaultValue: "배포 이름" });
  assert.match(editable, /<button[^>]*>배포 이름<\/button>/);
  assert.match(editable, /<input/);
  const spinButton = await render(UISpinButton, { min: 1, max: 9, defaultValue: 4, layout: "field", unit: "개" });
  assert.match(spinButton, /role="spinbutton"/);
  assert.match(spinButton, /aria-label="늘리기"/);
  assert.match(spinButton, /aria-label="줄이기"/);
});

test("editable supplies confirmation controls and lets the clear slot replace its button", async () => {
  const props = { defaultValue: "배포 이름", clearable: true, clearLabel: "이름 지우기" };
  const basic = await render(UIEditable, props);
  assert.match(basic, /aria-label="이름 지우기"/);
  assert.doesNotMatch(basic, /aria-label="편집 저장"|aria-label="편집 취소"/);

  const custom = await render(UIEditable, {
    ...props,
    showActions: true,
    validate: () => false,
    invalidMessage: "세 글자 이상 입력하세요.",
  }, { clear: () => h(UIFieldClear, { text: true }) });
  assert.match(custom, /<button[^>]+hidden[^>]+aria-label="편집 저장"|<button[^>]+aria-label="편집 저장"[^>]+hidden/);
  assert.match(custom, /<button[^>]+hidden[^>]+aria-label="편집 취소"|<button[^>]+aria-label="편집 취소"[^>]+hidden/);
  assert.match(custom, /<small[^>]+aria-live="polite"><\/small>/);
  assert.doesNotMatch(custom, /aria-label="이름 지우기"|aria-invalid="true"|세 글자 이상 입력하세요/);
  assert.match(custom.replace(/<!--.*?-->/g, ""), />이름 지우기<\//);
});

test("composed editors pass placeholders to their inputs without using them as values", async () => {
  const pin = await render(UIPinInput, { length: 4, label: "인증 코드" });
  assert.equal([...pin.matchAll(/<input[^>]+placeholder="◦"/g)].length, 4);
  const masked = await render(UIPinInput, { length: 4, mask: true, placeholder: "○" });
  assert.equal([...masked.matchAll(/<input[^>]+placeholder="○"/g)].length, 4);

  const editable = await render(UIEditable, { placeholder: "회의 제목" });
  assert.match(editable, /<button[^>]+data-placeholder[^>]*>회의 제목<\/button>/);
  assert.match(editable, /<input[^>]+placeholder="회의 제목"/);
  assert.doesNotMatch(editable, /value="회의 제목"/);
  const titled = await render(UIEditable, { defaultValue: "주간 회의", placeholder: "회의 제목" });
  assert.match(titled, /<button[^>]+>주간 회의<\/button>/);

  for (const [component, props] of [
    [UINumberField, {}], [UIQuantityField, { unit: "metre" }], [UISpinButton, { min: "0", max: "100" }],
  ]) {
    const input = await render(component, { ...props, placeholder: "예: 12.5" });
    assert.match(input, /<input[^>]+placeholder="예: 12.5"/);
  }
  const color = await render(UIColorPicker, { defaultValue: "#4168be", defaultFormat: "hex", draft: "" });
  assert.match(color, /<input[^>]+placeholder="예: #4168be"/i);
});

test("empty search fields have a default prompt and accept an explicit override", async () => {
  for (const [component, props] of [
    [UICombobox, { items: [{ id: "a", label: "디자인" }] }],
    [UITreeSelect, { nodes: [{ id: "a", parentID: null, label: "디자인" }] }],
  ]) {
    assert.match(await render(component, props), /<input[^>]+placeholder="검색 또는 선택"/);
    assert.match(await render(component, { ...props, placeholder: "팀 검색" }), /<input[^>]+placeholder="팀 검색"/);
    assert.match(await render(component, { ...props, placeholder: "" }), /<input[^>]+\bplaceholder(?:="")?(?=[\s>])/);
  }
});

test("an empty file upload describes whether a file can be picked", async () => {
  const adapter = () => { throw new Error("An empty upload should not execute the adapter"); };
  const pickers = elements => elements.filter(({ tag, attrs }) => tag === "button" && attrs.get("aria-label") === "파일 선택");
  const initial = renderedElements(await render(UIFileUpload, { adapter }));
  assert.ok(initial.some(({ text }) => text === "파일 선택"));
  assert.ok(pickers(initial).some(({ attrs }) => !attrs.has("disabled")));
  for (const props of [{ file: null }, { readonly: true }]) {
    const elements = renderedElements(await render(UIFileUpload, { ...props, adapter }));
    assert.ok(elements.some(({ text }) => text === "선택한 파일 없음"));
    assert.equal(pickers(elements).length, 0);
  }
});
