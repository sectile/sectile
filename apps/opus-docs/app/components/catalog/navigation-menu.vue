<script setup lang="ts">
import {
  UINavigationMenu,
  UIMenuSubContent,
  UIMenuItemLink,
  UINavigationMenuTrigger,
} from "@connextable/ui";

const items = [
  { id: "guides", parentID: null },
  { id: "components", parentID: null },
  { id: "button", parentID: "components" },
  { id: "input", parentID: "components" },
];
</script>

<template>
  <UINavigationMenu :items="items" label="문서 탐색">
    <ul>
      <li>
        <UIMenuItemLink value="guides" to="/">가이드</UIMenuItemLink>
      </li>
      <li>
        <UINavigationMenuTrigger value="components" as="button" type="button">컴포넌트</UINavigationMenuTrigger>
        <UIMenuSubContent for="components">
          <UIMenuItemLink value="button" to="/components/button">버튼</UIMenuItemLink>
          <UIMenuItemLink value="input" to="/components/input">입력</UIMenuItemLink>
        </UIMenuSubContent>
      </li>
    </ul>
  </UINavigationMenu>
</template>
