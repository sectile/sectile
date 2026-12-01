<template>
  <div class="docs-guide">
    <section aria-labelledby="style-entrypoints">
      <h2 id="style-entrypoints" data-playground-heading tabindex="-1">스타일시트 선택</h2>
      <dl class="docs-style-entrypoints">
        <div>
          <dt><code>@connextable/ui/styles.css</code></dt>
          <dd>컴포넌트의 기본 스타일과 디자인 토큰을 적용합니다.</dd>
        </div>
        <div>
          <dt><code>@connextable/ui/base.css</code></dt>
          <dd>앱 전체의 박스 모델과 폼 글꼴 상속을 맞추는 선택형 스타일입니다.</dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="base-style-setup">
      <h2 id="base-style-setup" data-playground-heading tabindex="-1">기본 스타일 적용</h2>
      <p>Vue에서는 앱 진입점에 <code>import "@connextable/ui/base.css"</code>를 추가합니다. Nuxt에서는 <code>nuxt.config.ts</code>의 <code>css</code> 배열에 경로를 추가합니다.</p>
      <p>기본 스타일은 우선순위가 낮은 CSS 레이어에 있으므로 앱 스타일에서 재정의할 수 있습니다.</p>
      <p>색상, 여백, 글꼴을 조정할 때는 <UIAnchor to="/design-system">디자인 토큰</UIAnchor>을 확인하세요.</p>
    </section>
  </div>
</template>

<style scoped>
.docs-style-entrypoints {
  margin-block: var(--ui-space-md) 0;
  border-block: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.docs-style-entrypoints > div {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: var(--ui-space-xs) var(--ui-space-md);
  padding: var(--ui-space-sm) var(--ui-space-xs);
}

.docs-style-entrypoints > div + div {
  border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.docs-style-entrypoints dd {
  margin: 0;
  color: var(--ui-color-text-muted);
}
</style>
