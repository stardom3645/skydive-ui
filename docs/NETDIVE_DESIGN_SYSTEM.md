# Netdive 토폴로지 디자인 시스템

Infrastructure와 Kubernetes의 간결한 객체 노드는 같은 토큰과 렌더러를 사용한다. 확정 기준은 2026-11-15 Pure White 시안의 헤더·이름 분리 구조다. 이번 구현은 네트워크 관계, 수집/API 모델, 배치 알고리즘, 클릭 기반 연결 표시, 상세 패널, Hover Preview의 동작을 유지한다.

## 기존 작업의 계승

| 자료 | 재사용 범위 | 적용하지 않은 범위 |
| --- | --- | --- |
| `pure-white-2026-11-15/index.html`, CSS, PNG | 순백색 표면, 중립 경계, 두 줄 이름, 상태/수량 슬롯, 20px 도트, 33%/55% 규격 | 정적 SVG 좌표와 연결을 제품 데이터로 복사하지 않음 |
| 이전 Phase 5A `tokens.json`, `component-review.png`, `figma-state.json`, `validation.json` | 검증된 360×112 optical size, 상태/그룹 구성, 색상과 간격, 코드 차이 분석 | 미실행 Figma 플러그인과 빈 source graph frame을 구현 완료 자료로 취급하지 않음 |
| 기존 Figma 결과 | 로컬 기록에 남은 Variables 93개, Text Styles 8개, Effect Styles 2개, 컴포넌트 7계열의 명세 | 원격 파일의 현재 상태와 로컬에 없는 편집 정보는 재확인하지 않음. 이번 작업의 Figma MCP 호출은 0회 |
| 제품 코드 | 공유 `TopologyObjectNode`, 상태 presentation, 유형 아이콘, tooltip, 영역 path, 계층선, 기존 webpack preview | 새 토폴로지 모델/레이아웃 엔진/전체 대시보드/상세 패널을 만들지 않음 |

이전 작업은 저장소 외부 `.codex/visualizations/.../netdive-light-modern/`에 있고, 제품 소스에 반영된 디자인 시스템 커밋은 없었다. 이번 브랜치는 `3e4c9d4`에서 분리했다. master의 기존 dist 수정과 WALL 문서는 그대로 보존한다.

디자인 값의 우선순위는 사용자 확정 요구 → 최종 Pure White 시안 → 검증된 Figma 명세다. 데이터 관계와 동작은 제품 코드가 기준이다. Figma의 Roboto/Noto 폴백은 Figma에서 누락된 SF Pro를 대체하기 위한 것이므로 제품의 `--netdive-font-family` OS 폰트 스택을 바꾸지 않았다.

## 코드 구조

| 역할 | 기준 파일 |
| --- | --- |
| 토큰과 CSS 역할 매핑 | `src/design-system/TopologyTokens.ts` |
| Light theme의 기존 CSS 변수 연결 | `src/AppStyles.ts`의 `topologyLightVariables` |
| 공통 노드와 그룹 노드 | `src/InfrastructureObjectNode.tsx`의 `TopologyObjectNode` alias와 `model.group` |
| 상태 아이콘과 직접 하위 수량 | `src/TopologyNodeIndicators.tsx` |
| 노드 구조/상태 스타일 | `src/InfrastructureObjectNode.css` |
| 캔버스/도트/영역/계층선 | `src/design-system/TopologyCanvas.css` |
| 영역 소속과 path 계산 | 기존 `TopologyGroupRegions.ts`, `KubernetesNamespaceRegions.ts` |
| 클릭/선택/그룹/연결점 | 기존 `Topology.tsx` |
| 배경 선택과 저장 | 기존 `App.tsx` 보기 설정 및 `netdive-topology-display-options` |

별도 Group React renderer를 만들지 않는다. 상태와 수량은 중첩 컴포넌트이며 타입별·상태별 노드 전체를 복제하지 않는다. 영역 프레임과 계층선은 기존 SVG 렌더러가 소유하고, 디자인 시스템은 그 표면과 선의 역할을 정의한다.

## 토큰 명세

토큰을 바꿀 때는 `TopologyTokens.ts`를 수정한다. 숫자 geometry와 CSS 변수는 같은 객체에서 파생된다. 아래 값은 v1 명세이며 CSS/다른 컴포넌트에 독립적인 색상 상수를 다시 정의하지 않는다.

| 역할 | v1 값 |
| --- | --- |
| Canvas / Node / Group | `#FFFFFF` |
| 기본 / Hover 테두리 | `#D9D9D9` / `#BDBDBD` |
| 이름 / 유형 | `#262626` / `#6B6B6B` |
| 수량 배지 배경 / 글자 | `#F2F2F2` / `#525252` |
| 정상 / 주의 / 심각 / 미확인 | `#269B73` / `#CB870F` / `#D65157` / `#858585` |
| 선택 | `#1677FF`, 1.5 screen px, 흰 표면 |
| 호스트·클러스터·Namespace 경계 | `#D6D6D6`, .75 screen px, 면 채움 없음 |
| 영역 라벨 | `#5C5C5C`, 12/20 screen px |
| 수평 계층선 | `#E8E8E8`, .65 screen px |
| VM bundle 경계 | `#EDEDED`, .5 screen px |
| 도트 | `#DEDEDE`, 20 screen px 간격, 반지름 .65 screen px |
| 노드 / 배지 Radius | 14 / 13 canvas units |
| 기본 그림자 | `0 1px 2px rgba(0,0,0,.035)` |
| Hover 그림자 | `0 2px 4px rgba(0,0,0,.05)` |

노드는 360×112 canvas units다. 내부 여백은 좌우 16, 상하 12다. 헤더 높이 24, 헤더와 이름 간격 4, 유형 아이콘과 유형명 간격 8, 유형과 배지 슬롯 간격 12다. 오른쪽 슬롯은 48, 유형 아이콘은 24, 상태 아이콘은 20, 수량 배지는 44×26이다.

이름은 28px/30px, 두 줄 높이 60과 `line-clamp: 2`, `overflow-wrap: anywhere`를 사용한다. 유형은 20/24, 수량은 20/26이다. 유형은 한 줄 말줄임이며 전체 유형/컨텍스트와 객체명은 기존 tooltip/title/접근성 설명으로 제공한다. 수량은 직전 하위 개수로, 그룹 자체의 정상 판정을 의미하지 않는다.

기존 `--topology-object-*`, `--topology-group-guide-color` 등을 재사용한다. Ant Design 전체 theme와 `--netdive-ant-*`, `--ab-*`를 일괄 치환하지 않는다. 기존 Dark theme는 유지하고, 새 compact 컴포넌트도 기존 Dark 역할 변수를 상속한다.

## 상태와 그룹

| 상태 | 표시 |
| --- | --- |
| Default | 흰 표면, 중립 테두리와 작은 상태 아이콘 |
| Hover | 중립 테두리와 약한 그림자. 기존 Preview 지연과 tooltip 닫힘 규칙 유지 |
| Selected / keyboard focus | 화면 배율에 따라 얇아지지 않는 파란 테두리 |
| Warning / Critical | 주황 경고 / 빨간 느낌표 아이콘. 카드 전체를 상태색으로 채우지 않음 |
| Unknown | 회색 물음표. LLDP 발견을 정상으로 승격하지 않음 |
| Inactive | 기존 비활성 의미를 회색 마이너스 아이콘과 접근성 설명으로 보존 |
| Group | 같은 360×112, 그룹 유형명과 직접 하위 수량 배지. 상태 집계·확장 상태는 tooltip에 보존 |

`이상 없음` 같은 반복 상태 텍스트와 상세 메트릭은 기본 노드에서 표시하지 않는다. Hover Preview는 기존 전체 presentation 모델을 그대로 사용하며 내용·상세 열기 동작을 재설계하지 않았다.

## 배치와 연결점

기존 그룹의 배치 예약 높이 144를 유지하고, 보이는 상자 높이만 112로 분리했다. `topologyLayoutCardHeight`는 예약 공간, `topologyRenderedCardHeight`와 `topologyEdgeBounds`는 실제 상자 경계를 담당한다. 숨김 정렬 wrapper의 packing 치수는 계속 0이다.

기존 layout/packing/영역 계산 함수의 입력 공간은 유지한다. 144 높이에 붙어 있던 그룹 경로 캐시는 재사용하지 않고 기존 routing 함수에 실제 상자 경계를 입력한다. 일반 노드의 유효한 route 캐시는 그대로 사용한다. 관계 ID·종류·부모/그룹 소속은 바꾸지 않는다. SVG 배경 상자와 foreignObject는 같은 360×112를 사용한다.

크기를 바꿀 때는 renderer만 수정하지 말고 lane reservation, edge clipping, pinned/capture 표시, 그룹 viewport, 영역 path, Fit 및 숨김 wrapper를 함께 검사한다. 숫자 112나 144를 다른 파일에 새 기준값으로 복사하지 않는다.

## 캔버스 설정

`plain`이 기본이고 `dots`가 대안이다. 기존 보기 설정에 배경 선택을 추가했다. 저장 예시는 다음과 같다.

```json
{"hideDownNodes":true,"canvasPattern":"dots"}
```

기존 저장 데이터에 `canvasPattern`이 없거나 값이 잘못됐으면 `plain`으로 복원한다. 배경 변경은 CSS 배경만 갱신하고 display filter, 검색 목록, 그룹 배치, 선택이나 연결 상태를 다시 계산하지 않는다. 도트는 변환되는 SVG scene 밖 HTML viewport에 있으므로 33%/55%에서도 20px 간격이다. 노드 SVG 표면이 불투명한 흰색이므로 내부에 비치지 않는다.

앱은 사용자가 선택한 간결한 노드를 기본으로 표시한다. 기존 큰 카드 보기로 전환하는 제어는 제거하지 않았다. 연결 표시의 Hidden/EventBased/Visible 상태와 기본값은 변경하지 않았다.

## 미리보기와 개발 연동

```sh
npm run design:preview
# http://127.0.0.1:8099/

npm run design:build
npm run design:tokens
node scripts/export-topology-tokens.cjs /tmp/netdive-topology-tokens.json

# 실제 제품 UI에서 기존 backend 사용. 이 포트는 로컬 검증용이며 운영 변경이 아니다.
NETDIVE_DEV_BACKEND=http://10.10.254.196:8082 NETDIVE_DEV_PORT=8098 npm run dev
# http://localhost:8098/ui_v2/
```

갤러리는 25개 기존 유형, 그룹, 상태, 긴 VM 이름, 선택과 33%/55%·Plain/Dots를 제품 컴포넌트로 표시한다. 연결된 `topology.html`은 기존 production renderer/worker 성능 fixture다. 그 합성 데이터는 실제 수집 관계와 구분해서 표시한다. 컴포넌트 및 fixture 제어는 개발 미리보기 전용이다.

Storybook이나 새로운 runtime dependency는 추가하지 않았다. 토큰 export는 런타임이 사용하는 같은 TypeScript 객체에서 생성하며 Figma MCP/파일·플러그인 실행을 요구하지 않는다.

## 검증과 향후 확장

검증 결과와 재현 조건은 `NETDIVE_DESIGN_SYSTEM_VERIFICATION.md`에 기록한다. 55%는 198×61.6px, 이름 15.4px/유형 11px다. 33%는 118.8×36.96px, 이름 9.24px/유형 6.6px로 구조 탐색용이며 전체 이름의 안정적인 판독에는 확대 또는 기존 Hover Preview가 필요하다.

다른 화면을 확장할 때는 먼저 semantic role을 정하고 기존 토큰/상태 컴포넌트를 재사용한다. 상세 패널에 토폴로지 canvas 좌표의 28px 글꼴을 그대로 적용하지 않는다. 새 색·그림자를 화면별로 추가하거나 이 작업에 HTTPS·운영 포트 변경을 포함하지 않는다. 배경·테마처럼 표면만 바뀌는 설정은 layout invalidation을 발생시키지 않아야 한다.

4B는 별도 브랜치다. 이번 변경과 겹치는 App 파일에서도 외부 탐색/관계 해석 코드는 수정하지 않았다. 이 디자인 브랜치를 기준으로 별도 리뷰/병합하고 4B 변경을 자동으로 덮어쓰지 않는다.

## master 통합 — 카드 A / Compact Hover Preview (2026-11-16)

`ae6eeac`를 master에 fast-forward한 뒤 A안과 Hover Preview를 제품에 적용했다. 위 v1 수치는 Phase5A 기록이며 현재 값은 `TopologyTokens.ts`가 기준이다.

- 카드: 360×112 유지. 여백16×10, 헤더26, 이름 간격5, 유형21/26, 이름28/30 두 줄, 상태22. 배지44×26/radius6. 기본 그림자는 투명, 그룹은 중립 회색 상단4px inset으로 구분한다.
- Hover: 고정 화면 폭280px(좁은 화면에서는 가용 폭), 제목14/19·메트릭12/19. 일반/그룹 모두 같은 순백색 표면이다. 전체 이름을 제한 없이 줄바꿈하고, 중복 native 이름 title은 기본 노드에서 제거해 기존 Hover와 겹치지 않게 했다. aria-label은 전체 이름을 유지한다.
- 일반 Preview는 기존 metrics와 network, 운영 상태, 서비스 VM agent/session/purpose를 보존한다. 메트릭은 중첩 박스와 막대 대신 간결한 수치 행이다.
- 그룹은 직접 하위 수량을 한 번 표시하며 전체 수량이 다를 때만 별도 병기한다. 0건 이상 판정은 숨기고 비활성·LLDP 미수집 의미를 유지한다. Up/Down/미확인은 이상 판정과 별도 행이다.
- Preview 높이는 DOM 실측과 ResizeObserver로 위치 계산에 반영한다. 기존 진입 조건·지연·Escape·클릭 상세·우측 패널 회피와 화면 경계 보정은 유지한다. SVG 비율로 높이를 추정하지 않는다.
- A/B/C 및 Preview 비교 자료는 `docs/design/netdive-pure-white-2026-11-16/index.html`에 보관한다. B/C를 위한 제품 보기 모드는 추가하지 않았다. 이 시안의 실데이터 캡처는 과거 상태이며 최신 수집 현황과 구분한다.
- 확인: 관련93개 테스트 통과. production 빌드 성공(기존 번들 크기 경고2건). 빌드는 `/tmp/netdive-master-pure-white-build`에 출력해 사용자의 기존 dist 변경을 보존했다. 8082 실제 UI에서 Kubernetes343개 compact 노드의360×112 표시를 확인했다. 확인 당시 백엔드는 Kubernetes512개 원시 노드만 제공해 Infrastructure 실시간 화면은 검증 대상이 없었다. Infrastructure는 기존 Phase5A 검증과 단위 테스트를 근거로 한다.
