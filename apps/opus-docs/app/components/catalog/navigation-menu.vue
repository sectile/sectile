<script setup lang="ts">
import {
  UINavigationMenu,
  UINavigationMenuContent,
  UINavigationMenuItem,
  UINavigationMenuLink,
  UINavigationMenuList,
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
    <UINavigationMenuList>
      <UINavigationMenuItem>
        <UINavigationMenuLink value="guides" to="/">가이드</UINavigationMenuLink>
      </UINavigationMenuItem>
      <UINavigationMenuItem>
        <UINavigationMenuTrigger value="components" as="button" type="button">컴포넌트</UINavigationMenuTrigger>
        <UINavigationMenuContent for="components">
          <UINavigationMenuLink value="button" to="/components/button">버튼</UINavigationMenuLink>
          <UINavigationMenuLink value="input" to="/components/input">입력</UINavigationMenuLink>
        </UINavigationMenuContent>
      </UINavigationMenuItem>
    </UINavigationMenuList>
  </UINavigationMenu>
</template>
