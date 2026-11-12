# Netdive 4-B Wall 식별 계약과 양방향 관계 탐색

UI 기준은 `master 3fde1a6`, 작업 브랜치는 `codex/wall-relationship-integration`이다. Analyzer 기준은 `netdive-main 1e32ebfb`, 새 API는 `1a20064f`에 통합했다. 2026-11-12 실제 수집 데이터와 Wall API를 조사하고, 격리된 Wall 검증 환경에서 양방향 이동을 확인했다.

**검증 가능한 VM 연동과 Kubernetes 객체 주소 계약을 구현했으며 운영 배포는 하지 않았다.** 운영 Wall 대시보드 링크 변경안은 별도 JSON으로 준비했다. 기존 Wall 인증서는 Go 기본 TLS 검증에 실패하므로 운영 역방향 API의 준비가 끝난 상태는 아니다. 제품의 TLS 검증을 끄거나 운영 프로토콜·포트를 변경하지 않았다. 인증서 예외가 있는 브라우저/curl의 읽기 조사 응답은 정상 TLS 연동 성공으로 계산하지 않았다.

## 실제 식별자와 매핑

| 대상 | 실제 근거 | 결과와 한계 |
| --- | --- | --- |
| Wall 사용자 VM | 실제 대시보드 `uservm`의 `vm_uuid`, `libvirt_domain_info_meta.uuid` | 123개 메트릭 중 Netdive UUID로 122개 유일 매칭, 1개 중복. domain 이름은 UUID 검증 후 일치 여부 확인에만 사용 |
| Netdive VM | libvirt가 수집한 `Metadata.UUID` | graph ID와 다름. 같은 UUID가 서로 다른 Host에 UP/DOWN 레코드로 남은 실제 사례는 자동 선택하지 않음 |
| Kubernetes Node → Mold VM | CloudStack ProviderID, SystemUUID, Mold VM UUID·domain의 기존 엄격한 matcher | **23개 Node / 23개 VM 재검증**. 이름·IP·Kubernetes UID를 VM UUID로 사용하지 않음 |
| Mold Kubernetes Cluster | 실제 cluster ID로 summary API 조회 | 8개 ID의 `clusterUid`가 실제 수집 `kube-system` Namespace UID 8개와 모두 일치 |
| Kubernetes 자원 | Namespace UID로 클러스터 incarnation을 지정하고 실제 ownership edge로 범위를 확인, 대상 object UID 대조 | 비클러스터 객체 **504개가 각각 정확히 한 범위에서 매칭**. 같은 이름의 자원도 UID와 소속 증거로 구분 |
| Host | Netdive canonical graph ID, 별개의 Mold Host UUID, Wall의 exporter instance | 현재 Wall Host 변수는 주소이며 수집 Host에는 대응 Mold UUID 근거가 없음. 자동 Host 매핑 미구현 |
| Wall 경보 | Alertmanager 응답 58건의 domain·instance·job·kind 등 | **UUID label 0건**. 규칙 UI는 현재 Viewer에서 Unauthorized. 경보의 이름/주소로 VM을 연결하지 않음 |

식별 조사 스냅샷은 원본 1,247개 객체·2,864개 관계였다. 이후 전체 화면 비교 시점에는 수집량이 더 증가했으므로, 아래 화면 검증의 765개 표시 객체와 혼동하지 않는다. 원본·UUID·주소가 포함된 자료는 `out/wall-phase4b/`에만 보존하고 커밋에서 제외했다.

`kube-system` Namespace UID는 기존 Mold summary도 사용하는 **클러스터 incarnation 식별 근거**다. Kubernetes API가 별도 Cluster 객체 UID를 제공한다고 표현하지 않는다. 원본 Cluster graph ID는 수집기가 생성·보관하는 다른 식별자다. 같은 Namespace UID에 여러 root가 연결되거나 한 root에 여러 incarnation UID가 연결되면 모호한 상태로 처리한다.

백엔드는 여전히 raw Kubernetes UID를 graph key로 사용한다. 복제 UID가 수집 시점에 덮어써진 경우 프런트엔드가 사라진 원본을 복구하거나 충돌을 모두 발견할 수 없다. **복제 클러스터까지 보장하는 전역 식별 계약은 미완료**이며 `(수집 설치, Mold cluster ID, incarnation UID, object UID)`와 backend compound ID 마이그레이션이 필요하다. 이번에는 collector·graph ID·관계 계산을 변경하지 않았다.

## 객체 링크 v1 계약

[ExternalObjectNavigation](../src/ExternalObjectNavigation.ts)은 URL을 실제 접근 가능한 canonical 그래프에서 해석한다. URL에서 endpoint·토큰·외부 return URL을 받지 않는다. 로그인 endpoint가 다른 origin이면 객체 진입을 차단한다. `config`·`data` override는 객체 링크와 함께 사용할 수 없으며 기존 일반 접속의 해당 기능은 유지했다.

```text
/ui_v2/?ndv=1&ndKind=vm&ndID=<VM UUID>
/ui_v2/?ndv=1&ndKind=graph&ndID=<현재 Analyzer의 canonical graph ID>
/ui_v2/?ndv=1&ndKind=kubernetes&ndID=<object UID>&ndClusterUID=<kube-system Namespace UID>
```

`vm`은 libvirt의 수집 UUID만 사용한다. `graph`는 현재 Analyzer의 명시적 객체 주소이며 외부 업무 ID나 장기 Kubernetes cluster ID로 재해석하지 않는다. Kubernetes 업무 링크는 UID와 incarnation 계약을 사용해야 한다. 현재 Wall에는 Kubernetes UID를 전달하는 검증된 대시보드가 없어 자동 생성하지 않는다.

선택적 문맥은 `from`·`to`(epoch milliseconds 또는 제한된 Grafana 상대 시간), `wallDashboard`, `wallPanel`, `wallOrg`다. 중복 파라미터, 알 수 없는 버전, 잘못된 UUID·시간·UID는 거부한다. All/다중 VM은 단일 객체로 임의 축소하지 않는다. 조직·대시보드·패널 입력은 권한 증명이 아니다.

Netdive의 기존 세션으로 접근을 확인하고 authoritative SyncReply를 받은 뒤 **한 번** 객체를 해석한다. 잘못된 링크, 미수집/삭제/필터 대상, 중복, 클러스터 근거 부족, 권한 없음, 연결 실패를 구분해 표시한다. 실패할 때 다른 객체를 선택하지 않으며 기존 전체 보기는 사용할 수 있다. 오래된 인증 응답이 새 링크나 해제 상태를 덮어쓰지 않도록 취소 수명을 관리한다.

검증된 객체는 기존 레이어 전환·선택·상세 패널과 `openRelationshipExplorer`로 연결해 1-hop으로 진입한다. 그 뒤 기존 2-hop·필터·관계 상세·재중심·전체 보기 복원 기능을 사용한다. 브라우저 새로고침 및 toolbar refresh는 URL의 객체를 새 그래프에서 다시 검증해 1-hop으로 연다. hop/필터를 URL에 직렬화하는 기능은 추가하지 않았다. 로그인 이동 시에는 같은 앱의 상대 경로만 보존한다.

Wall 시간 범위는 Wall 메트릭 이동에 유지하며, 이를 과거 관계 스냅샷이나 종단 간 통신으로 해석하지 않는다.

## Wall에서 Netdive로 이동

Wall 코드를 복제하거나 대시보드를 재설계하지 않았다. 기존 native DashboardLink와 현재 Wall Toolbar의 `getLinkSrv().getAnchorInfo` 경로를 사용한다. 실제 UUID 변수가 있는 export에만 [준비 스크립트](../scripts/prepare-wall-netdive-link.cjs)를 적용한다.

```sh
node scripts/prepare-wall-netdive-link.cjs \
  --input exported-dashboard.json \
  --output reviewed-dashboard.json \
  --netdive-url http://netdive-host:8082/ui_v2/
```

출력 링크는 `${vm_uuid:percentencode}`, `${__from}`, `${__to}`, `${__dashboard.uid}`, `${__org.id}`를 전달한다. 실제 Wall 브라우저에서 이 변수들이 UUID·시간·대시보드 UID·조직 ID로 해석되는 것을 확인했다. 원래 패널·쿼리·변수·시간·배치·기존 다른 링크는 보존하며 새 Netdive 링크를 앞에 추가한다. 같은 변경을 다시 적용해도 중복 링크가 생기지 않는다. 스크립트는 서버에 쓰지 않고 기존 output/input도 덮어쓰지 않는다. 이름/IP/SQL instance_name 변수만 있는 dashboard는 준비를 거부한다.

현재 운영 export에서 만든 최종 변경안은 로컬 `out/wall-phase4b/wall-dashboard-uservm.integration.json`이다. **운영 Wall DB에는 적용하지 않았다.** 기존 `ablestack-wall` 및 `ablestack-monitor` 소스에도 변경하거나 pull하지 않았다.

## Netdive에서 Wall로 이동

VM 또는 검증된 Kubernetes Node–VM 매칭이 있는 상세 패널에 기존 Ant Design 6 스타일의 **Wall 메트릭** 버튼을 추가했다. 클릭할 때만 새 `GET /api/wall/navigation?vmUUID=...`를 조회한다. 일반 접속·Zoom·Drag·대량 노드 렌더링에는 이 API를 추가하지 않는다. 수집 그래프의 VM UUID가 중복되면 역방향 버튼도 비활성화하고 근거를 안내한다.

Analyzer API는 기존 `registerNetdiveAPIRoutes`의 **topology read 인증·RBAC**를 사용한다. 다음 조건을 모두 만족한 경우에만 URL 후보를 반환한다.

- 저장된 Mold 포털 설정의 Wall origin만 사용하고 고정 GET API만 호출한다. 임의 target 파라미터는 거부하며 redirect를 따라가지 않는다.
- `/api/org`로 실제 조직 ID를 확인한다. 다른 조직 문맥은 연결하지 않고 URL에는 확인한 orgId만 사용한다. Wall의 최종 조직/대시보드 권한 검사는 Wall이 그대로 수행한다.
- 실제 dashboard UID와 Prometheus UUID 변수·datasource를 확인한다. UUID 변수의 **정적 selector 조건도 유지**해 사용자 VM dashboard가 제외한 CCVM/SCVM 등에 그 dashboard를 제공하지 않는다. 다른 변수에 의존하는 동적 selector는 미지원으로 처리한다.
- 해당 UUID의 실제 메트릭이 있고 domain·datasource·exporter instance가 유일해야 한다. 다른 source/instance에 중복되면 URL을 제공하지 않는다. 프런트엔드도 수집 domain과 대조한다.
- 응답 크기 4MiB, dashboard 100개, 요청 시간 제한을 적용한다. 초과/권한/접속 실패를 조용히 일부 성공으로 표시하지 않는다.

Netdive 토큰·쿠키·Mold 인증 정보는 Wall에 전달하지 않는다. TLS 검증은 기본값을 유지한다. 실제 확인된 dashboard·UUID 변수와 orgId로만 링크를 만들며 입력 return URL·임의 경로를 사용하지 않는다. 원래 dashboard가 확인된 후보에 있으면 우선 표시하고 시간 범위와 유효한 panel ID를 유지한다.

현재 API는 **Wall이 공개/anonymous reader에 허용한 조직의 catalog**를 읽는 범위다. 보호된 Wall API에 대해 사용자 세션을 위임하거나 관리자 service account를 우회 적용하지 않는다. 해당 환경은 명시적인 미지원/권한 상태가 된다.

## 실제 UI와 검증 범위

Wall의 기존 검증 runtime binary/assets를 재사용하고 source DB를 **read-only SQLite backup**으로 복사했다. 별도의 QA DB에 실제 VM dashboard 복사본과 실제 Prometheus read source만 추가했다. 전용 세션 쿠키 이름을 사용하고 QA의 경보 평가/발송은 비활성화했다. 원본/운영 DB·기존 서비스·사용자 탭은 전환하지 않았다. QA 프로세스와 브라우저 TaskSpace는 종료했다.

임시 local API adapter는 새 Go `loadWallNavigation` 함수를 실제 Wall QA API에 연결했다. 인증/RBAC는 별도로 실제 HTTP·Casbin·token/cookie/비밀번호 경로의 기존 통합 테스트에 새 route를 포함해 검증했다. 임시 adapter는 커밋에 포함하지 않았다. 이 범위를 운영 Analyzer 배포나 실제 비밀번호 로그인 완료로 표현하지 않는다.

| 브라우저 검증 | 결과 |
| --- | --- |
| 실제 Wall native Netdive 링크 → VM | 1-hop, 객체 3개·수집 관계 4개, 기존 VM 상세 패널 연동 |
| Netdive → Wall dashboard | 동일 VM UUID·시간 범위·dashboard 유지. 조직 범위도 대조 |
| 다른 조직 문맥 | URL 생성 차단 |
| 실제 중복 VM UUID | 진입 ambiguous, 해당 graph 레코드의 역방향 버튼 disabled |
| 없는 UUID / 잘못된 링크 | not-found / invalid, 전체 보기 유지, 임의 객체 선택 없음 |
| Host canonical graph ID | 기존 Host 상세 및 1-hop 탐색, Wall 자동 ID 매핑과 구분 |
| Kubernetes Pod UID + incarnation | 1-hop 4개 / 2-hop 25개, YAML 실제 로딩 |
| Kubernetes Node UID + incarnation | 1-hop 4개, 기존 Node 상세와 VM 메트릭 버튼 표시. Node별 Wall 왕복은 미검증 |
| Hover Preview·native Zoom/Drag | 정상 |
| toolbar refresh | 같은 URL 객체로 재검증 후 1-hop |
| 일반 직접 접속 / 링크 해제 | 외부 진입 배너·Explorer 없이 전체 보기, 기존 선택 맥락 유지 |

외부 URL 첫 진입에서 상세 패널 width가 0→500px로 열리는 도중 Fit이 실행되어 노드가 패널 뒤에 가리는 문제를 발견했다. 기존 `--netdive-selection-panel-width` 토큰의 **최종 폭**을 Fit에 확보하도록 수정했다. 일반 전체 배치나 Zoom/Drag handler는 바꾸지 않았다. 0/128/512px 중간 프레임에서도 동일한 가시 범위를 확보하는 회귀 테스트와 실제 화면으로 확인했다. 기존 보기 설정 도구가 상단 객체 일부를 가리는 경우는 남아 있어, 후속으로 도구의 자동 접힘/배치 개선을 검토할 수 있다.

로컬 화면(`out/wall-phase4b/`, 커밋 제외): `wall-native-link.png`, `wall-to-netdive.png`, `netdive-to-wall.png`, `wall-roundtrip.png`, `entry-missing.png`, `entry-duplicate.png`, `entry-wrong-org.png`, `duplicate-outbound.png`, `entry-kube-pod.png`, `entry-kube-2hop.png`, `kube-yaml.png`, `wall-alerts.png`.

## 기능과 성능 회귀

동일 source baseline과 현재 source를 실제 환경에서 같은 옵션으로 비교했다. 수집량이 이전 단계보다 증가한 시점의 결과다.

| 전체 보기 | 전후 표시 객체 | 경로 | 결과 |
| --- | ---: | ---: | --- |
| Infrastructure 객체형 전체 확장 | 765, 그룹 26 포함 | 계층 872 / 트래픽 822 | 좌표·경로 문자열 일치, 겹침·끝점·치수 오류 0 |
| Kubernetes 객체형 전체 확장 | 343, 그룹 9 포함 | 수집 관계 SVG 151 | 좌표·경로 문자열 일치, 겹침·끝점·치수 오류 0 |

상세 판정·로그·YAML 구현, 전체 그래프·관계·worker·Compact/flextree는 보존했다. `renderTree`, `renderNodeContents`, `setZoomLevel`, `scheduleViewportPaint`, `flushViewportPaint` 본문은 기준 버전과 동일하다. 카드형 복구·간결한 모드의 기존 설정을 유지한다. d3-flextree 2.1.2 / d3-color 3.1.1 및 의존성 lock은 변경하지 않았다.

TypeScript 통과, UI production build 통과(기존 webpack 크기 경고 2개), 전체 테스트 **1,222 통과 / 기존 14 실패 / 신규 0 실패**다. 기존 실패의 suite/이름도 모두 일치한다. InfrastructureSummaryDensity 2, KubernetesDetailUIContract 9, KubernetesVerdictCriteria 1, OperationalPanelStyles 2이며 기존 판정 기준·타이포그래피 문제는 해결됐다고 보지 않는다. 새 12개 테스트는 URL/UID/scope/중복·삭제, 권한/취소 수명, selector/URL 안전성, JSON 보존, authoritative refresh와 초기 camera를 다룬다.

Analyzer `go test ./api/server -count=1` 및 `go build ./api/server` 통과. 새 API의 기본 TLS 거부/정상 trust, redirect 차단, Wall 401/403/404, response 제한, 잘못된 UUID/임의 target, 정적 selector·메트릭·domain/instance 중복과 조직 범위를 검증했다. 전체 Analyzer executable·설치 패키지를 빌드하거나 배포하지는 않았다.

같은 production object fixture를 warm-up 후 순서를 바꿔 각 2회 측정했다. 실제 API 조회는 제외하고 검증 앱 페이지를 비우고 자체 dev compiler를 정지했다. 기존 사용자 서비스는 유지했다.

| fixture | 기준 최초 표시 | 변경 후 | 변화 |
| --- | ---: | ---: | ---: |
| 100 VM / 표시 244개 | 3.389초 (3.336–3.441) | 3.610초 (3.303–3.918) | +6.5% |
| 100 Pod / 표시 109개 | 0.613초 (0.593–0.633) | 0.622초 (0.612–0.631) | +1.4% |

데이터·치수 hash 및 DOM 수가 같고 두 fixture 모두 겹침·끝점·치수 오류 0이다. 표본 범위가 겹치지만 작은 표본으로 동등성이나 퇴행 부재를 확정하지 않는다.

100회 동기 Zoom/이동 비용 중앙값은 Infrastructure **247.7/34.4 → 229.6/34.2ms**, Kubernetes **118.8/18.3 → 135.0/31.4ms**였다. Kubernetes 이동의 변경 후 두 표본은 42.5/20.3ms로 편차가 크다. 이는 OS CPU 사용률·paint·FPS가 아니며 안정 환경 성능 판정은 남아 있다. 원본 표본을 포함한 [측정 JSON](measurements/wall-relationship-integration-2026-11-12.json)에 결과와 한계를 기록했다.

## 운영 적용 조건과 추가 개선

| 우선순위 | 남은 작업 / 근거 |
| --- | --- |
| P0 | 기존 Wall HTTPS 인증서의 유효성·신뢰 검증. 기본 Go client가 `ccvm certificate is not standards compliant`로 실패하므로 현재 운영 역방향 조회는 불가. TLS 검증을 끄지 않음 |
| P0 | Analyzer API와 UI 동시 준비 후 Wall JSON 검토·적용. backend → UI → 직접 객체 링크 확인 → Wall 링크 적용 순서. 운영 DB 변경은 수행하지 않음 |
| P0, 복제·다중 설치 전 | backend raw UID를 compound identity로 마이그레이션하고 클러스터 재등록/clone 수명을 정의. 현재 8개 정상 scope 검증을 모든 clone 환경의 보장으로 확대하지 않음 |
| P1 | Host agent/Mold UUID의 권위 있는 매핑과 Wall 안정 ID label. 현재 name/IP 기반 변수만으로는 자동 연동하지 않음 |
| P1 | 경보 생성 시점에 UUID·설치/조직 scope를 보존. 현재 58건에는 UUID가 없고 rules UI 권한도 부족해 경보→객체 연동 미구현. query join은 NoData/중복/cardinality·임계치 의미를 먼저 검증해야 함 |
| P1 | Kubernetes UID/cluster incarnation을 전달하는 실제 Wall dashboard와 label 계약. 현재는 직접 URL 및 Node→검증된 VM 메트릭 경로만 확인 |
| P1 | 보호된 Wall API의 최소 권한 인증 계약. 현재 anonymous-readable org만 검증하며 기존 Netdive 토큰을 Wall 토큰처럼 사용하지 않음 |
| P2 | 안정 환경 성능 확인, 기존 상세 판정 실패·Node 시각 포맷·연결 자원 집계 기준 점검, 보기 도구의 상단 객체 가림 개선 |

현재 컨테이너 로그 스트림, EndpointSlice collector, 실제 운영 비밀번호/조직별 로그인·배포 왕복은 미검증/미지원 상태로 유지한다. Wall을 메인 플랫폼으로 두고 검증된 객체만 기존 Netdive 관계 그래프에 연결하는 개발 기반은 마련했지만, **운영 4-B 전체 완료나 Host·경보·Kubernetes Wall dashboard 전면 지원을 선언하지 않는다.**
