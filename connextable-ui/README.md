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

Vite가 생성한 `connextable-ui.d.ts`를 앱의 TypeScript `include`에 추가합니다. 플러그인의 `prefix`가 자동 임포트와 타입에 함께 적용됩니다.

Nuxt에서는 `modules`에 `@connextable/ui/nuxt`를 추가하고 `connextableUI.prefix`로 접두사를 설정합니다.

- [컴포넌트 문서와 예제](https://ui.connextable.com/components/button)
- [Vue + Vite 설정](https://ui.connextable.com/integrations/vite)
- [브라우저와 WebView에서 실행하기](https://ui.connextable.com/integrations/webview)
- [Nuxt 모듈 설정](https://ui.connextable.com/integrations/nuxt)
- [Plain Vue 설정](https://ui.connextable.com/integrations/vue)
- [자동 임포트로 함수 사용하기](https://ui.connextable.com/installation#auto-imports)

## 문서 개발

```sh
devtools run install:workspace
devtools run dev:docs
```

## 검증

| 명령 | 검증 대상 |
| --- | --- |
| `devtools run typecheck:workspace` | 문구 규칙, 공개 선언과 스타일 계약, 문서 예제 소스, Nuxt 타입 |
| `devtools run test:ui` | 빌드된 UI 패키지의 상태 전이, 입력값과 폼 계약, SSR 조합 |
| `devtools run test:docs-examples` | 복사 가능한 예제 소스, 파일 트리, 구문 강조와 코드 접기 |
| `devtools run check:docs-references` | 실행 중인 문서 앱의 초기 스타일, 가이드 및 공개 API 링크 |
| `devtools run check:npm-package <경로>` | tarball에 포함된 파일과 설치한 패키지의 공개 진입점 |
| `devtools run check:npm-types <경로> <컴파일러>` | 설치한 tarball의 TypeScript 선언과 소비 앱 설정 |

`test:ui`는 `typecheck:workspace` 또는 `build:workspace`가 만든 패키지를 사용합니다. PR은 UI 테스트와 문서 타입 검사를 함께 실행합니다.

[문서 배포와 npm 릴리즈](docs/npm-release.md)
