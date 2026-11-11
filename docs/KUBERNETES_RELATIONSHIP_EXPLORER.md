# Kubernetes 4-A단계 객체형 토폴로지와 관계 탐색

기준은 로컬 master `6223e8a`, 작업 브랜치는 `codex/kubernetes-relationship-explorer`다. Infrastructure의 객체 노드와 주변 관계 탐색을 Kubernetes에 재사용했다. 실제 수집 객체 512개와 관계 1,009건, 동일 조건 production fixture로 검증했다. Kubernetes 기본값은 기존 카드형이며 **보기 설정 → 간결한 객체 노드**로 전환한다. 주변 관계 탐색에서는 공통 객체형 렌더러를 사용한다.

기존 전체 보기의 계층·표시 정책, 상세 패널, 상태 판정, 수집기, Infrastructure 배치·네트워크·트래픽, 배포 프로토콜·포트와 의존성은 유지했다. Wall 연동은 구현하지 않았다.

## 시각적 개선

Infrastructure와 동일한 이름·유형·상태 표현과 선택 테두리를 사용한다. Kubernetes에는 Namespace 문맥을 함께 표시하며, 실제 상태 배지와 파란 선택 테두리를 구분한다. 일반 객체는 360×112, 합성 그룹은 360×144로 통일했다. 합성 그룹은 직접 하위 개수·접힘 상태와 점선 경계로 구분한다. 실제 Namespace 객체를 합성 그룹으로 바꾸지 않는다.

기존 flextree 계층 가중치, Node·Namespace·Controller·Pod·Storage 레인과 Namespace packing을 재사용한다. 객체형 모드의 세로 기준 간격은 240으로 맞추고, 클러스터 경계에는 기존 Host의 일정한 padding·모서리·얇은 프레임을 적용했다. Namespace 내부 경계는 기존 packing envelope를 유지해 인접 영역 침범을 피한다. 카드형에서는 종전 치수·프레임을 그대로 사용한다.

전체 펼침의 표시 객체는 전후 모두 **343개, 합성 그룹 9개 포함**이다. 원본 512개와 다른 이유는 기존 전체 보기에서 ReplicaSet·Service를 별도 레인에 표시하지 않고, 컨트롤러 중심 Pod 표시 정책과 합성 그룹을 사용하기 때문이다. 이번 변경으로 객체를 더 숨기지 않았다. ReplicaSet·Service도 canonical 데이터에 남아 주변 탐색에서 개별 객체로 표시된다.

| 실제 장면 | 전후 표시 객체 / 합성 그룹 | 겹침 / 끝점 이탈 / 치수 오류 |
| --- | ---: | ---: |
| 기본 접힘 | 1 / 1 | 모두 0 |
| 한 클러스터 부분 확장 | 17 / 2 | 모두 0 |
| 전체 펼침 | 343 / 9 | 모두 0 |

동일한 1600×900 viewport, 레이어, 펼침 상태와 클러스터로 비교했다. 전체 배치 영역은 **94,714×3,092.5 → 72,550×1,568**로 폭 23.4%, 높이 49.3% 줄었다. 부분 확장의 선택 범위 맞춤 화면은 각각의 실제 Fit 결과이므로 배율이 다르다. 카드형 좌표·치수 hash는 기준 버전과 일치한다.

**8개 클러스터 전체 Fit은 여전히 2%다.** 전체를 동시에 읽는 문제까지 해결된 것으로 평가하지 않는다. 검색·그룹 확장과 객체 중심 탐색을 우선하며, 화면 맞춤을 위해 객체나 관계를 생략하지 않는다. 소규모 6 Pod fixture에서는 15개 표시 객체를 추가 그룹화 없이 한 화면에 표시했다.

실제 환경 이름과 주소가 포함된 로컬 화면 자료는 `out/kubernetes-phase4a/`에 보존하고 커밋에서 제외했다.

| 장면 | 변경 전 | 변경 후 |
| --- | --- | --- |
| 기본 | `before-default.png` | `after-default.png` |
| 부분 확장 전체 Fit | `before-partial.png` | `after-partial.png` |
| 같은 클러스터의 부분 확장 범위 Fit | `before-partial-focused.png` | `after-partial-focused.png` |
| 전체 펼침·전체 Fit | `before-full.png` | `after-full.png` |
| 실제 주변 관계 탐색 | — | `explorer-pod-1hop.png`, `explorer-pod-2hop.png`, `explorer-owner.png`, `explorer-node.png`, `explorer-namespace.png` |
| 소규모 합성 환경 | — | `small-kubernetes-fixture.png` |

## 관계 데이터와 검증 근거

[KubernetesRelations](../src/KubernetesRelations.ts)는 **이미 수집된 edge**를 UID·클러스터·Namespace·Spec으로 검증한다. selector나 표시 트리에서 새 edge를 만들지 않는다. 화살표는 원본 Parent → Child이며 hop 거리는 양방향 인접 거리다. 소유·참조·스케줄링을 통신이나 장애 전파로 해석하지 않는다.

실제 지원·수집 객체는 Cluster 8, Node 23, Namespace 44, Deployment 62, ReplicaSet 92, StatefulSet 6, DaemonSet 16, Pod 176, Service 49, PVC 12, PV 24다. 전체 원본은 1,225개 객체·2,796개 관계이며 아래 1,009건은 Kubernetes 내부 관계다.

| 탐색 유형 | 수집 관계 | 수 | 검증 근거 |
| --- | --- | ---: | --- |
| 소속·구성 | Cluster → Node/Namespace/PV, Namespace → namespaced 객체 | 504 | 같은 수집 클러스터, Namespace와 객체 UID |
| 소유 | Deployment → ReplicaSet, Controller → Pod | 236 | OwnerReference kind·UID, Namespace 일치 |
| 스케줄링 | Node → Pod | 173 | Pod.spec.nodeName와 K8s.Node 일치, 수집된 Node UID 근거가 있으면 함께 검증 |
| 참조 | Service → Pod | 71 | 같은 Namespace의 실제 selector와 Pod labels |
| 스토리지 연결 | Pod → PVC, PVC → PV | 25 | Spec claimName 13건, Bound/volumeName/claimRef UID 12건 |
| 미분류 | — | 0 | 현재 스냅샷 기준 |

Pod 176개 중 Node 관계는 173건이다. 배치되지 않은 Pod에 Node 관계를 임의로 추가하지 않았다. Kubernetes JSON의 lowerCamelCase와 수집된 Go 구조체의 UpperCamelCase·중첩 VolumeSource를 모두 검증한다. 삭제된 객체/edge, 다른 클러스터·Namespace, 재생성 전 owner/claim UID, 모순된 스케줄링, 동일 scope의 중복 UID는 검증된 탐색 관계로 승격하지 않는다. 비활성 클러스터 관계에는 수집 스냅샷임을 표시한다. CollectionStatus가 active라는 사실만으로 데이터의 최신성을 보장하지 않는다.

인접 `skydive` 저장소의 `topology/probes/k8s/`를 읽어 생성 경로도 확인했다. `cache.go`는 Kubernetes UID를 graph ID로 사용하고 ClusterName을 보충한다. `linker.go`는 Parent/Child와 출발 객체 유형의 RelationType을 기록한다. `namespace.go`, controller linkers, `node.go`, `service.go`, `persistentvolumeclaim.go`의 소속·OwnerReference·nodeName·selector·volumeName 생성 근거를 대조했다. 백엔드 코드는 변경하지 않았다.

EndpointSlice는 **현재 수집기 등록·구현과 실제 데이터에 없다.** Service/EndpointSlice label 및 targetRef UID에 대한 프런트엔드 분류 계약만 단위 테스트했다. 기존 수집기의 Endpoints, StorageClass, Job/CronJob, ConfigMap/Secret/ServiceAccount, PV Node affinity도 이번 실제 스냅샷에는 없으므로 실연동 검증으로 보고하지 않는다. 이름이 같다는 이유로 이 객체나 통신 경로를 합성하지 않는다.

## 공통 Relationship Explorer

기존 [TopologyRelationGraph](../src/TopologyRelationTraversal.ts), [RelationshipExplorerControls](../src/RelationshipExplorerControls.tsx), `collectedRelations`, flextree·SVG·연결선 worker·Hover Preview를 사용한다. [TopologyRelations](../src/TopologyRelations.ts)는 도메인별 분류기를 연결하는 작은 dispatch이며 새 그래프나 중복 렌더러가 아니다. `TopologyObjectNode`는 기존 `InfrastructureObjectNode`의 동일한 memoized 컴포넌트 별칭이다. Ant Design 6의 Checkbox·Select·Button·Tag·Typography와 기존 토큰을 재사용한다.

선택 객체의 보기 설정 버튼 또는 문맥 메뉴로 진입해 1-hop → 한 단계 확장 → 2-hop 이상 탐색한다. 소속·구성 / 소유 / 스케줄링 / 참조 / 스토리지 필터를 각 hop에 적용한다. 연결선 또는 관계 Select는 원본 관계 유형·방향·근거와 양 끝 UID·클러스터·Namespace를 표시한다. 객체 선택은 기존 상세 패널로 연결되고 선택 객체로 재중심 탐색할 수 있다. 전체 보기로 돌아가면 펼침·그룹·카메라를 복원하면서 선택을 유지한다. 같은 객체로 재진입하면 hop·필터·카메라를 복원한다.

Kubernetes에는 기존 Infrastructure의 200개 초기 표시 제한을 적용하지 않는다. 작은 범위에 그룹을 추가하지 않으며, 기존 공통 안전 한도인 6-hop / 객체 1,000개 / 관계 검사 20,000회에 도달하면 일부 표시임을 알린다. 30개를 넘는 밀집 범위의 초기 Fit은 중심 객체를 기준으로 하며 필터·이동으로 탐색한다. 라이브 객체가 추가돼도 최초 객체 수 때문에 표시가 잘리지 않는다.

표시용 부모는 검증된 UID 소유 관계를 Namespace 소속보다 우선하며 스케줄링은 그다음이다. 다른 관계는 연결선으로 유지하고 canonical parent는 수정하지 않는다. 전체 Namespace subtree를 전제로 한 추가 packing은 주변 범위에 적용하지 않아 owner와 직접 인접 관계의 배치를 보존한다. 전체 보기의 packing은 그대로다.

| 실제 중심 객체 | 1-hop 표시 객체 | 2-hop 표시 객체 |
| --- | ---: | ---: |
| Pod | 4 | 25 |
| Node | 10 | 36 |
| Namespace | 22 | 34 |
| Deployment | 4 | 39 |
| ReplicaSet | 3 | 22 |
| Service | 4 | 27 |
| PVC | 4 | 24 |
| PV | 3 | 16 |

모두 그룹 추가 0, 겹침·끝점·치수 오류 0이었다. Pod의 소유 필터는 Deployment–ReplicaSet–Pod 5개 객체를 표시했다. 실제 브라우저에서 UID 관계 상세, ReplicaSet으로 재중심 탐색, 전체 보기 왕복 좌표·배율·펼침·선택 일치, 2-hop/소유 필터 재진입 복원을 확인했다.

## 기존 기능과 테스트

전역 검색 → 객체 선택, 그룹 확장·접힘, 문제 목록 → Pod 이동, 기존 Hover Preview 카드, 우측 Pod 상세·YAML 실제 로딩을 확인했다. 카드형/객체형 왕복 후에도 YAML 내용과 **활성 YAML 탭**을 유지했다. Node 상세의 CPU·메모리·Pod 현황·상태 조건·위험 및 종속성·연결 자원도 확인했다. 상태 판정 코드와 로그·YAML·진단 패널 구현은 변경하지 않았다.

선택 Pod에는 수집된 컨테이너 정보가 없어 로그 빈 상태만 검증했다. **실제 컨테이너 로그 스트림 수신은 미검증**이다. Node 생성 시각의 `[object Object]` 표시도 발견했으며, 기존 상세 데이터 포맷 문제로 별도 정리가 필요하다.

실제 토폴로지에서 네이티브 wheel Zoom은 0.8 → 1.0556, Drag는 (-50,+20) 이동을 반영했다. 소규모 production fixture에서도 네이티브 Zoom·Drag·객체 선택 후 오류 0이었다.

Infrastructure 전후는 **740개 표시 객체·847개 계층 가이드·790개 트래픽 경로**, 좌표와 모든 경로의 `d` 문자열이 동일했다. 겹침·끝점 이탈·치수 오류 모두 0이다. D3/SVG/flextree·worker·Compact 알고리즘과 `d3-flextree 2.1.2`, `d3-color 3.1.1`은 유지했다. Semantic Zoom과 새 엔진은 없다.

| 검사 | 결과 |
| --- | --- |
| `npx tsc --noEmit` | 통과 |
| Production build | 통과, 기존 webpack bundle/entrypoint 크기 경고 2개 |
| 전체 테스트 기준 버전 | 1,199 통과 / 14 실패 |
| 전체 테스트 변경 후 | **1,210 통과 / 기존 14 실패 / 신규 0 실패** |
| 새 검증 | 관계·UID·scope·재생성·selector·스토리지·hop/filter·복원·소유 우선순위·객체 치수 등 11개 |

기존 14개 실패의 suite/이름을 기준 로그와 비교해 모두 동일함을 확인했다. InfrastructureSummaryDensity 2개, KubernetesDetailUIContract 9개, KubernetesVerdictCriteria 1개, OperationalPanelStyles 2개다. 소스 문자열 계약 실패를 모두 낡은 테스트로 간주하지 않는다. 특히 Cluster 판정 근거와 상세 화면의 11px 하한 문제는 운영 화면 품질의 남은 위험이다. 정확한 실패 이름과 집계는 [측정 JSON](measurements/kubernetes-relationship-explorer-2026-11-11.json)에 포함했다.

## 성능 비교

Apple M4 / macOS 26.5.2 / Node 25.9.0 / Chromium 156, viewport 1600×900·fixture 높이 720px. 기준 소스와 변경 소스를 각각 production으로 빌드하고 같은 fixture·의존성 lock·데이터를 사용했다. 워밍업 후 mount부터 기존 settle/React root idle까지 측정했다. 실제 API 조회·수집 지연·production 앱 전체 시작 시간은 포함하지 않는다. 측정 중 라이브 앱 탭은 비우고 자체 dev 컴파일러는 정지했다. 30/100 Pod는 순서를 바꾼 짧은 확인 측정을 포함한 각 3회 중앙값이며, 6 Pod는 각 1회다.

| Pod 수 | 기존 카드형 | 변경 후 카드형 | 변경 후 객체형 | 기존 카드 대비 객체형 |
| --- | ---: | ---: | ---: | ---: |
| 6 | 0.272초 | 0.269초 | 0.241초 | -11.5% |
| 30 | 0.487초 | 0.575초 | 0.300초 | -38.4% |
| 100 | 1.504초 | 1.545초 | 0.646초 | -57.1% |

6/30/100 Pod의 표시 객체는 15/39/109개이며 데이터 hash가 전후 일치했다. 100 Pod DOM은 2,982 → 2,708개, 동기 `renderTree` 합계는 첫 표본 58.6 → 57.0ms, 호출은 모두 4회였다. 동기 트리 배치가 빨라졌다고 주장하지 않는다. 더 가벼운 노드와 줄어든 DOM에서 표시 시간 감소를 관측했으며 비동기 React commit·paint 각각의 인과 비용은 분리 측정하지 않았다.

**카드형 복구 모드의 30 Pod 중앙값은 +18.1%**였다. 표본 범위 409–519ms와 458–582ms가 겹치고 동기 renderTree는 29.2 → 29.9ms였으므로 원인을 확정하지 않았다. 100 Pod 카드형은 +2.7%다. 복구 모드까지 회귀가 전혀 없다고 주장하지 않고 별도 추적 대상으로 남긴다.

100 Pod의 Zoom 100회 동기 변환 중앙값은 기존 카드형 111.2 → 객체형 117.4ms, 이동 100회는 24.2 → 16.9ms였다. Infrastructure 100 VM의 객체형 최초 표시는 각 3회 중앙값 **3.483 → 3.577초(+2.7%)**, 범위 3.276–3.495초와 3.448–3.599초로 겹친다. Zoom/이동 100회 동기 비용은 208.8/33.3 → 198.4/33.4ms였다. 큰 반복 퇴행은 관측하지 않았지만 작은 표본으로 통계적 동등성을 보장하지 않는다.

동기 변환 시간은 **OS CPU 사용률이나 화면 paint/FPS가 아니다.** 앞 단계에서 idle/plain SVG에도 발생했던 브라우저 프레임 간격 문제를 해결한 장시간 안정 환경 검증은 이번에 추가하지 않았다. 새로운 안정 FPS 수치나 과거 16.47초 대비 향상률은 제시하지 않는다. 전체 원본 수치·범위·오류 집계는 [측정 JSON](measurements/kubernetes-relationship-explorer-2026-11-11.json)에 보존했다.

## 4-B Wall 연동 계약 제안

실제 비클러스터 Kubernetes 객체 504개는 모두 수집 UID가 있고 graph ID와 일치하며 중복·충돌 UID가 없었다. **이 사실을 모든 객체의 graph ID가 외부 시스템 UUID라는 계약으로 일반화하면 안 된다.** Cluster 레코드는 수집기가 ClusterName에 따라 생성·보관하는 graph ID이며 Kubernetes object UID/ClusterUID가 없다. 현재 프런트엔드는 ClusterName을 scope fallback으로 쓰므로 클러스터 복제·재등록의 영구 식별자로 충분하지 않다.

기존 [KubernetesNodeVMIdentity](../src/KubernetesNodeVMIdentity.ts)의 엄격한 matcher를 실제 Node와 VM 상세 캐시로 실행했다. Node 23개 모두 ProviderID와 SystemUUID가 수집돼 있고, 두 근거가 일치하는 **Mold VM 23개와 일대일 매칭**됐다. VM 상세 레코드 602개를 사용했으며 별도 inventory VM 배열은 비어 있었다. 이는 기존 식별 가능성 검증이며 Wall 진입이나 로그 API의 실연동 완료를 의미하지 않는다.

4-B에서는 다음 식별자를 분리한 versioned 계약이 필요하다.

| 식별자 | 용도 / 계약 |
| --- | --- |
| `graphID` | 현재 Netdive canonical 객체를 가리키는 opaque ID. UUID 형식으로 종류를 추정하지 않음 |
| `clusterUID` | 수집 클러스터의 안정적인 등록 ID. 이름 변경/재등록/복제 의미를 서버에서 정의하고 수집 데이터에 제공해야 함 |
| `objectUID` | Kubernetes 생명주기 UID. `clusterUID`와 함께 유일한 키로 사용 |
| `kind`, `namespace`, `name` | 종류 검증·표시·오류 진단. 이름/IP만으로 자동 매칭하지 않음 |
| `moldVMUUID` | CloudStack ProviderID/SystemUUID 및 Mold domain 근거를 검증한 VM ID. Kubernetes UID와 별개 |
| Wall 외부 ID / scope | Wall 설치·데이터소스 범위와 자원 ID. 실제 Wall 라벨·객체 모델을 분석한 뒤 resolver 입력을 확정 |

예상 진입 입력은 `schemaVersion`, `sourceScope`, `domain`, `clusterUID + objectUID` 또는 검증된 `moldVMUUID`다. resolver는 접근 권한·데이터 최신성·유일 매칭을 확인한 뒤 canonical graphID를 반환하고, 기존 선택/주변 탐색 진입을 사용한다. 미수집·삭제·모호·권한 없음·오래된 매칭은 구분해 처리한다. Namespace/name/IP나 UUID 모양으로 추측하지 않는다. 메트릭·경보의 역방향 링크도 같은 매핑 계약을 재사용한다. 새 URL, 인증 처리, Wall 화면, 포트 전환은 이번에 구현하지 않았다.

백엔드 `cache.go`의 node map은 raw UID를 키로 사용하므로 복제된 UID가 다른 클러스터에서 덮어써진 후에는 프런트엔드가 원본을 복구할 수 없다. 현재 scope/중복 guard는 잘못된 탐색 확장을 막는 방어이며, **클러스터별 backend ID 계약을 대체하지 않는다.** 해당 변경은 별도 수집/API 마이그레이션으로 검토해야 한다.

## 남은 개선과 진행 판단

| 우선순위 | 개선 | 근거 / 이번 반영 |
| --- | --- | --- |
| P0, 복제·다중 설치 Wall 연동 전 | 안정적인 clusterUID와 compound identity, 외부 resolver 계약 | 현재 수집 ClusterUID 부재·raw UID backend key. 이번에는 분석·프런트엔드 guard만 반영 |
| P1 | 수집 시각·상태·판정 근거 정리, 기존 Kubernetes 계약 실패 해결 | 실제 Node 생성 시각 `[object Object]`, 최근 수집 시각 불명확, 기존 Cluster 판정 기준 실패. 상세 패널 재설계 없이 별도 수정 필요 |
| P1 | EndpointSlice 수집과 삭제·targetRef UID 관계를 백엔드부터 검증 | 현재 수집기 부재. 프런트엔드 타입만으로 지원 완료 처리하지 않음 |
| P1, 운영 기본값 전환 전 | 실제 컨테이너 로그, 부재 객체 유형과 데이터 갱신·삭제의 연동 QA | 현 스냅샷에 검증 대상 없음. 현재 상태 판정·로그 코드는 보존 |
| P2 | 8개 클러스터 전체 보기와 긴 공통 접두사 이름의 탐색 개선 | 전체 Fit 2%, 간결한 노드에서 긴 Node 이름의 끝부분은 hover/상세 필요. cluster 선택·범위 이동을 우선 검토 |
| P2 | 카드형 30 Pod 표시 편차와 안정 환경 프레임/OS CPU 측정 | 작은 표본의 카드형 중앙값 증가 및 프레임 측정 제약. 과도한 벤치마크는 이번 범위에서 제외 |
| 반영 완료 | UID 소유 우선순위, 범위 탐색의 Namespace packing 분리, live 객체 초기 개수 제한 제거 | 실제 RS/Namespace/Node 다중 관계와 동적 추가에서 잘못된 표시 부모·잘림 방지 |
| 반영 완료 | Go VolumeSource와 JSON 참조 포맷 모두 검증 | 실제 Pod→PVC 13건을 누락하지 않고 증거 기반 분류 |

4-B의 **식별 계약·resolver 설계는 진행 가능**하다. 실제 Wall 연동과 운영 기본값 전환의 완료 판정은 위 식별자·최신성·로그 검증이 끝난 뒤 내려야 한다. 이번 결과는 Kubernetes 전체 보기의 구조와 기존 기능을 유지하면서 Infrastructure와 같은 객체 표현·탐색 규칙을 사용할 수 있는 기반이며, 대규모 전체 Fit과 기존 상세 판정 문제까지 해결된 상태는 아니다.
