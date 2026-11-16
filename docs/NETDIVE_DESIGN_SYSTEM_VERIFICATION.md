# Netdive Phase 5A 검증 기록

2026-11-16, `codex/netdive-design-system-phase5a`. 구현 기준과 확장 가이드는 [NETDIVE_DESIGN_SYSTEM.md](NETDIVE_DESIGN_SYSTEM.md), 실행 토큰은 `src/design-system/TopologyTokens.ts`다. Figma MCP 호출, 운영 배포, API/데이터 모델 변경은 하지 않았다.

## 재현 조건과 비교 자료

기준 커밋 `3e4c9d4`의 간결한 객체 모드와 이 브랜치의 간결한 객체 모드를 비교했다. 기존 큰 카드를 기준으로 밀도가 좋아졌다고 평가하지 않았다. 같은 backend `http://10.10.254.196:8082`에서 읽은 실제 그래프를 기존 `?data=` 로더로 고정해 비교 중 수집 갱신의 영향을 제거했다. 관계나 노드를 합성해 실제 제품 데이터처럼 표시하지 않았다.

- 숫자 좌표 비교: Chromium, CSS viewport 1600×900, deviceScaleFactor 1, 전체 펼침. React 노드 내용까지 모두 마운트된 뒤 DOM/SVG를 읽었다.
- 시각 비교: 실제 제품 UI의 Fit·wheel·pan으로 55%와 33%에 접근했다. 캡처 중 브라우저 탭의 실제 폭이 1617/1629px로 달라질 수 있어 PNG를 픽셀 단위 좌표 보존의 근거로 쓰지 않았다. Infrastructure는 기존 반응형 packing이 화면 폭에 반응한다. 고정 viewport 비교 JSON을 좌표 보존의 근거로 사용한다.
- 노드 경계는 장식/pin을 포함한 전체 `<g>`가 아닌 `.node-card-bg`를 측정했다. 화면 위의 모든 노드는 아닌, 확장된 전체 SVG 노드를 검사했다.
- 개별 상태 갤러리와 `topology.html` fixture는 합성 예제임을 표시했다. 실데이터 화면과 구분한다.

검증 자료 폴더:

```text
/Users/hongwookryu/.codex/visualizations/2026/11/13/01a1d3be-2283-7791-8d70-f7b180dfe6be/netdive-light-modern/phase-5a-code-2026-11-16/
```

`review.html`에서 변경 전/후, Plain/Dots, Infrastructure/Kubernetes, 개별 상태를 볼 수 있다. `tokens.json`은 실행 중인 TypeScript 토큰에서 내보냈다. 원시 수집 그래프는 로컬 재현용이며 리뷰 ZIP에 포함하지 않는다.

## 시각·기하 검증

| 항목 | Infrastructure | Kubernetes |
| --- | ---: | ---: |
| 전체 펼침 노드 / 그룹 | 539 / 18 | 343 / 9 |
| 실제 연결 경로 | 547 | 151 |
| 영역 경계 | 4 (호스트 3 + 기존 organic 영역 1) | 52 |
| 새 노드 표면 | 모두 #FFFFFF | 모두 #FFFFFF |
| 일반/그룹 보이는 크기 | 모두 360×112 | 모두 360×112 |
| 두 줄 제한 적용 | 전체 | 전체 |
| 이름·상태/수량 겹침 | 0 | 0 |
| 기본 노드 상세 메트릭 | 0 | 0 |
| 경계에서 떨어진 연결 끝점 | 0 | 0 |

그룹은 기존 144 높이의 배치 예약 공간을 유지하면서 보이는 상자를 112로 통일했다. 이전 그룹 경로 캐시가 예약 경계에 끝나는 경우만 기존 라우터로 실제 경계에 다시 연결했다. 숨김 정렬 wrapper의 치수는 0이다. 레이아웃·관계 알고리즘을 교체하지 않았다.

두 도메인 모두 중심 좌표 변경 0, 관계 ID/양 끝 객체 동일, 영역 geometry 동일을 확인했다. Infrastructure는 기존 VM 행 partition을 화면 폭 변경 뒤에도 보존한다. 두 탭을 같은 viewport에서 객체 모드로 다시 진입시키고 전체 React 마운트와 geometry worker 완료를 기다린 뒤 비교했다. 짧은 고정 지연만으로 검사하면 이전 행 배치나 미완료 텍스트를 읽을 수 있다. 최종 비교 JSON에 재현 조건을 기록했다.

55%에서 198×61.6px, 이름 15.4px/유형 11px다. 긴 실제 VM/Node 이름은 두 줄 뒤 말줄임되며 배지를 침범하지 않는다. 33%에서 118.8×36.96px, 이름 9.24px/유형 6.6px다. **33%는 계층·그룹과 분포를 파악하는 배율이며 작은 유형명을 안정적으로 읽을 수 있는 배율로 판정하지 않는다.** 기존 Hover Preview 또는 확대가 필요하다. 폭을 늘리거나 크기를 축소해 가독성 문제를 감추지 않았다.

배경 도트는 20×20 screen px이며 두 배율 모두 같은 간격이다. 노드 표면은 불투명해 도트가 내부로 비치지 않는다. 호스트/클러스터/Namespace 영역 path와 수평 계층선을 보존하고 채움·그라데이션·강한 경계를 줄였다. 영역의 실제 포함 관계와 중첩은 기존 모델이 소유한다.

갤러리는 기존 유형 25종과 상태 5종, 선택, 긴 이름, 두 그룹 예제 등 34개다. 제품 컴포넌트를 직접 사용하며 상태별 노드 전체를 복제하지 않는다.

## 상호작용

- Pod 선택 시 파란 테두리 `rgb(22,119,255)`와 기존 상세 패널이 열렸다.
- 기존 Hover Preview가 실제 Pod의 55%와 33%에서 열리고 이름과 상세 정보를 제공했다. Ego의 SVG hover wrapper가 이벤트를 안정적으로 보내지 못하는 경우에는 native CDP mouse input으로 재검증했다. 앱 메서드를 직접 호출해 Preview를 열지 않았다.
- 클러스터 그룹을 실제 double click으로 접어 343→1개가 되고 직접 하위 수량 8을 유지했다. 기존 전체 펼침으로 343개가 복원됐다.
- 배경만 바꿀 때 노드 transform·선택 ID·연결 opacity가 유지됐다. 저장/복원과 기존 hideDown 설정의 호환성은 이벤트 핸들러 테스트로도 검증했다.
- 기본 연결 상태를 항상 표시로 바꾸지 않았다. Infrastructure의 기본 EventBased 상태에서는 547개 관계가 존재하되 가시 경로는 0개였고 VM 선택 뒤 관련 경로 1개가 표시됐다. 두 도메인에서 관계의 존재 개수와 선택·Hover·연결 표시 설정에 따른 현재 가시 경로 개수는 구분한다. 기존 연결 표시의 전체/숨김/관련 상태 전환도 검사했다.

세부 증거는 `kubernetes-interactions.json`, `infrastructure-interactions.json`, 배율별 audit JSON과 PNG다.

## 브라우저 성능 평가의 한계

539개 노드에서 실제 pan·wheel 입력과 requestAnimationFrame/Long Task를 수집했다. 개발 번들·자동화 입력 중 프레임 간격이 1초 수준까지 늘어나고 탭 viewport 복원도 관찰됐다. 1차 표본의 viewport 조건이 달라 `browser-performance.json`은 비교 성능 판정에서 제외했다. 이 수치로 FPS 향상이나 성능 통과를 주장하지 않는다. 기능 조작과 화면 캡처는 가능했지만 **안정적인 프레임율과 production 성능 동등성은 미확정**이다.

배포 전 production 번들을 실제 전경 브라우저에서 열고 동일한 539개/343개 데이터, 동일한 viewport·카메라로 Plain/Dots의 pan·zoom을 반복 측정해야 한다. 특히 노드별 SVG drop-shadow의 paint 비용을 확인한다. 성능이 부족하면 먼저 그림자/paint 비용을 조정하며 데이터 관계나 배치 알고리즘을 바꾸지 않는다.

## 빌드와 테스트

| 검사 | 결과 |
| --- | --- |
| `npx tsc --noEmit --pretty false` | 통과 |
| geometry·packing·routing·보기 설정·Hover Preview·영역 관련 6개 테스트 파일 | 87 통과 |
| 전체 `npm test` | 1,239개 중 1,225 통과, 14 실패 |
| 같은 기준 커밋의 전체 테스트 | 1,236개 중 1,222 통과, 같은 제목 14 실패 |
| 제품 production build | 성공, webpack bundle-size 경고 2개 |
| `npm run design:build` | 성공, bundle-size 경고 2개 |
| `git diff --check` | 통과 |

전체 테스트의 기존 실패는 InfrastructureSummaryDensity 2개, KubernetesDetailUI 9개, KubernetesVerdictCriteria 1개, OperationalPanelStyles 2개다. 새 실패는 없지만 전체 suite가 통과했다고 보고하지 않는다. 정확한 제목은 `test-results.json`에 기록했다. 이 작업에서 상세 패널 등 다른 범위의 기존 정적 contract를 수정하지 않았다.

```sh
env TS_NODE_COMPILER_OPTIONS='{"module":"commonjs"}' node_modules/.bin/mocha -r ts-node/register \
  tests/InfrastructureObjectNode.test.ts tests/TopologyDisplayOptions.test.ts \
  tests/TopologyVmLayout.test.ts tests/InfrastructureTrafficRouting.test.ts \
  tests/TopologyHoverPreview.test.ts tests/TopologyGroupRegions.test.ts

npm run build -- --mode production --output-path /tmp/netdive-phase5a-production-build
npm run design:build
```

node_modules는 기존 설치를 공유했고 runtime dependency나 lockfile 변경은 없다. 테스트의 기존 backend source 참조를 위해 인접 `skydive` 경로를 원본 backend에 연결했다. backend 소스는 수정하지 않았다. 빌드 결과는 `/tmp`에 생성해 master의 기존 dist 변경을 덮어쓰지 않았다.

## 리뷰·적용 기준

이 브랜치를 독립적으로 리뷰한다. master의 미커밋 dist/WALL 문서를 보존했고 4B 관계 해석 변경을 가져오거나 덮어쓰지 않았다. 운영 배포와 HTTPS/포트 전환은 이번 단계에 포함하지 않는다.

후속 화면에서는 semantic color·상태 컴포넌트를 재사용하되 캔버스 좌표의 28px 글꼴을 상세 패널에 그대로 적용하지 않는다. 토큰 변경 시 두 도메인, 두 배경, 두 배율, 실제 긴 이름과 group edge clipping을 함께 확인한다. 제품 배포 전에는 별도 브랜치 리뷰와 운영 환경 smoke test를 수행한다.
