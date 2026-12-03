---
target: Netdive Phase 0 — Infrastructure·Kubernetes 통합 UI 진단
total_score: 22
max_score: 32
na_heuristics: 5,9
p0_count: 0
p1_count: 2
target_identity: "file:/Users/hongwookryu/repository/GitHub/stardom3645/skydive-ui/src/Topology.tsx"
target_fingerprint: "sha256:c73972b6a8af37d01816d4ce2ab7dfa1d1e2afce36aba5568cc9b61ba957a78d"
target_path: /Users/hongwookryu/repository/GitHub/stardom3645/skydive-ui/src/Topology.tsx
timestamp: 2026-11-18T01-28-20Z
slug: src-topology-tsx
closed: true
---
Method: dual-agent (A: /root/design_critique · B: /root/technical_audit)

# Netdive Phase 0 — 통합 UI 진단

2026-11-18. Target src/Topology.tsx. 실제 제품 http://localhost:8082/ui_v2/ 기준. 평가 범위는 Infrastructure·Kubernetes 토폴로지, 그룹, Hover Preview, 선택/상세, 검색, 주변 도구의 사용성이다. 별도 NETDIVE-ENTERPRISE-UX-v1.0 원문은 현재 대화·저장소·첨부 및 최근 대화 목록에서 확인하지 못했으며, 전체 관리 화면이나 Enterprise 전 기능의 완료 인증으로 확장하지 않는다.

결론: Pure White + Icon Field + Integrated Boundary를 유지한다. 현재 증거는 전면 재설계를 정당화하지 않는다. 키보드 탐색, 조작 이름, 중첩 캡션과 일부 공통 구현 규칙을 정리하는 것이 우선이다. source/commit/install/build/test/prototype changes: none.

## 단일 통합 판정

| 판정 | 항목 | 화면·컴포넌트 근거 | 원인과 개선 효과 |
|---|---|---|---|
| KEEP | 일반 객체/논리 그룹의 형태와 순백색 | InfrastructureObjectNode.tsx:47, TopologyTokens.ts:17. 원형 객체, 둥근 사각 그룹, 프레임 일체형 헤더가 Infra/K8에서 반복됨 | 작은 화면상 크기로 유형과 소속을 읽는 제품 문법이다. 크기·그리드·데이터 관계를 유지한다. |
| KEEP | 객체→Preview→상세의 정보 단계 | TopologyHoverPreview.tsx:83, TopologyHoverPreviewLayout.ts:16. 실제 K8 Preview는 직접8/전체366과 정상/하위 이상을 분리. source anchor/viewport 배치 코드 존재 | 기본 노드에 메트릭을 다시 넣지 않고 필요할 때 정보를 늘린다. 정상 상태색으로 화면 전체를 채우지 않는다. |
| KEEP | 업무 맥락이 있는 검색과 로딩 피드백 | AutoComplete.tsx:96,122,128; TopologySearch.ts:36. bridge0 세 결과에 host를 표시. 키보드 Enter가 객체/상세로 이동. 초기 구성 중 status 확인 | 이름이 같은 자원을 구별하며 반복 조사를 돕는다. 현재 흐름을 유지한다. |
| REFINE P1 | 캔버스 객체의 직접 키보드 탐색 | Topology.tsx:6495–6512, InfrastructureObjectNode.tsx:58. 초기4개 node group에 role/tabindex/name 없음, native focus가 BODY에 남음. 검색의 키보드 대체 경로는 동작 | 마우스 click/dblclick/contextmenu에 집중된 진입점이다. roving focus 또는 동등한 목록/이웃 탐색 경로와 기존 선택·상세 동작을 연결한다. 전체 스크린리더 접근 불가나 WCAG 적합성 실패 전체를 확정하지 않는다. |
| REFINE P1 | 펼침·접기 버튼의 접근성 이름 | App.tsx:6277,6286; TopologyZoomControls.tsx:31,42,52. 실제 두 toolbar button의 accessible name이 빈 값 | Tooltip은 있으나 버튼의 이름 역할을 하지 못한다. 직접 aria-label/현재 조작 범위와 zoom reset의 이름을 제공하여 오조작·추측을 줄인다. |
| REFINE P2 | K8 중첩 프레임의 이름표 충돌 | Topology.tsx:6214–6230. k8s-ui1330-final-managed 확장 및 namespace 중첩의55/33%에서 외부 캡션이 앞 행 이름과 겹침 | 프레임 위 외부 고정 화면 크기 캡션이 인접 객체의 이름 공간과 경쟁한다. 캡션 안전 영역 또는 프레임 내부 위치를 정하고 중복 이름 역할을 분리한다. |
| REFINE P2 | 토큰을 우회한 영역·밀집 관계 색 | InfrastructureObjectNode.css:155; TopologyGraphInk.css:94; TopologyTokens.ts:4,43 | #fff와 #7d8d8d를 역할 토큰으로 관리한다. 향후 팔레트 조정의 일관성을 높인다. 실제 Dark theme 실패는 미검증이다. |
| REFINE P2 | 그래프 모션의 reduced-motion 대응 | Topology.tsx:104,3777,4782,6522와 TopologyStartup.css:11 비교 | graph의500ms D3 카메라/위치 전환에 사용자 선호 분기가 확인되지 않았다. reduced-motion에서 움직임을 줄이되 선택·상태 피드백은 유지한다. 애니메이션 추가가 목적이 아니다. |
| REDESIGN | 현 증거로 확정 항목 없음 | 현재 구조의 장점을 폐기할 근거가 없음 | 후속 키보드 탐색 설계가 필요해도 전체 화면·전체 토폴로지를 재설계하는 것으로 확대하지 않는다. |

우선순위 항목은5개(P0 0 / P1 2 / P2 3). 대량 객체 수 자체, 33%에서 모든 이름을 읽지 못하는 점, 짧은 초기 spinner는 결함으로 분류하지 않았다. 검사 경고와 관찰된 결함을 합산하지 않았다.

## Impeccable 정량 기준 — 부분 범위

| Nielsen 항목 | 점수/4 | 근거 |
|---|---:|---|
| 상태 가시성 | 3 | zoom·선택·검색 결과 수·loading |
| 실제 업무와의 일치 | 4 | host/NIC/VLAN/VM/cluster/namespace 분류 |
| 통제와 자유 | 3 | 선택 해제·맞춤·펼침·접기 |
| 일관성과 표준 | 3 | 공유 문법, 일부 조작 이름 부족 |
| 오류 예방 | n/a | 위험 변경/삭제 작업 미검증 |
| 기억보다 인식 | 2 | 검색 맥락은 좋음, canvas 접근/아이콘 학습 필요 |
| 유연성과 효율 | 2 | 검색/zoom은 효율적, 직접 keyboard 조사 제약 |
| 미학과 최소성 | 3 | 절제된 표면, 중첩 캡션 충돌 |
| 오류 인지·복구 | n/a | 실제 오류/오프라인 미유발 |
| 도움말 | 2 | 검색 키·tooltip·도움말 진입 확인, 내용 미검증 |
| 합계 | 22/32 | 부분 진단 기준, 인증 점수 아님 |

| 기술 audit | 점수/4 | 근거 |
|---|---:|---|
| 접근성 | 1 | graph focus 및 unnamed toolbar |
| 성능 | n/a | profiling/frame timing 미수행 |
| 반응형 | 3 | desktop1687/1280 확인. mobile 요구를 가정하지 않음 |
| 테마 | 2 | 토큰 기반이지만 일부 역할 우회 |
| 구현 일관성 | 3 | 공통 컴포넌트/토큰, 일부 예외 |
| 합계 | 9/16 | 미평가 항목을0점 처리하지 않음 |

## 자동 검사 해석

CLI detect 1회, 3 TSX 파일, exit0, JSON[]: 정적 룰0건. 이것이 제품 품질 무결함을 뜻하지 않는다.
브라우저9개 rule occurrence / 8 element groups: layout-transition4, clipped-overflow-container3, gpt-thin-border-wide-shadow1, bounce-easing1. 같은 결과의 재출력은 중복 집계하지 않았다. Header/detail width transition은 실제 source에 있으나 프레임 저하를 측정하지 않아 성능 결함으로 확정하지 않는다. MUI legend는 라이브러리 동작, clipping3건은 손실 콘텐츠 미입증, menu shadow는 스타일만으로 결함 아님, body bounce/layout은 detector overlay 오염으로 제외한다.

## 실제 확인과 한계

A:1687×775, Infra55%, ablecube31-3 NIC12/VLAN22/VM46(현재 데이터), VM/VLAN33%, host 상세/선택 해제, K8 cluster8→cluster→namespace4 중첩55/33%, 실제 K8 group Preview.
B:초기4객체 DOM/포커스, unnamed buttons, Host click/detail/선택 해제, 검색 Tab/focus-visible,1280×800 header/document overflow. 객체명 #262626 on white 약15.1:1로 읽기 대비 결함을 확인하지 않음.
Parent:1699×787, 실제1044 canonical Infra objects 연결 상태, 구성 중 status, bridge0 검색3결과/host맥락/Enter→선택/상세 흐름. VM Preview native hover 대기는 도구상 확인에 실패했으므로 제품 결함으로 채택하지 않는다. K8 Preview는 실제 관찰했다.
미검증: 모든 NIC 내부/VM network drilldown,100+ 단일 실제 그룹, 전체 오류·빈 데이터·offline recovery, 실제 screen reader, dark theme,200% text scaling, 실제 장시간/대규모 성능.

## 운영자 관점

숙련 운영자는 검색 맥락과 절제된 노드 문법의 이점을 얻지만 keyboard로 이웃 자원을 잇는 경로가 약하다. 처음 쓰는 운영자는 click/dblclick/그룹 chevron/전체 펼침 범위를 학습해야 한다. 사용자의33% overview 목적을 존중하고 정보 수를 줄이기 위해 관계를 삭제하거나 노드를 무조건 키우지 않는다.

## 스킬 사용 상태

Impeccable4.3.1의 critique/audit를 실제 적용했다. emil-design-eng와 Taste는 현재 스킬 목록·로컬 경로에서 미발견이며 실행·설치하지 않았다. 공식 저장소 및 설치 안내는 https://github.com/emilkowalski/skills / https://github.com/Leonxlnx/taste-skill 에서 확인했다. 추가 설치는 Phase0 완료의 필수 조건으로 삼지 않는다. 설치를 후속 승인할 경우 Codex skill instructions가 추가되며 제품 package 의존성 추가는 필요하지 않다.
공식 설치 예(미실행): npx skills@latest add emilkowalski/skills ; npx skills add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend".

## 다음 검토 질문

1. Phase1 우선 검토는 키보드/버튼 의미 보완, K8 캡션 겹침, 토큰/모션 중 무엇인가?
2. K8 캡션은 프레임 안에 통합하는 방식과 외부 전용 공간을 두는 방식 중 무엇을 우선 검토할 것인가?
