# Netdive d3-color 보안 수정 (2026-11-11)

## 결과와 범위

`codex/d3-color-security-fix`에서 GHSA-36jr-mh4h-2g58을 수정했다. 실제 교체된 라이브러리는 **d3-color 1.4.1 → 3.1.1 하나**다. flextree 2.1.2, selection 1.4.2, hierarchy 1.1.9, zoom 1.8.3, drag 1.2.5, transition 1.3.2, interpolate 1.4.0, timer 1.0.10은 유지했다. 토폴로지 디자인·그래프 엔진·레이아웃·관계 데이터·수집 API·서비스 프로토콜/포트는 변경하지 않았다.

선행 작업이 미커밋 상태였으므로, 보안 수정 전의 실제 소스·시범 노드·의존성 점검 결과를 `4fdb7973564fc94ce5559f0fdf6357b4f219771a`로 보존했다. `codex/d3-dependency-maintenance`가 이 기준 커밋을 가리키며 보안 브랜치도 이를 부모로 사용한다. 기존 작업 중이던 dist 파일은 커밋하거나 덮어쓰지 않았다.

## 취약점과 경로

이 advisory는 색상 파서의 모호한 정규식으로 인한 ReDoS이며, 수정 범위는 >=3.1.0이다. 공백/숫자/소수점 조합을 재시도하며 긴 잘못된 입력에서 실행 시간이 폭증할 수 있다. 공식 수정은 숫자·소수점의 중첩된 선택 경로를 줄인다. [GitHub 보안 권고](https://github.com/advisories/GHSA-36jr-mh4h-2g58), [공식 수정 PR](https://github.com/d3/d3-color/pull/100)

기존 경로:

```text
Topology → d3-transition 1.3.2 → d3-color 1.4.1
Topology → d3-transition 1.3.2 → d3-interpolate 1.4.0 → d3-color 1.4.1
Topology → d3-zoom 1.8.3 → d3-transition / d3-interpolate → 같은 d3-color
```

transition과 interpolate는 모두 color의 major 1을 선언한다. 기본 semver 범위에서는 보안 수정판을 받을 수 없다. 최신 color를 ESM 그대로 넣으면 Node 18의 CommonJS `require`에서 실제로 `ERR_REQUIRE_ESM`이 발생했다.

## 최소 수정 방법

| 항목 | 변경 | 이유 |
| --- | --- | --- |
| d3-color | 직접 devDependency 3.1.1 고정 | 수정된 공식 배포본 사용, 중복 취약 버전 방지 |
| d3-interpolate@1.4.0 | 하위 d3-color만 `$d3-color`로 override | 검증한 소비자 버전에만 적용 |
| d3-transition@1.3.2 | 하위 d3-color만 `$d3-color`로 override | 동일 color 공유 및 기존 이벤트 API 유지 |
| d3-transition 선언 | ^1.3.2 → 1.3.2 | 실제 버전 유지, 검증 범위 밖 소비자로 자동 이동 방지 |
| scripts/prepare-d3-color.cjs | 설치 시 CommonJS 진입점 추가 | 공식 UMD 파일을 그대로 사용하여 기존 require 지원 |
| Dockerfile | npm install 이전 scripts 복사 | 컨테이너 빌드에서도 같은 설치 후 처리가 실행되도록 보완 |

전체 D3 업데이트, 전역 wildcard override, audit force, advisory 예외 등록, 취약한 1.x 파서의 자체 패치는 사용하지 않았다. 두 override는 버전이 고정된 기존 소비자의 color 의존성에만 한정된다. `npm ls`에서 두 소비자는 직접 선언한 3.1.1 하나로 dedupe되고 구 color는 남지 않는다.

3.1.1에는 공식 ESM 번들과 UMD 번들이 함께 제공된다. 설치 스크립트는 패키지명·버전·exports와 UMD SHA-256을 검사하고, UMD 바이트를 수정하지 않고 `.cjs`로 복사한 뒤 `exports.require`만 추가한다. `exports.default`의 공식 ESM 진입점은 유지한다. 색상 파서·보안 수정·렌더링 코드는 손대지 않았다. [공식 3.1.1 릴리스](https://github.com/d3/d3-color/releases/tag/v3.1.1), [npm 배포본](https://registry.npmjs.org/d3-color/3.1.1)

고정 UMD SHA-256: `41ebabc615acf63e5af87a1d565f16c3ce73f00c1394772a624780f7c6c7244b`.

`npm install`/`npm ci`의 postinstall에서 자동 실행된다. 설치 스크립트를 끄는 환경은 빌드/테스트 전에 다음을 실행해야 한다.

```sh
npm run prepare:d3-color
```

완전한 dev 의존성 설치와 `--omit=dev`의 정적 런타임용 설치를 각각 깨끗한 별도 디렉터리에서 검증했다. D3 dev 의존성을 모두 생략한 경우만 bridge를 건너뛰며, legacy 소비자가 남아 있는데 color만 없으면 오류를 숨기지 않는다. 구형 npm이 override를 무시해 소비자 아래에 취약한 color가 따로 설치되거나, 버전/파일 해시가 달라지면 설치를 중단하도록 설계했으므로 향후 color 업데이트에는 이 호환 처리의 명시적 재검토가 필요하다.

## 보안·재현성 검증

- `npm audit --json`: D3 관련 advisory **1 → 0**, 전체 advisory **61 → 60**, high **36 → 35**. 다른 라이브러리의 기존 60건(low 4, moderate 16, high 35, critical 5)은 이번 범위에서 변경하지 않았다.
- 200,000자리 숫자가 포함된 잘못된 rgb 입력을 별도 자식 프로세스로 검사했다. 이전 파서는 3초 제한에 걸려 종료했고, 수정판은 87ms에 입력을 거부하고 정상 종료했다. 이후 정규 테스트는 rgb/rgba/hsl/hsla 입력 모두 제한 시간 내 거부하는지 검사한다.
- 깨끗한 `npm ci --legacy-peer-deps` 후 postinstall 자동 실행과 동일 버전 dedupe를 확인했다. 두 번 실행해도 bridge 내용과 manifest가 바뀌지 않는다. 생성 .cjs 파일 삭제 후 재실행 복구, UMD 변조·미검토 버전·color 누락·override 무시로 생긴 중첩 취약 복사본의 거부도 확인했다.
- Node 18.20.8에서 기존 transition/zoom/interpolate의 동기 require와 색상 보간을 확인했다. 현재 Node 25.9.0 환경의 전체 테스트도 수행했다.
- ESM/CJS 진입점의 일반 색상 결과, Netdive 팔레트, 기존 RGB/alpha 보간, selection의 transition prototype 연동 테스트를 추가했다.

## 타입·빌드·기존 실패 분리

TypeScript 검사 및 production 앱·benchmark 빌드는 통과했다. 기존 asset/entrypoint 크기 경고 2개는 남는다. 빌드는 모두 `/tmp/netdive-d3-security-*`에 출력했다.

| 구분 | 보안 수정 전 | 보안 수정 후 |
| --- | ---: | ---: |
| 통과 | 1,172 | 1,176 |
| 기존 실패 | 19 | 같은 19 |
| 신규 실패 | — | 0 |

추가된 `D3ColorSecurity.test.ts` 4개는 모두 통과했다. 전체 테스트가 완전히 통과한 상태로 보고하지 않는다. 기존 19개 실패의 정확한 이름과 전후 비교는 원본 측정 JSON의 `testComparison`에 기록한다. 기존 실패는 ConnectedResourcePopover 1, DataNormalizer 1, InfrastructureSummaryDensity 2, KubernetesDetailUIContract 9, KubernetesRelationshipIntegrity 2, 판정 기준 표시 1, OperationalPanelStyles 2, TopologyContextMenu 문자열 계약 1이다.

## 브라우저 및 성능

기존 16개 장면(30/100 VM × 카드형/객체형 × 2회 × 전/후)을 같은 소스로 production 빌드했다. 각 전후 쌍의 원본 데이터 해시, 전체 노드 좌표, 트래픽/계층 연결선 경로 문자열이 모두 동일했다. 겹침, 연결선 끝점 이탈, 배경/콘텐츠 치수 불일치 및 계층 연결선 끝점 오류는 모두 0건이었다.

16개 장면 측정 뒤에는 100 VM만 후→전 / 전→후 / 후→전 순서로 3회씩 추가 측정했다. 전체 전후 각 모드 5회 중앙값은 아래와 같다.

| 100 VM | 수정 전 첫 표시 | 수정 후 첫 표시 | 관측 변화 |
| --- | ---: | ---: | ---: |
| 카드형 | 16,310.7ms | 15,045.4ms | -7.8% |
| 시범 객체형 | 12,244.0ms | 12,551.3ms | +2.5% (+307.3ms) |

객체형의 이전 측정 범위는 11,443.2~12,985.9ms, 이후는 11,674.9~12,695.0ms였다. 약 0.31초 증가는 기존 변동 범위 안이며 일관된 로딩 회귀는 관측하지 못했다. 정확히 같은 성능 또는 성능 개선으로 단정하지 않는다. 앞선 원본 16장면에는 이전 카드형 30.84초 같은 이상치도 있어 숨기지 않고 보존했다. 부하·RAF 지연 영향을 줄이기 위해 실행 순서를 바꾼 추가 측정을 사용했다. 네트워크/운영 API와 cold bundle 다운로드는 제외하며 FPS 개선을 주장하지 않는다.

수정 의존성으로 새 개발 서버를 빌드해 실제 백엔드에 연결했다. native 입력으로 확대·축소, 마우스 드래그 이동, 객체 선택, 기존 메트릭 카드 Hover Preview, 호스트 상세의 리소스·진단 탭, VM 상세 이동을 확인했다. 카드형 왕복 후 선택·상세 탭 보존, 호스트 펼침 후 기존 그룹 카드 유지도 통과했다. 검증 뒤 시범 모드를 카드형으로 복구하고 테스트 브라우저를 종료했다.

[검증 요약·기존 실패 19개·전후 좌표/경로 해시·성능 수치](measurements/d3-color-security-2026-11-11.json)에 기록했다. 전체 좌표·연결선 문자열과 설치/audit/테스트/빌드 로그, 실행 스크립트는 `out/d3-security/`에 보존했다. 실제 화면은 `out/d3-security/live-detail.png`다. Production source map에서 브라우저가 사용하는 color 모듈은 공식 `dist/d3-color.mjs` 하나이며, CommonJS 파일이 중복 포함되지 않았음을 확인했다.

## 남은 위험

- 두 legacy 소비자의 선언 범위 밖 color를 사용하는 대신 버전·소비 범위를 고정하고 회귀 검증을 추가했다. 향후 다른 D3 소비자 추가/버전 변경 시 같은 검증이 필요하다.
- Node CommonJS용 UMD와 브라우저/ESM용 모듈은 각각의 loader 경로에서 사용한다. 서로 다른 loader의 Color 인스턴스 identity를 교환하는 새로운 API는 도입하지 않았다. 현재 토폴로지는 색상 문자열을 사용하며 이 경로를 검증했다.
- 브라우저 프레임 예약 지연과 호스트 부하가 측정값에 영향을 줄 수 있다. audit 해소와 좌표 일치를 FPS 개선의 증거로 사용하지 않는다.
- 실제 운영 배포 및 컨테이너 이미지 실행은 수행하지 않았다. Docker 입력 파일 보완과 깨끗한 npm 설치/production 빌드를 검증했다.
