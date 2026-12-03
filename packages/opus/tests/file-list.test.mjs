import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { FileList } from "@connextable/ui";
import { fileListTextPreviewBytes, findFileListTextMatches } from "../src/components/catalog/file-list-text.ts";
import { renderedElements } from "./rendered-markup.mjs";

test("FileList opens previews from thumbnails and keeps downloads and custom actions separate", async () => {
  const items = [
    { id: "image", name: "상품.jpg", contentType: "image/jpeg", thumbnailUrl: "/thumb/image", previewUrl: "/preview/image", downloadUrl: "/download/image" },
    { id: "video", name: "영상.ts", contentType: "video/mp2t", previewUrl: "/preview/video" },
    { id: "markdown", name: "출처.MD", contentType: "application/octet-stream", previewUrl: "/preview/markdown" },
    { id: "text", name: "기록", contentType: "Text/Plain; charset=utf-8", previewUrl: "/preview/text" },
    { id: "json", name: "데이터", contentType: "application/example+json", previewUrl: "/preview/json" },
    { id: "document", name: "설명서.pdf", contentType: "application/pdf", previewUrl: "/preview/document" },
    { id: "archive", name: "원본.dat", contentType: "application/x-project-data", size: 0,
      modifiedAt: "2026-12-01T00:00:00Z", downloadUrl: "/download/archive" },
  ];
  const app = createSSRApp({
    render: () => h(FileList, { items, layout: "grid", label: "상품 자료" }, {
      actions: ({ item }) => item.id === "archive" && h("button", null, "원본 선택"),
    }),
  });

  const elements = renderedElements(await renderToString(app));
  const list = elements.find(({ tag, attrs }) => tag === "ul" && attrs.get("aria-label") === "상품 자료");
  assert.ok(list);
  assert.equal(elements.filter(({ tag, parent }) => tag === "li" && parent === list).length, items.length);

  const action = label => elements.find(({ attrs }) => attrs.get("aria-label") === label);
  const hasClass = (element, name) => element.attrs.get("class")?.split(/\s+/).includes(name);
  const previewActions = elements.filter(({ attrs }) => attrs.get("aria-label")?.includes(" 미리보기"));
  assert.equal(previewActions.length, 6);
  assert.ok(previewActions.every(element => hasClass(element, "ui-file-list__thumbnail")));
  for (const name of ["상품.jpg", "영상.ts", "출처.MD", "기록", "데이터"]) {
    const preview = action(`${name} 미리보기`);
    assert.equal(preview?.tag, "button");
    assert.equal(preview.attrs.get("type"), "button");
    assert.equal(preview.attrs.get("aria-haspopup"), "dialog");
    assert.equal(preview.attrs.has("aria-hidden"), false);
  }
  const image = elements.find(({ tag, attrs }) => tag === "img" && attrs.get("src") === "/thumb/image");
  assert.equal(image?.parent.parent, action("상품.jpg 미리보기"));

  const documentPreview = action("설명서.pdf 미리보기 (새 탭)");
  assert.equal(documentPreview?.tag, "a");
  assert.equal(documentPreview.attrs.get("href"), "/preview/document");
  assert.equal(documentPreview.attrs.get("target"), "_blank");

  const archiveDownload = action("원본.dat 다운로드");
  assert.equal(archiveDownload?.tag, "a");
  assert.ok(hasClass(archiveDownload.parent, "ui-file-list__actions"));
  assert.equal(archiveDownload.attrs.get("href"), "/download/archive");
  assert.equal(archiveDownload.attrs.get("download"), "원본.dat");
  const archiveThumbnail = elements.find(element => element.parent === archiveDownload.parent.parent
    && hasClass(element, "ui-file-list__thumbnail"));
  assert.equal(archiveThumbnail?.tag, "div");
  assert.equal(archiveThumbnail.attrs.get("aria-hidden"), "true");
  assert.ok(elements.some(({ text }) => text === "0 B"));
  assert.ok(elements.some(({ tag, attrs }) => tag === "time" && attrs.get("datetime") === "2026-12-01T00:00:00.000Z"));
  assert.ok(elements.some(({ tag, text }) => tag === "button" && text === "원본 선택"));
});

test("FileList is hidden when empty and displays an empty label when supplied", async () => {
  const renderEmpty = async emptyLabel => renderedElements(await renderToString(createSSRApp({
    render: () => h(FileList, { items: [], emptyLabel }),
  })));
  const hidden = await renderEmpty();
  assert.match(hidden[0].attrs.get("style"), /display:\s*none/);
  assert.ok(hidden.every(({ tag }) => tag !== "p"));

  const labeled = await renderEmpty("표시할 자료가 없습니다.");
  assert.doesNotMatch(labeled[0].attrs.get("style") ?? "", /display:\s*none/);
  assert.ok(labeled.some(({ tag, text }) => tag === "p" && text === "표시할 자료가 없습니다."));
});

test("FileList exposes its empty slot without an accessible list of files", async () => {
  const app = createSSRApp({
    render: () => h(FileList, { items: [], label: "상품 자료" }, {
      empty: () => h("p", null, "등록된 자료가 없습니다."),
    }),
  });
  const elements = renderedElements(await renderToString(app));
  assert.ok(elements.some(({ tag, text }) => tag === "p" && text === "등록된 자료가 없습니다."));
  assert.ok(elements.every(({ attrs }) => attrs.get("aria-label") !== "상품 자료" || attrs.get("aria-hidden") === "true"));
});

test("FileList text search matches literal punctuation and keeps offsets in the original text", () => {
  assert.deepEqual(findFileListTextMatches("🔎 A+B a+b ab", "a+b"), [{ start: 3, end: 6 }, { start: 7, end: 10 }]);
  assert.deepEqual(findFileListTextMatches("İ X", "x"), [{ start: 2, end: 3 }]);
  assert.deepEqual(findFileListTextMatches("İ X", "i\u0307"), [{ start: 0, end: 1 }]);
  assert.deepEqual(findFileListTextMatches("본문", ""), []);
});

test("FileList can search for a literal string as long as the text preview", () => {
  const text = "a".repeat(fileListTextPreviewBytes);
  assert.deepEqual(findFileListTextMatches(text, text), [{ start: 0, end: text.length }]);
});
