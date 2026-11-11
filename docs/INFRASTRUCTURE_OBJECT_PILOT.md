# Infrastructure 객체 노드 1단계 시범 구현 (2026-11-11)

## 범위와 사용 방법

브랜치: `codex/infrastructure-object-pilot` (기준 브랜치: `codex/topology-object-redesign`).

Infrastructure의 **보기 설정 → 간결한 객체 노드 (시범)**을 켜면 개별 호스트, VM, NIC, 브리지, bond, VLAN 및 관련 가상 인터페이스에 이름·유형·상태 중심의 360×112 노드를 사용한다. 기본값은 기존 카드형이며 설정을 끄면 같은 그래프에서 기존 치수와 카드 렌더러로 복귀한다. 새로고침 후에는 다시 카드형이다. 그룹·물리 스위치/포트와 Kubernetes는 기존 표현을 유지한다.

객체 상태는 기존 상태 판정과 Ant Design `Tag` 기반 공통 배지로 표시한다. 파란 테두리는 기존 `node-selected` 상태만 사용한다. 문제 탐색의 기존 경로·심각도 표시는 그대로 적용된다.

## 조사한 구조와 변경 지점

- `App.tsx`: 웹소켓 수집 객체를 `addNode/addEdge`로 반영하고 검색·필터·선택·상세 패널을 관리한다. 수집 `ownership` 후 나머지 관계를 반영하고, `ownership/vownership`으로 표시 부모를 구성한다. 이번 변경은 시범 체크박스와 `infrastructureNodeView` 전달만 추가했다.
- `Topology.tsx`: D3 hierarchy/flextree → 레인 간격·분기 간격 → 기존 VM 배치 최적화 → 기존 geometry worker/트래픽 라우팅 → SVG 경로·노드의 순서로 표시한다. `Node/Link`, 수집 관계 그래프, 그룹 상태, 실제 선택 상태, 줌 변환을 계속 공유한다.
- 노드는 SVG `g.node` 안에 배경 `rect`와 React root를 두며, `foreignObject` 안의 기존 `TopologyNodeCard`가 대형 카드를 표시한다. 시범 대상만 `InfrastructureObjectNode`로 바꾼다. 객체명·유형·상태가 같으면 메트릭 변경만으로 간결한 노드를 다시 마운트하지 않는다.
- `topologyLayoutCardWidth/Height`가 시범 치수를 반환하므로 기존 `topologyEdgeBounds`, flextree 슬롯, 레인·그룹 경계, geometry worker, 연결선과 선택 표시가 같은 치수를 사용한다. 새로운 배치나 그래프 엔진은 추가하지 않았다. 기존 레이아웃의 세로 간격 정책도 유지한다.
- `topologyNodePresentation`은 여전히 기존 메트릭·자원 모델을 만든다. 이 전체 모델을 `TopologyHoverPreview`에 전달하고 기존 `TopologyNodeCard`로 표시한다. 간결한 노드는 모든 배율에서 300ms hover 후 미리보기를 열며 기존 카드의 20% 이하 동작은 유지한다. 이동·줌·Escape·외부 클릭 시 기존 닫힘 정책을 사용한다.
- 클릭/더블클릭/컨텍스트 메뉴는 같은 SVG 노드 핸들러를 사용한다. 실제 `Node.id`와 `onNodeSelected` 계약을 유지하므로 우측 상세 패널의 메트릭·진단·로그·YAML 및 연결 자원 이동 코드를 변경할 필요가 없다.

Semantic Zoom, 새 관계 탐색, Kubernetes 표현 변경, Wall 진입 경로는 추가하지 않았다. 현재 프로토콜·포트·배포 설정을 유지했다. 기존 카드·메트릭·상세 패널 소스는 보존했다. 기존 작업 폴더의 `dist` 변경은 덮어쓰지 않도록 빌드를 임시 경로에 출력했다.

## 성능 검증 방법

`tests/visual/InfrastructureObjectPilot.tsx`와 `webpack.objects.config.js`는 production 빌드의 실제 `Topology`와 geometry worker를 사용한다. 카드형/객체형을 동일 번들에서 비교하며 두 렌더러와 폰트·브라우저 캐시를 예열한다. 2개 호스트와 30/60/100 VM, 각 VM의 NIC, 브리지, 물리 NIC, 소유·트래픽 관계를 가진 결정적 데이터를 사용한다. VM NIC를 펼친 상태이고 실제 운영 API 지연은 포함하지 않는다.

각 크기에서 3회 반복하고 실행 순서를 번갈아 바꾼다. 새 `Topology` 마운트부터 worker·React commit·초기 Fit·첫 표시 완료까지의 시간, 같은 9개 배율의 줌, 같은 36프레임 이동, 3회 메트릭 갱신을 측정한다. RAF p95/max와 Long Task, 트리·콘텐츠 렌더 CPU/호출 수를 기록한다. 줌·이동에는 새 트리 계산이 없어야 한다. 전체 실행 시간에는 RAF와 대기가 포함되므로 CPU 시간과 함께 해석한다.

매 동작 후 동일 원본 데이터 해시, 겹침, `rect/foreignObject` 치수, 실제 SVG 경로 양 끝의 노드 경계 부착을 검사한다. 원본 측정 결과와 집계는 `docs/measurements/`에 보관한다. 실행 예:

```sh
NODE_OPTIONS=--openssl-legacy-provider npx webpack --config tests/visual/webpack.objects.config.js --mode production
python3 -m http.server 8097 --bind 127.0.0.1 --directory /tmp/netdive-object-pilot-build
```

## 실제 관계 데이터 감사

기존 백엔드에서 `G.V()/G.E()`를 읽기 전용으로 조회했다. 전체 1,225 객체/2,796 관계 중 Infrastructure는 713 객체/1,787 관계였다. Infrastructure 관계는 `ownership` 709, `vownership` 290, `layer2` 497, `vlayer2` 291개였다.

스냅샷 전체에서 참조 끝점 누락과 자기 연결은 0건이고, Infrastructure에서 동일 유형·방향·양 끝점의 중복 및 같은 유형의 역방향 쌍은 0건이었다. `ownership`만 보면 복수 부모는 없다. 다만 NIC 290개에는 호스트의 `ownership`과 VM의 `vownership`이 함께 존재한다. 이는 물리 소유와 가상 소유의 별도 근거이며, 화면의 표시 부모 하나로 원본 관계를 대체해서는 안 된다. 기존 코드의 수집 관계 보존과 표시 부모 우선순위를 유지했다.

기존 `connectionRelationKind`를 1,787개 실제 관계에 실행했을 때 `bridge → dummy`의 `layer2` **2건이 `unknown`**이었다. 데이터 자체의 방향 오류로 단정할 수 없으며, dummy 인터페이스의 탐색 정책·연결 범위를 후속 단계에서 검증해야 한다. 분류기와 백엔드 관계 계산은 변경하지 않았다. 스냅샷 검사로 미수집된 물리 연결이나 모든 관계의 업무상 정확성까지 입증할 수는 없다.

## 회귀 검증

변경 전 전체 테스트는 **1,163 통과 / 22 실패**였다. 변경 후 **1,172 통과 / 19 실패**이며 새 실패는 없다. 시범 대상/제외 범위, 고정 치수, 카드형 복귀, 혼합 연결선 경계, 모든 배율의 기존 카드 미리보기, 모드 변경 시 재배치와 선택/그룹 보존, 보기 설정과 상세 패널 보존 테스트를 추가했다. 기존 보기 설정 테스트의 `AntButton`/아이콘 렌더 스텁 누락을 보완해 기존 3개 실패도 해소했다.

남은 기존 실패는 ConnectedResourcePopover 1, DataNormalizer 1, InfrastructureSummaryDensity 2, KubernetesDetailUIContract 9, KubernetesRelationshipIntegrity 2, 판정 기준 표시 1, OperationalPanelStyles 2, TopologyContextMenu의 소스 문자열 계약 1개다. 전체 테스트가 완전히 통과한 상태로 보고하지 않는다.

`tsc --noEmit`, production 앱 빌드, benchmark production 빌드는 통과했다. 앱 빌드에는 기존 d3-flextree의 version export 경고와 asset/entrypoint 크기 경고가 남는다. 앱 출력은 `/tmp/netdive-object-app-build`에 생성했다.

실제 개발 서버/백엔드의 브라우저 화면에서도 다음을 확인했다.

- 호스트의 간결한 노드 선택 → 기존 개요·리소스·진단 탭, 실시간 메트릭과 추이 표시.
- 55% 배율에서 기존 메트릭 카드의 Hover Preview 표시 및 상세 탭 조작 시 닫힘.
- 호스트 펼침 → 기존 NIC/VLAN/브리지/라우터/VM 그룹 카드 유지. VM 그룹의 검색 → 상세 보기 → 실제 VM 선택 및 전역 이름 검색.
- 카드형 → 객체형 왕복 중 실제 선택 ID, 호스트 펼침, 상세 패널의 진단 탭 유지.
- 기존 컨텍스트 메뉴의 연결 강조, CCVM 선택에 따른 강조 대상 갱신, 직접/전체 범위 전환과 해제. 실제 CCVM의 직접→전체→직접 관련 자원은 카드형·객체형 모두 2→17→2개였다. 객체형 범위 전환 중 좌표 변경은 0건이었다.
- 문제 목록 → 실제 Kubernetes Pod의 토폴로지/상세 진입. Kubernetes의 활성 노드에는 간결한 노드가 적용되지 않으며 개요·로그·YAML 탭이 유지됨.

해당 Pod의 로그/YAML은 기존 클러스터 연동·식별 정보 부족 안내를 표시했다. 도구와 탭은 확인했지만 실제 API 본문 조회 성공까지 검증한 것은 아니다. 연동 설정은 바꾸지 않았다. 화면 캡처는 `out/infrastructure-object-pilot/host-detail-preview.png`에 남겼다.

## 측정 결과

Apple M4 / macOS 26.5.2 arm64 / ego lite Chromium 156.0.8078.74, 브라우저 뷰포트 2276×1095, 그래프 높이 720px에서 측정했다. 각 칸은 3회 중앙값이다.

| VM 수 | 카드형 첫 표시 | 객체형 첫 표시 | 감소 | 카드형 DOM | 객체형 DOM |
| --- | ---: | ---: | ---: | ---: | ---: |
| 30 | 3,119.6ms | 1,453.6ms | 53.4% | 3,472 | 1,898 |
| 60 | 5,535.7ms | 4,041.9ms | 27.0% | 6,472 | 3,398 |
| 100 | 16,220.2ms | 12,165.4ms | 25.0% | 10,432 | 5,358 |

DOM 수는 노드 콘텐츠뿐 아니라 같은 그래프의 연결선·레벨·도구 등도 포함한다. 같은 화면에서 45.3~48.6% 감소했다. 100 VM의 초기 트리 메인 스레드 CPU 합계 중앙값은 206.7→173.0ms였다. worker 실행 시간과 React commit은 이 CPU 합계에 포함되지 않으므로 첫 표시 시간과 구분한다.

**RAF 측정 한계:** foreground와 focus emulation을 적용해도 이 브라우저에서 약 1,000ms의 프레임 예약 지연이 간헐적으로 발생했다. 첫 표시 시간에도 배치 commit/RAF 대기가 포함된다. 따라서 위 값은 이 환경의 관측값이며, 이를 운영 지연 감소율이나 FPS 개선 보장으로 해석하지 않는다. 원본에는 p95/max 및 Long Task도 남겼지만 부드러움 개선의 증거로 사용하지 않았다.

100 VM의 같은 데이터 해시를 유지한 별도 변환 CPU 측정은 예열 후 각 100회씩 5회 수행했다. 실제 `setZoomLevel/zoom.transform` 및 `flushViewportPaint`를 사용했으며 중앙값은 아래와 같다. 브라우저 RAF 대기·GPU raster/compositor 시간은 포함하지 않는다.

| 동작 | 카드형 CPU / 100회 | 객체형 CPU / 100회 | 감소 |
| --- | ---: | ---: | ---: |
| 확대·축소 변환 | 252.5ms | 209.5ms | 17.0% |
| 이동 변환 | 67.7ms | 50.5ms | 25.4% |

기존 72개 시나리오의 모든 카드형/객체형 쌍에서 데이터 해시가 일치했다. 매 동작 종료 후 검사한 노드 겹침·연결선 끝점 이탈·배경/콘텐츠 치수 불일치는 **0건**이었다. 모든 줌·이동에서 트리 재계산과 노드 콘텐츠 렌더 호출도 **0회**로 기존 경로를 유지했다.

추가로 100 VM 객체형 장면의 계층 연결선 212개도 끝점 이탈 0건이었다. 10/20/55/100% 배율에서 치수 해시가 같고 트래픽 연결선 끝점·겹침 오류가 없었다. 고정된 같은 장면에서 직접→전체→직접 연결의 관련 객체 수는 2→4→2였으며 객체 좌표는 모두 같았다.

3회 메트릭 갱신의 `renderNodeContents` CPU 합계 중앙값은 30 VM에서 42.0→17.8ms, 60 VM에서 30.7→32.8ms, 100 VM에서 47.6→46.5ms였다. 모든 크기에서 갱신 CPU가 개선된 것은 아니다. 전체 모델·상태·미리보기 계산을 보존하므로 DOM 감소와 계산 비용 감소는 별개다.

원본: [infrastructure-object-pilot-2026-11-11.json](measurements/infrastructure-object-pilot-2026-11-11.json). 네트워크/수집 지연과 운영 환경의 모든 부하를 대표하지 않는다.

## 2단계 적용 평가

개별 객체 렌더러와 기존 관계·치수·상세 패널 계약을 공유하는 구조이므로 2단계의 점진적 확대는 가능하다. 다만 기본값의 일괄 교체는 보류한다. 그룹·스위치/포트와 개별 객체가 혼재하고 기존 세로 간격을 유지하므로 전체 레이아웃이 최적화된 단계는 아니다. 운영 장면별 가독성 확인, 안정적인 foreground 환경의 프레임 재측정, 남은 기존 테스트 실패 분류가 필요하다.

후속 관계 탐색에서는 두 종류의 NIC 소유 관계와 `dummy` 2건의 분류를 검증해야 한다. Wall/Kubernetes 확대 시에도 기존 객체 ID·관계 그래프·상세 패널을 공유하면 되며, 이를 위한 추가 엔진이나 미사용 추상화는 이번에 만들지 않았다. **2~4단계 기능은 구현하지 않았다.**
