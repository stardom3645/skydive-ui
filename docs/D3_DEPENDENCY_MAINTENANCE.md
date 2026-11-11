# Netdive D3 의존성 점검 (2026-11-11)

> 후속 보안 작업에서 d3-color 취약점을 해결했다. 이 문서는 당시 점검 기록이며 현재 적용 상태는 [d3-color 보안 수정](D3_COLOR_SECURITY.md)을 참고한다.

브랜치: `codex/d3-dependency-maintenance`. 선행 Infrastructure 시범 노드 작업과 기존 dist 변경은 보존했다. 이번 변경은 package.json/package-lock.json의 flextree 패치 및 timer 직접 의존성 선언이다. 그래프 엔진·객체/관계 구조·이벤트 핸들러·프로토콜·포트는 바꾸지 않았다.

## 실제 버전 및 적용 판단

npm registry의 dist-tags.latest를 직접 조회했다. 이전 package.json의 범위와 설치 버전은 다르다. 예를 들어 zoom은 선언 `^1.7.3`, 실제 `1.8.3`이었다. 통합 `d3`는 설치되어 있지 않다. 설치된 1.x 모듈은 모두 해당 major의 마지막 버전이며, flextree에만 같은 major의 새 패치가 있었다.

| 모듈 | 기존 설치 | 최신 안정 | 적용 | 결과 / 미적용 사유 |
| --- | --- | --- | --- | --- |
| d3 | 미설치 | 7.9.2 | 미설치 | 개별 모듈 사용; umbrella 추가 불필요 |
| d3-flextree | 2.1.1 | 2.1.2 | 2.1.2 고정 | JSON version import 수정; 알고리즘 동일; 빌드 경고 해소 |
| d3-hierarchy | 1.1.9 | 3.1.3 | 1.1.9 | flextree 의존 범위 ^1.1.5 및 CommonJS 테스트 유지 |
| d3-selection | 1.4.2 | 3.0.1 | 1.4.2 | event/mouse 제거 및 이벤트 인자 순서 변경 |
| d3-zoom | 1.8.3 | 3.0.1 | 1.8.3 | selection/drag/transition과 함께 이벤트 API 전환 필요 |
| d3-drag | 1.2.5 | 3.0.1 | 1.2.5 | zoom 간접 의존; 단독 주버전 강제 제외 |
| d3-transition | 1.3.2 | 3.0.2 | 1.3.2 | selection 이벤트·prototype 및 ESM 호환성 검증 필요 |
| d3-shape | 1.3.7 | 3.2.1 | 1.3.7 | ESM 및 경로 생성 결과 회귀 검증 필요; 현재 선 경로 유지 |
| d3-path | 1.0.9 | 3.1.1 | 1.0.9 | shape 간접 의존; 범위 밖 강제 제외 |
| d3-polygon | 1.0.6 | 3.0.2 | 1.0.6 | 현재 src 직접 import 없음; 주버전/ESM 전환의 실익 미확인 |
| d3-timer | 1.0.10 | 3.0.2 | 1.0.10 고정 | 실제 버전 유지; 직접 import하던 의존성을 manifest에 명시 |
| d3-interpolate | 1.4.0 | 3.0.2 | 1.4.0 | zoom/transition 간접 의존; CJS/ESM 및 색상 결과 검증 필요 |
| d3-color | 1.4.1 | 3.1.1 | 1.4.1 | 보안 수정 필요. 기존 의존 범위 밖 ESM 강제는 보류; 취약점 남음 |
| d3-dispatch | 1.0.6 | 3.0.2 | 1.0.6 | zoom/drag/transition 공유 의존; 독립 강제 제외 |
| d3-ease | 1.0.7 | 3.0.2 | 1.0.7 | transition 간접 의존; ESM 단독 강제 제외 |

최신 버전의 원본은 [npm D3](https://registry.npmjs.org/d3/latest) 및 같은 registry의 각 모듈 `/latest` 응답이며, 조회 시점의 전체 결과는 측정 JSON의 registry에 보관한다. D3 본체와 각 모듈은 2026-11-03에도 릴리스되어 현재 유지보수되고 있다. 설치된 구 major가 계속 보안 지원된다는 의미는 아니다.

## 의존 구조와 호환성

```text
Topology
 ├─ d3-flextree 2.1.2 → d3-hierarchy ^1.1.5 → 1.1.9 (직접 의존과 dedupe)
 ├─ d3-hierarchy 1.1.9
 ├─ d3-selection 1.4.2
 ├─ d3-shape 1.3.7 → d3-path 1.0.9
 ├─ d3-timer 1.0.10 (직접 선언 보완)
 ├─ d3-transition 1.3.2
 │   └─ selection / color / dispatch / ease / interpolate / timer
 └─ d3-zoom 1.8.3
     └─ drag 1.2.5 / dispatch / interpolate / selection / transition
```

`Topology.tsx`는 selection의 전역 event/mouse와 datum 우선 콜백을 사용한다. 줌·키보드·컨텍스트 메뉴·트래픽 Hover가 이 계약에 의존한다. selection 2부터 event가 첫 인자로 전달되고 전역 event와 mouse가 제거된다. 최신 D3 7 계열은 ESM이므로 기존 CommonJS ts-node 테스트/require 경로도 함께 검토해야 한다. 최신 모듈을 일부 강제하면 selection 중복과 transition prototype 불일치까지 발생할 수 있어 이번에는 적용하지 않았다. [공식 D3 변경 기록](https://github.com/d3/d3/blob/main/CHANGES.md), [D3 7 릴리스](https://github.com/d3/d3/releases/tag/v7.0.0)

flextree 2.1.1/2.1.2 npm tarball의 src를 비교했다. 실행 소스의 차이는 package.json의 named version import를 default import로 바꾼 부분이며 레이아웃 계산은 동일했다. 설치 후 lockfile의 실제 package 버전 변경은 flextree 하나뿐이다. 설치는 `--ignore-scripts --legacy-peer-deps`로 기존 구 React peer 의존 구조를 보존했으며 관련 없는 패키지를 갱신하지 않았다.

## 보안 및 유지보수 위험

`npm audit --json`의 D3 관련 직접 advisory는 **d3-color 1.4.1의 High ReDoS (GHSA-36jr-mh4h-2g58)**다. 취약 범위는 >=1.0.2 <3.1.0, 수정판은 >=3.1.0이다. 기존 interpolate는 d3-color 1을, transition은 d3-color 1 계열을 요구한다. 3.1.1은 type:module, exports default가 .mjs다. 현재 의존 범위 안에서 해결할 1.x 수정 릴리스는 없다. 단독 override나 자체 정규식 패치를 임의로 넣지 않았다. 별도 후속 작업에서 D3 모듈의 이벤트 API·ESM 호환성을 함께 검증해 해결해야 한다. 현재 고정 색상 사용만으로 안전하다고 판정하지 않았다. [GitHub 보안 권고](https://github.com/advisories/GHSA-36jr-mh4h-2g58), [d3-color 최신 릴리스](https://github.com/d3/d3-color/releases/tag/v3.1.1)

전체 프로젝트 audit는 전후 모두 61건(info 0, low 4, moderate 16, high 36, critical 5)이다. 여기에는 D3 밖의 기존 개발 도구·다른 라이브러리도 포함된다. devDependency로 선언되어 있어도 D3는 브라우저 번들에 들어가므로 `--omit=dev` 결과로 런타임 위험을 제외해서는 안 된다. audit 미검출은 취약점 부재의 보장이 아니다.

flextree 최신 릴리스는 **2021-11-08의 2.1.2**다. GitHub 기본 브랜치 최신 커밋도 같은 날 버전 증가이며 저장소는 archive 상태가 아니다. 저장소 updated_at(별표·관리 이벤트 포함)은 코드 유지보수 일자로 사용하지 않았다. 장기간 새 릴리스가 없고 hierarchy 1.x에 의존하는 유지보수 위험이 있다. [공식 저장소](https://github.com/Klortho/d3-flextree)

당장은 2.1.2를 고정하고 좌표·라우팅 회귀를 유지하는 것이 변경 위험이 가장 작다. 장기 대안은 라이선스를 유지한 관리용 내부 fork에서 모듈 호환성만 보완하는 방안이다. d3-hierarchy.tree는 가변 카드 크기를 지원하는 flextree의 직접 대체물이 아니므로 별도 레이아웃 검증이 필요하다. 다른 그래프/레이아웃 엔진 전환은 이번에 수행하지 않았다.

## 검증

- TypeScript `tsc --noEmit` 통과.
- 전체 테스트 전후 모두 **1,172 통과 / 기존 19 실패**, 새 실패 없음. 기존 실패는 UI 계약 문자열/스타일, 데이터 정규화 및 Kubernetes 집계 등에 남아 있다. 전체 테스트가 녹색인 상태는 아니다.
- production 앱 빌드와 전후 benchmark 빌드 통과. flextree named version export 경고가 없어져 앱/benchmark 경고는 3→2개로 감소했다. 나머지는 기존 asset/entrypoint 크기 경고다.
- 구/신 flextree 실행본으로 가변 크기 21·201·2,001 노드를 배치해 모든 좌표와 크기가 일치했다.
- 브라우저 측정은 동일 소스의 전후 production 번들을 각각 동결했다. 이전 번들에 flextree.version=2.1.1, 이후 번들에 2.1.2 포함을 확인한다. 렌더러·React·SVG·상세 패널 소스는 이번에 수정하지 않았다.

## 성능 측정 결과

기존 InfrastructureObjectPilot fixture를 재사용했다. Apple M4/macOS 26.5.2, ego Chromium 156, 2288×1107 뷰포트, 그래프 높이 720px이다. 전후 각각 30/100 VM × 카드형/객체형 × 2회, 총 16장면을 새 마운트했다. 초기 로딩은 worker·React commit·초기 Fit까지 포함하며 네트워크와 cold bundle 다운로드는 제외한다.

| VM/모드 | 첫 표시 전→후 (ms) | 줌 CPU 전→후 (100회, ms) | 이동 CPU 전→후 (100회, ms) | 메트릭 렌더 전→후 (3회, ms) |
| --- | ---: | ---: | ---: | ---: |
| 30 / 카드형 | 1348.75 → 1633.50 | 143.25 → 144.60 | 18.75 → 19.00 | 61.65 → 43.20 |
| 30 / 객체형 | 1115.30 → 1134.75 | 85.40 → 123.50 | 12.45 → 12.80 | 3.10 → 3.15 |
| 100 / 카드형 | 14888.30 → 14931.25 | 368.25 → 425.50 | 73.10 → 73.30 | 47.75 → 77.00 |
| 100 / 객체형 | 11594.15 → 11549.85 | 215.95 → 228.25 | 29.15 → 31.30 | 9.50 → 9.50 |

각 값은 2회 중앙값이다. 일부 줌/렌더 CPU 증가가 관측되어, 순서를 후→전으로 바꾸고 100 VM 카드형 장면에서 동작별 예열 1회 후 5회 추가 측정했다. 추가 측정 중앙값은 줌 1468.10→1528.30ms (+4.1%), 이동 412.60→447.30ms (+8.4%), 렌더 76.40→77.80ms (+1.8%)였다. 추가 측정의 절대 CPU는 최초 실험보다 높아 실행 시점의 환경 영향이 크며, 전후 표본 범위도 겹쳤다. 유의한 성능 개선이나 일정한 퇴행을 단정할 자료는 아니다. 특히 30 VM 첫 표시의 증가나 최초 CPU 증가를 숨기지 않고 원본에 남겼다. 안정적인 foreground 환경에서 재측정할 항목이다.

브라우저가 약 1초의 RAF 지연을 간헐적으로 보이므로 FPS 개선을 주장하지 않는다. 줌·이동 CPU는 동기식 실제 zoom/transform 100회와 flushViewportPaint이며 GPU raster/compositor 시간은 제외한다. 렌더는 실제 메트릭 값 변경과 기존 React commit 완료를 3회 측정했다.

모든 전후 데이터 해시·전체 배치 좌표가 일치했다. 16장면의 겹침·끝점·배경/콘텐츠 치수 오류는 모두 0건이다. 이번 패치에서 알고리즘이 동일하다는 소스 비교 및 좌표 일치와 함께 호환성 근거로 사용했다. 성능 향상을 목적으로 최신 주버전을 강제하지 않았다.

원본: [버전·배치·성능 측정 JSON](measurements/d3-maintenance-2026-11-11.json). 실행 스크립트와 전체 audit/test/build 로그는 `out/d3-maintenance/`에 보관했다. 안전한 재실행을 위해 이전 package.json/package-lock.json도 그 디렉터리에 보관했다. 실제 운영 API를 통한 상세 데이터 재조회는 이 의존성 작업에서 별도 E2E 검증하지 않았다. 선행 시범 작업의 실제 상세 패널 검증과 기존 관련 테스트를 보존했다.

브라우저 focus emulation을 고정한 최종 native 입력 검증에서 객체 선택 콜백, 마우스 드래그 이동 및 기존 카드 Hover Preview 표시를 확인했다. 선택 이벤트/상세 패널 연동 코드는 수정하지 않았다.
