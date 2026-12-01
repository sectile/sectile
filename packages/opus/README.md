# Connextable UI

Vue 앱을 위한 UI 컴포넌트와 컴포저블입니다. Vue 3.5.42 이상에서 사용할 수 있습니다.

## 설치하기

```sh
npm install @connextable/ui
```

## Vue 프로젝트에 연결하기

Vue + Vite 프로젝트의 `vite.config.ts`에 플러그인을 추가합니다.

```ts
import ConnextableUI from "@connextable/ui/vite";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [vue(), ConnextableUI()],
});
```

```vue
<template>
  <UIButton>
    저장
  </UIButton>
</template>
```

Vite를 실행하면 `connextable-ui.d.ts`가 생성됩니다. 앱의 TypeScript 설정에 이 파일을 한 번 포함하면 플러그인의 `prefix` 설정이 자동 임포트와 타입에 함께 적용됩니다.

Nuxt에서는 `nuxt.config.ts`의 `modules`에 `@connextable/ui/nuxt`를 추가합니다. 접두사는 `connextableUI.prefix`에서 바꿀 수 있습니다.

- [컴포넌트 문서와 예제](https://ui.connextable.com/components/button)
- [Vue + Vite 설정](https://ui.connextable.com/integrations/vite)
- [Nuxt 모듈 설정](https://ui.connextable.com/integrations/nuxt)
- [Plain Vue 설정](https://ui.connextable.com/integrations/vue)
- [자동 임포트로 함수 사용하기](https://ui.connextable.com/installation#auto-imports)
