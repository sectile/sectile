# npm 릴리즈와 문서 배포

## npm 릴리즈

1. `packages/ui/package.json`에서 새 버전을 지정하고 `main`에 반영합니다.
2. GitHub Actions의 **Publish npm package**에서 `main`을 선택합니다. **Publish the verified package to npm**을 켜고 실행합니다. 기본값으로 실행하면 패키징과 테스트, TypeScript 호환성 검사만 합니다.
3. 실행 결과와 `npm view @connextable/ui version`을 확인합니다. Releaseway가 검증한 tarball의 SHA-512를 확인한 뒤 npm에 게시합니다. [Releaseway npm Actions](https://github.com/releaseway/npm-actions/tree/v0.9.0)
4. 문서도 새 버전에 맞추려면 GitHub Actions의 **Deploy documentation**에서 `main`을 선택해 실행합니다. `main`에 푸시해도 문서는 자동으로 배포되지 않습니다.

npm의 Trusted Publisher는 GitHub 조직 `connextable`, 저장소 `ui`, 워크플로 파일 `publish.yml`을 사용합니다. Environment name은 비워 두고 **Allow npm publish**를 켭니다. [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/)

로컬에서 패키징을 확인할 수도 있습니다.

```sh
devtools run install:workspace
devtools run verify ui-tests npm-package -- /tmp/connextable-ui-release
devtools run verify npm-types -- /tmp/connextable-ui-release 5.9
```

## 공식 문서 배포

Connextable UI 공식 문서는 `apps/docs`의 Nuxt 앱입니다. 저장소 루트에서 `devtools run dev:docs`로 실행합니다.

`devtools run verify build docs-references`로 현재 워크트리의 정적 문서를 생성하고 가이드와 공개 API 링크를 확인합니다. 타입 검사도 필요하면 `devtools run verify types build docs-references`로 함께 선택할 수 있습니다.

GitHub Actions의 `Deploy documentation`은 수동으로 실행할 때만 동작합니다. `main`을 선택해 실행하면 한 작업 안에서 문서를 빌드하고 검사한 뒤 Cloudflare Pages의 `connextable-ui`에 배포합니다. 빌드 산출물은 GitHub Actions 아티팩트로 저장하지 않습니다. `main`이 아닌 브랜치를 선택하면 작업을 건너뜁니다.

### 최초 배포 설정

1. Cloudflare에서 `connextable` 계정의 **Cloudflare Pages Edit** 권한으로 API 토큰을 만듭니다. [Cloudflare Pages CI 자격 증명](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)
2. GitHub의 `docs-production` 환경에 `CLOUDFLARE_API_TOKEN`과 `CLOUDFLARE_ACCOUNT_ID`를 시크릿으로 등록합니다.
3. GitHub Actions에서 `main`의 `Deploy documentation`을 실행합니다. Pages 프로젝트가 없으면 처음 실행에서 생성합니다.
4. 첫 배포가 끝나면 Cloudflare Pages의 `connextable-ui` 프로젝트에서 **Custom domains**에 `ui.connextable.com`을 연결합니다. [Cloudflare Pages 커스텀 도메인](https://developers.cloudflare.com/pages/configuration/custom-domains/)

정적 문서의 공개 주소는 `apps/docs/nuxt.config.ts`의 `runtimeConfig.public.siteUrl`에서 정합니다. 빌드할 때 `NUXT_PUBLIC_SITE_URL`로 이 값을 바꿀 수 있습니다. 배포 워크플로는 `apps/docs/.output/public`을 검사한 뒤 같은 Pages 프로젝트에 올립니다. 배포 후 시작하기, 디자인 시스템, 컴포넌트 문서와 `/sitemap.xml`을 열어 확인합니다.
