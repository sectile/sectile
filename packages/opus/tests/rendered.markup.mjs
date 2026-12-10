import assert from "node:assert/strict";
import { parse } from "vue/compiler-sfc";

// Vue template AST node kinds used for server-rendered HTML fixtures.
const ELEMENT = 1;
const TEXT = 2;
const ATTRIBUTE = 6;

function textOf(node) {
  if (node.type === TEXT) return node.content;
  return node.children?.map(textOf).join("") ?? "";
}

export function renderedElements(html) {
  const { descriptor, errors } = parse(`<template>${html}</template>`);
  assert.deepEqual(errors, [], "Server output must parse as HTML");
  const elements = [];
  function visit(nodes, parent) {
    for (const node of nodes) {
      if (node.type !== ELEMENT) continue;
      const attrs = new Map(node.props.filter(prop => prop.type === ATTRIBUTE)
        .map(prop => [prop.name, prop.value?.content ?? ""]));
      const element = { tag: node.tag, attrs, text: textOf(node).trim(), parent };
      elements.push(element);
      visit(node.children, element);
    }
  }
  visit(descriptor.template?.ast?.children ?? []);
  return elements;
}
