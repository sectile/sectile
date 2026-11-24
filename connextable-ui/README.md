# Connextable UI

Vue 앱을 위한 UI 컴포넌트와 컴포저블입니다. Vue 3.5.42 이상에서 사용할 수 있습니다.

## 설치

```sh
npm install @connextable/ui
```

## 사용

Vue 앱의 진입점에서 플러그인과 스타일시트를 연결합니다.

```ts
import { createApp } from "vue";
import connextableUI from "@connextable/ui/vue";
import "@connextable/ui/styles.css";
import App from "./App.vue";

createApp(App).use(connextableUI).mount("#app");
```

```vue
<template>
  <UIButton>
    저장
  </UIButton>
</template>
```

Nuxt 모듈과 Vite 플러그인도 기본값으로 `UIButton` 같은 템플릿 이름을 등록합니다. 직접 임포트할 때는 `Button`, `CheckboxValue` 같은 공개 이름을 사용합니다.

- [컴포넌트 문서와 예제](https://ui.connextable.com/components/button)
- [Vue 컴포넌트 접두사 설정](https://ui.connextable.com/#vue-prefix)
- [Vite 자동 임포트](https://ui.connextable.com/#vite)
- [Nuxt 모듈 설정](https://ui.connextable.com/#nuxt)

## 문서 개발

```sh
devtools run install:workspace
devtools run dev:docs
```

[문서 배포와 npm 릴리즈](docs/npm-release.md)
