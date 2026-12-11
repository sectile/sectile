<script setup lang="ts">
import runViteCommand from '../../../examples/installation/run-vite.sh?example-source&raw'
import runTauriCommand from '../../../examples/webview/run-tauri.sh?example-source&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="run-example">
      <h2 id="run-example" data-internal-heading tabindex="-1">브라우저에서 실행하기</h2>
      <p><UIAnchor to="/installation#install">패키지 설치</UIAnchor>와 <UIAnchor to="/integrations/vite">Vite 설정</UIAnchor>을 마친 앱에서 실행합니다.</p>
      <InternalCodeBlock class="internal-guide__code" :prepared="runViteCommand" />
      <p>기존 HTML 모달에서 팝업을 열 때는 모달 안에 포털을 연결합니다. <UIAnchor to="/components/host-provider#host-provider-modal-portal">모달 안에 팝업 배치하기</UIAnchor></p>
    </section>

    <section aria-labelledby="tauri">
      <h2 id="tauri" data-internal-heading tabindex="-1">Tauri 데스크톱에서 실행하기</h2>
      <ol class="internal-guide-list">
        <li><UIAnchor href="https://v2.tauri.app/start/prerequisites/">Tauri 2 개발 환경</UIAnchor>을 준비하고 <UIAnchor href="https://v2.tauri.app/start/create-project/">Vue + TypeScript 앱</UIAnchor>을 npm으로 만듭니다.</li>
        <li>템플릿에 패키지를 설치하고 Vite 플러그인을 추가합니다. 브라우저에서 사용한 Vue 소스를 그대로 적용합니다.</li>
      </ol>
      <InternalCodeBlock class="internal-guide__code" :prepared="runTauriCommand" />
      <p>배포 빌드는 <code>npm run tauri build</code>로 실행합니다. <UIAnchor href="https://v2.tauri.app/start/frontend/vite/">Vite 포트와 출력 경로 설정</UIAnchor></p>
      <dl class="internal-guide-facts">
        <div><dt>CSP 적용 시 미리보기</dt><dd><code>img-src</code>에 <code>blob:</code>을 추가합니다. <UIAnchor href="https://v2.tauri.app/security/csp/">Tauri CSP 설정</UIAnchor></dd></div>
        <div>
          <dt>Windows HTML 파일 드롭</dt>
          <dd>브라우저의 드롭 이벤트를 쓰는 창은 <code>dragDropEnabled</code>를 <code>false</code>로 설정합니다. <UIAnchor href="https://v2.tauri.app/reference/config/#dragdropenabled">창 설정</UIAnchor></dd>
        </div>
        <div>
          <dt>네이티브 파일 드롭</dt>
          <dd><code>dragDropEnabled</code>를 <code>true</code>로 두고 앱에서 드롭 이벤트와 안내를 연결합니다. 파일은 <code>File[]</code>로 변환해 <code>selectFiles()</code>에 전달합니다. <UIAnchor to="/components/file-input">FileInput</UIAnchor></dd>
        </div>
        <div>
          <dt>네이티브 클립보드</dt>
          <dd>앱이 사용하는 쓰기 함수를 <code>write-text</code>로 전달합니다. <UIAnchor to="/components/copy-to-clipboard">CopyToClipboard</UIAnchor></dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="tested-runtimes">
      <h2 id="tested-runtimes" data-internal-heading tabindex="-1">실행을 확인한 환경</h2>
      <dl class="internal-guide-facts">
        <div><dt>확인한 동작</dt><dd>다이얼로그를 닫은 뒤 포커스 복귀, 이미지 파일 미리보기, 가상 목록 스크롤</dd></div>
        <div><dt>브라우저</dt><dd>Chromium 158, Firefox 161, Safari 26.6.2</dd></div>
        <div><dt>Tauri 런타임 2.12.5</dt><dd>macOS 26.6.2 arm64의 WKWebView, Debian 13 arm64의 WebKitGTK 2.54.3</dd></div>
      </dl>
      <p>Windows와 모바일 실행, 최소 지원 버전은 별도 확인이 필요합니다. <UIAnchor href="https://v2.tauri.app/reference/webview-versions/">플랫폼별 WebView</UIAnchor></p>
    </section>
  </div>
</template>
