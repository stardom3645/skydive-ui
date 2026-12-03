# Netdive 프로젝트 지침

이 지침은 `skydive-ui` 저장소 전체에 적용한다. Netdive는 Skydive를 기반으로 제품화한 ABLESTACK 관측 UI다. ABLESTACK에서 CloudStack은 Mold, Ceph는 Glue, Grafana는 Wall에 해당한다.

## 제품과 디자인 원칙

- Netdive의 디자인 정체성을 유지한다. 절제된 표면과 경계, 일관된 타이포그래피, 역할이 명확한 상태·선택·관계 표현을 사용한다. Wall의 디자인 철학이나 화면 규칙을 Netdive의 기본값으로 가져오지 않는다.
- Infrastructure와 Kubernetes 모두에서 개요 파악, 관련 객체 탐색, 상세 확인이 쉬워야 한다. 공통 패턴은 공유하고, 객체의 유형·소유·관계·상태는 각 도메인의 의미를 유지한다.
- 복잡한 데이터는 과업에 필요한 순서로 드러낸다. 토폴로지는 구조와 관계, Hover는 객체 식별, 클릭 Quick View는 핵심 지표와 관계 요약, 상세 패널은 전체 정보에 사용한다. 원본 관계 탐색과 객체 상세 진입의 역할을 구분한다.
- 시각적 변경은 정상 동작하는 기능과 아키텍처를 보존한다. 변경 범위에 포함된 경우에만 공통 렌더러, 그래프 모델, 배치·연결점, 검색·선택, 그룹 펼침·접힘, Pan·Zoom·Fit, 상세 탐색의 계약을 바꾼다.

## UI/UX 작업에서 먼저 읽을 기준

1. [Netdive 토폴로지 디자인 시스템](docs/NETDIVE_DESIGN_SYSTEM.md)을 반드시 읽고, 수정할 화면의 현재 구현과 대조한다. 문서의 Phase별 수치와 시안은 당시의 결정 기록이다. 현재 적용값은 승인된 요구와 제품 구현에서 확인한다.
2. [디자인 시스템 검증 기록](docs/NETDIVE_DESIGN_SYSTEM_VERIFICATION.md)에서 비교 조건과 알려진 한계를 확인한다. [Pure White 기준 자료](docs/design/netdive-pure-white-2026-11-16/index.html)는 디자인 결정의 시각적 근거로 사용한다.
3. 관계 해석에는 [토폴로지 연결 의미](docs/TOPOLOGY_CONNECTION_FOCUS.md), Kubernetes 데이터와 관계에는 [상세 데이터 사전](docs/KUBERNETES_DETAIL_DATA_DICTIONARY.md)과 [관계 탐색 계약](docs/KUBERNETES_RELATIONSHIP_EXPLORER.md), 밀도나 성능에는 [Infrastructure 안정화 기록](docs/INFRASTRUCTURE_TOPOLOGY_STABILIZATION.md)을 확인한다.
4. UI/UX 작업을 시작할 때 해당 작업에 맞는 디자인 스킬을 최소 하나 읽고 적용한다. 시각 설계와 정제에는 사용 가능한 경우 `impeccable`을 우선한다. 지정된 스킬을 사용할 수 없으면 사유를 기록하고, 사용 가능한 관련 스킬과 저장소의 디자인 기준을 적용한다.

스타일이나 동작을 추가하기 전에 기존 공통 컴포넌트, 유형 아이콘, 상태 표현, 팝오버, 디자인 토큰을 먼저 찾는다. 토폴로지에서는 [TopologyTokens.ts](src/design-system/TopologyTokens.ts), [TopologyCanvas.css](src/design-system/TopologyCanvas.css), [AppStyles.ts](src/AppStyles.ts), [공통 노드 렌더러](src/InfrastructureObjectNode.tsx)를 확인한다. 상세 패널은 [DetailDesignTokens.css](src/DataPanels/common/DetailDesignTokens.css)와 기존 공통 상세 컴포넌트를 확인한다. 같은 의미의 값과 렌더링 규칙을 화면마다 중복 정의하지 않는다.

## 데이터와 렌더링

- 표시하는 수치, 단위, 집계 범위, 상태 및 관계는 수집/API 데이터와 기존 도메인 모델에서 가져온다. 정상, 비활성, 미확인, 미수집, 수집된 관계 없음의 의미를 유지한다. 확인되지 않은 값을 정상이나 0으로 대체하지 않는다.
- 관계는 원본 ID와 수집·명시된 근거를 사용한다. 실제 소유, 네트워크 연결, 참조, 집약·파생 표현을 구분한다. 이름이나 화면상 인접 위치로 관계 또는 소속을 추정하지 않는다.
- 실시간 갱신에서 선택, 화면 위치, 펼침 상태와 상세 문맥을 기존 동작에 맞게 유지한다. 화면에 표시하는 값만 바뀌면 배치와 관계선 경로를 불필요하게 다시 계산하지 않는다.
- 대규모 그래프의 그룹·배율별 표시와 기존 인덱스·캐시를 우선 활용한다. 배치, 라우팅, 갱신 또는 렌더링 경로를 수정하면 대표적인 고밀도 데이터로 확인하고, 성능 비교는 동일한 데이터와 배율·입력 조건에서 측정한다.

## 개발 및 검증

- 디자인 변경은 수정 소스가 로드된 실제 로컬 Netdive 화면에서 확인한다. `npm run dev`와 `/ui_v2/`를 사용하며 필요에 따라 [webpack 설정](webpack.config.js)의 `NETDIVE_DEV_BACKEND`와 `NETDIVE_DEV_PORT`를 개발 환경에 맞게 지정한다. 정적 시안과 컴포넌트 미리보기는 보조 자료로 사용한다.
- 브라우저 작업 전 ego 플러그인의 `ego-browser` 스킬을 읽고 해당 도구를 사용한다. 사용할 수 없으면 사유와 미검증 항목을 기록한다. 사용자가 다른 방식을 명시적으로 요청한 경우에만 다른 브라우저 조작 도구를 사용한다.
- 영향을 받은 실제 화면과 주요 상태를 우선 검증한다. 토폴로지 변경은 관련 배율 및 Fit, 접힘·펼침, 선택 및 상세 흐름을 포함한다. 공통 렌더러나 토큰 변경은 Infrastructure와 Kubernetes 양쪽을 확인한다. 확인하지 못한 상태나 합성 데이터로만 확인한 상태는 실제 데이터 검증과 구분해 보고한다.
- 변경 영향도에 맞춰 검증한다. 문서 변경은 링크와 diff, 코드 변경은 TypeScript와 관련 테스트, 넓은 영향의 변경은 `npm test`와 프로덕션 빌드까지 확인한다. 필요한 경우 ESLint를 적용한다. 기존 실패와 신규 실패를 구분하고, 기존 작업물이 있는 빌드 디렉터리는 별도 출력 경로를 사용해 보존한다.
- 기존 미커밋 변경을 보존하고 작업 범위에 없는 배포나 환경 전환을 포함하지 않는다.

## ABLESTACK 환경 공통 규칙

- HTTPS 중앙 배포와 443·19100 등의 새 서비스 포트 전환은 별도 작업이다. 사용자가 전환 작업 재개를 명시하기 전까지 현재 프로토콜·포트·배포 방식을 기준으로 한다. 저장소의 향후 전환용 구현은 현재 운영 기준으로 간주하지 않는다.
- CCVM·SCVM 템플릿을 패키징할 때 `ablestack-cockpit-plugin` 소스는 `git pull`로 최신 상태를 유지한다. `ablestack-monitor` 소스는 `git pull` 없이 필요한 변경을 수동으로 반영한다.
