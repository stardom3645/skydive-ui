# ABLESTACK Wall Kubernetes Monitoring — 5단계 Monitoring Add-on 자동 관리 아키텍처

작성일: **2026-11-13 / Asia/Seoul**  
문서 상태: **설계 제안 — 미구현·미배포**  
개발 준비 판정: **6단계의 읽기 전용 inventory·상태 저장·권한 계약부터 개발 가능. 운영 설치·수집 승인을 뜻하지 않음.**

## 01. 설계 목표와 결정

**권장 아키텍처는 C: CCVM의 독립 경량 Monitoring Add-on Manager다.** `ablestack-monitor`에서 패키징하고, Wall의 얇은 Grafana App Plugin이 인증된 관리 화면/API gateway를 제공한다. Netdive는 기존 Kubernetes 관계·상세·문제 탐색 역할을 유지한다.

핵심 결정:

1. 클러스터마다 Prometheus Server를 설치하지 않는다. 중앙 Wall Prometheus를 재사용한다.
2. 클러스터 안에는 관리되는 node-exporter DaemonSet와 kube-state-metrics(KSM) Deployment를 기본 후보로 배치한다. kubelet/cAdvisor는 기존 endpoint를 사용한다.
3. metrics-server는 Mold의 Kubernetes 기본 Add-on 담당으로 분리한다. Wall의 상세 모니터링 필수 구성으로 묶지 않는다.
4. **자동 발견은 기본, 설치는 관리자 수동 활성화가 1차 기본값**이다.
5. 설치는 **검증·고정된 manifest bundle + Kubernetes API/Server-Side Apply(SSA)**로 관리한다. Manager가 원하는 상태와 실제 상태를 비교하고 작업을 복구한다.
6. 기본 수집 프로파일은 **CA/SAN을 검증하는 직접 TLS pull**이다. 현재 Node 접근/TLS 조건은 미충족이다. API Proxy를 자동 우회 수단으로 사용하지 않는다.
7. Prometheus는 **`scrape_config_files`로 관리 Job을 분리하고, Job 내부의 `file_sd_configs`로 Target을 갱신**한다. cluster별 TLS/수집 설정은 별도 Job으로 유지한다.
8. Wall UI는 **Grafana App Plugin + backend resource handler → 로컬 Unix socket Manager**를 사용한다. Kubernetes 설치 로직이나 root shell을 Grafana에 넣지 않는다.
9. 관리 API·작업 DB·경로·Plugin ID의 새 이름은 모두 **초안**이다. 현재 존재하는 endpoint나 서비스로 표시하지 않는다.
10. WAL 장애 복구는 별도 이슈다. 이 설계에서는 TSDB/WAL에 접근하거나 수정하지 않는다. 격리 시험과 운영 등록의 gate를 분리한다.

이번 작업은 소스·기존 보고서·공식 사양 분석과 이 문서 작성만 수행했다. 운영 API 호출, 설치, 코드/설정 변경, Restart/Reload, 인증정보 조회·복사, RBAC·방화벽 변경, 대시보드 Import, Git pull/checkout/merge는 하지 않았다. 향후 HTTPS 중앙 배포·443/19100 전환을 현재 환경으로 가정하지 않았다.

## 02. 기존 코드 분석 결과와 분석 기준

### 02.1 실제 로컬 저장소와 요청 기준의 차이

아래 commit은 조회 시점 로컬 값이다. 원격 최신 상태를 fetch하거나 working tree를 변경하지 않았다.

| 저장소 | 실제 작업 위치·branch / HEAD | 요청한 참고 ref와 차이 |
|---|---|---|
| 문서 작성: `stardom3645/skydive-ui` | `master / 3e4c9d4` | 보고서만 추가. 기존 dist 변경 보존 |
| Netdive: `stardom3645/skydive` | `codex/kubernetes-metrics-api-diagnosis / db254a33` | 로컬 `netdive-main=1a20064f`, 로컬 원격추적 ref `origin/netdive-main=1e32ebfb`. 현재 checkout과 다름 |
| Wall: `stardom3645/ablestack-wall` | `codex/wall-modern-lite / 44a833458b`, 다수 기존 미커밋 변경 | `diplo-260908=93a8d4f094`. 현재 modern UI와 다름 |
| Wall 배포: 로컬 `ablestack-monitor` | `master / c07ac15`, config_wall.py 등 기존 변경 | 요청의 ablecloud-team/ablestack-monitor 소스. 로컬 spec도 이 upstream을 가리킴 |
| Mold 참고: 로컬 `ablestack-cloud` | `codex/europa-alert-rules-improvement / a95756db3c6` | Kubernetes API/생성 확장 지점 참고. 실행 중 Mold 버전과 일치 여부는 미검증 |
| Cockpit 참고 | `codex/europa-standalone-monitoring-20261002-132818 / a324d60` | 이전 용량 보고서의 패키징·CCVM/스토리지 근거. 이번 수정 없음 |

로컬 루트는 `/Users/hongwookryu/repository/GitHub/stardom3645/`다. 이하 코드 경로는 이 루트의 해당 저장소를 기준으로 한다.

Wall `package.json`의 현재 checkout 및 요청 ref 모두 **11.4.0-pre**다. 실행 Grafana 바이너리의 commit/version을 이번에 새로 검증하지 않았다. 소스 버전과 실행 환경을 동일하다고 단정하지 않는다. 기존 Wall 통합 코드의 commit 존재나 로컬 미커밋 변경을 “운영 반영 완료”로 해석하지 않는다.

### 02.2 기존 보고서에서 가져온 사실

- [수집 가능성](WALL_KUBERNETES_SCRAPE_FEASIBILITY.md): Mold/Netdive 경로, 기존 13 Job·50 Target, API 6443 접근, Node 10250 timeout, Proxy 권한 위험.
- [메트릭 상세](WALL_KUBERNETES_METRICS_CAPABILITY.md): v1.34.12 / 3 Node / kubelet 9경로 9,764 samples. Control Plane 출발지 관리자 Proxy GET 성공. KSM·node-exporter 미설치, 일부 PVC·Control Plane 미검증.
- [용량 평가](WALL_KUBERNETES_CAPACITY_ASSESSMENT.md): TSDB는 CCVM 로컬 XFS이며 Mold NFS 제공 영역과 공간 공유. WAL checkpoint/truncation 반복 실패로 운영 확대 BLOCKED.

이들은 **이전 단계 실측**이다. 이번에는 재측정하지 않았으며 과거 장애의 현재 복구 여부를 새로 확정하지 않았다. 9,764는 순간 sample 합계이며 장기 series 수나 모든 cluster의 수집량을 보장하지 않는다.

### 02.3 Netdive의 실제 재사용 지점

| 소스·위치 | 확인한 구현 | 설계에 주는 의미 |
|---|---|---|
| `skydive/api/server/mold_kubernetes_api.go:891–998` | listKubernetesClusters, listall=true, configdata 조회, signed Mold GET, timeout 10s | API 서명·파싱·timeout 패턴 재사용 가능 |
| 같은 파일 `:36–60,1001–1041` | ID/name/state/API/version/control/worker 수, account/domain/project 표시 정보 | inventory DTO의 시작점. 권한 계약용 owner UUID 등 보강 필요 |
| 같은 파일 `:223–263` | 목록 GET 중 stale selection 저장·kubeconfig 제거·probe stop 가능 | **현재 HTTP GET을 Manager discovery나 HTTP SD로 직접 사용하지 않음** |
| 같은 파일 `:270–368,1167–1221,1254–1346` | 선택 cluster별 kubeconfig, 첫 cluster active config, selected-cluster.json. directory 0700/file 0600/임시 파일 rename | 안전한 파일 처리 패턴 참고. 설치/수집 credential 저장소로 공유하지 않음 |
| 같은 파일 `:1364 이후` | clusters GET, select/disable/test POST, summary/detail GET | 토폴로지 수집 API. Monitoring 활성화 의미와 다름 |
| `mold_kubernetes_detail_api.go:59–145` | client-go client, TTL 10분 cache, QPS20/Burst40, bounded detail와 watch timeout 분리 | client 생성/오류 분류 패턴 재사용. Manager가 전체 detail informer를 복제할 필요 없음 |
| `common/mold.go:29–89` | MoldCredentialsStore interface, DB credential provider | provider 경계 재사용 가능. 프로세스 내부 interface가 외부 broker API인 것은 아님 |
| `netdive/database/mold_credentials.go` | AES-GCM 암호화 SQLite singleton, 별도 management key 유래 AES key | 암호화·테스트 패턴 참고. Manager에 Mold management key·Netdive DB 읽기 권한을 그대로 주지 않음 |
| `api/server/netdive_auth.go:22–48` | Analyzer 인증 backend/RBAC 래퍼, noauth 배포 지원 | 설치 권한을 이 경계에 무조건 확장하지 않음 |
| `topology/probes/k8s/identity.go:9–38` | Mold Cluster ID + 원본 UID의 v2 scope, legacy snapshot 명시적 재수집 | 복합 식별 계약 재사용. 요청 ref netdive-main에는 이 파일이 없어 통합 기준 확인 필요 |
| `skydive/go.mod:838–857` | 선언된 client-go v11은 replace로 **v0.21.0**에 고정 | v1.34 설치 제어 client로 그대로 확대하기 전 호환성 검증 필요 |

Netdive의 `listMoldKubernetesClusters()`도 lifecycle 이벤트를 관측한다. 재사용할 것은 **요청/응답을 처리하는 순수 adapter**이며 selection/probe/event 부수효과를 함께 이식하는 함수 전체가 아니다. 현재 목록 함수는 pagination·Mold HTTP200 error envelope의 완전성 판정을 명시적으로 처리하지 않아, 자동 삭제 근거로 사용하기에 보강이 필요하다.

### 02.4 Wall 배포와 UI의 실제 확장 지점

| 소스 | 확인한 동작 | 적용 원칙 |
|---|---|---|
| `ablestack-monitor/python/config_wall.py:238–347` | 알려진 Job의 static targets 수정 후 전체 YAML 재작성. 알 수 없는 Job은 루프에서 일괄 삭제하지 않음 | 별도 관리 fragment를 보존하도록 향후 계약·테스트 추가 |
| 같은 파일 `:365–404` | Grafana SQLite datasource URL 직접 UPDATE, cron 처리 | cluster 활성화 시 사용하지 않음. datasource 관리는 향후 지원 API/provisioning 이용 |
| 같은 파일 `:502–521,611–663` | Grafana DB 템플릿으로 초기화, HCI TSDB 경로 삭제, 일부 경로 서비스 재시작 | **운영 등록 API에서 호출 금지** |
| 같은 파일 `:665–695` | remote exporter 관리, Loki/Promtail, Prometheus restart, Netdive update | 작은 Target 등록에도 광범위한 부작용. 설치/등록 경로와 분리 |
| `python/config_netdive.py:62–118` | Analyzer enable/restart, host Agent SSH restart | cluster 발견/Monitoring 설치 도구가 아님 |
| `prometheus/prometheus.yml` | static Job 중심 템플릿, 기존 process label 정규화 | 기존 사용자 Job·labels 유지 |
| `systemds/vm/prometheus.service` | data=/nfs/prometheus, 90d/60GB, admin-api, lifecycle 미설정, ExecReload 없음 | 현행 보존. HTTP lifecycle 활성화를 자동 전제로 삼지 않음 |
| `tools/make-rpms/ablestack-wall.spec` | monitor 트리 일괄 복사, mutable config 보존을 위한 명확한 noreplace 계약 없음 | Manager DB/credential/generated config를 패키지 정적 파일과 분리 |
| `ablestack-wall/pkg/api/api.go:144–146,410–414` | App page와 backend resource route, plugin access 및 enabled 확인 | 기존 Grafana App 확장 경로 활용 |
| `pkg/api/plugin_resource.go:25–47,102–120` | 인증된 사용자/org의 PluginContext로 CallResource 호출 | 브라우저가 보낸 org header를 신뢰할 필요 없음 |
| `pkg/services/pluginsintegration/plugincontext/base_plugincontext.go:42–50` | SignedInUser의 OrgID/User를 SDK context로 변환 | gateway에서 mutation 권한·org/cluster 접근 추가 검증 |
| `public/app/features/wall-modern/WallNavigation.tsx:318–319` | 중앙 설정을 사용하는 기존 Netdive 새 탭 메뉴 | 기존 메뉴 유지. 요청 diplo ref에는 modern 파일이 없으므로 release 기준 합의 필요 |

현재 monitor `wall-template`에서 확인한 JSON은 host/VM/SCVM/경보 중심이다. 검토한 경로에서는 Kubernetes dashboard bundle을 찾지 못했다. 저장소 전체·운영 Grafana의 모든 사용자 dashboard를 조사한 결과라는 의미는 아니다. 8단계 Import 대상은 미선정이다.

### 02.5 Mold 참고 소스

`ablestack-cloud/plugins/integrations/kubernetes-service/src/main/java/` 기준:

- `.../KubernetesClusterManagerImpl.java:2645–2711`: list API는 caller의 account/domain/project ACL과 pagination을 사용한다.
- `.../KubernetesClusterManagerImpl.java:2713–2755`: getKubernetesClusterConfig는 cluster의 OperateEntry 권한을 확인한다. 기본은 저장 config, refresh=true는 별도 worker를 호출한다.
- `.../GetKubernetesClusterConfigCmd.java:37–63`: responseHasSensitiveInfo=true, refresh 인자 존재.
- `.../KubernetesClusterConfigWorker.java:75`: refresh 경로는 Control Plane의 user.conf/admin.conf를 읽는다. 이번에는 호출하지 않았다.
- `ui/src/views/compute/CreateKubernetesCluster.vue:1132–1150`: 생성 API의 async job을 UI가 추적한다.

**getKubernetesClusterConfig 응답을 최소 설치 권한 또는 짧은 수명의 인증정보라고 가정하지 않는다.** 실제 subject/유효기간/권한을 설치 사전 검사에서 확인해야 한다.

## 03. 재사용 범위와 중복 방지

| 기능 | 재사용 방식 | 새로 필요한 부분 |
|---|---|---|
| Mold 통신 | 기존 서명·인코딩·DTO·오류 테스트를 작은 adapter로 정리 | pagination, HTTP200 error envelope, complete snapshot, owner UUID, site scope |
| Kubernetes client | clientcmd/rest/clientset 패턴과 오류 분류 | Manager 독립 Go module, 대상 API 버전·SSA 호환성, 제한된 watch |
| Credential 암호화 | AES-GCM·nonce·권한·원자적 저장 테스트 패턴 | cluster/purpose별 AAD, 독립 key/provider, rotation/revocation |
| Cluster 식별 | Mold UUID + 원본 Kubernetes UID | site scope와 inventory/installation generation |
| Netdive 상태/UI | topology/detail/Explorer 및 identity 계약 유지 | Manager 상태를 보여줄 필요가 생길 때 비민감 read DTO만 연동 |
| Prometheus | 기존 엔진·지원 SD·promtool·SIGHUP 기능 | 전용 config publisher, 승인된 reload helper, rollback ledger |
| Grafana | 인증/조직/App page/resource plumbing·기존 Wall 스타일 | 얇은 management App, backend 권한 gate |
| Exporter | upstream node-exporter/KSM metric 구현 | 검증된 bundle, install ledger·endpoint/health verifier |

Netdive의 기존 “수집 선택”을 Wall의 “Monitoring Enabled”로 공유하지 않는다. 한쪽 disable이 다른 쪽 informer·kubeconfig·토폴로지를 지우지 않아야 한다. Netdive JSON을 scrape 가능한 상태 시계열로 재구현하는 독자 KSM 대체 exporter도 만들지 않는다.

## 04. 권장 아키텍처와 대안 평가

| 평가 | A Netdive backend 확장 | B Wall core backend 확장 | **C CCVM 독립 Manager** |
|---|---|---|---|
| 기존 코드 재사용 | Mold/client 접근 쉬움 | Grafana 인증 가까움 | adapter·패턴 재사용, 큰 서비스 import 회피 |
| 설치 권한 분리 | Analyzer/관계 탐색 프로세스에 권한 집중 | 모니터링 사용자 경계에 cluster write가 집중 | 전용 프로세스·credential·작업별 권한 분리 |
| 유지보수/결합 | probe/selection/graph lifecycle과 결합 | Grafana fork·UI release와 결합 | 설치 lifecycle을 독립 시험·업데이트 |
| 장애 영향 | 설치 지연이 Netdive 영향을 줄 수 있음 | 장기 작업·DB가 Grafana 가용성과 결합 | Manager 장애 중 기존 scrape/Wall/Netdive 유지 가능 |
| 구현 복잡도 | 단기 적으나 장기 영향 큼 | 초기 진입 쉬우나 core 변경 확대 | 작은 서비스·gateway·저장소 계약 추가 |
| 배포 | Analyzer 변경 필요 | Grafana core release 필요 | monitor RPM + 얇은 App artifact, 별도 VM 불필요 |
| 선택 | 미선정 | 설치 로직 위치로 미선정 | **선정** |

기존 Python bootstrap에 동작을 붙이는 안은 durable queue/상태·작업 복구·권한 분리가 부족하다. CCVM에 경량 Go 서비스 하나를 두고, 필요 시 재사용 adapter만 공용화한다. Netdive 전체 `api/server` package를 Manager에 import하거나 대형 SDK 재구성을 선행하지 않는다.

```mermaid
flowchart LR
    Mold["Mold: Cluster lifecycle / ACL"] -->|"인증된 inventory / 승인된 config 조회"| Manager
    User["Wall 관리자"] --> App["Grafana Monitoring App"]
    App -->|"기존 Grafana 인증 및 Org context"| Gateway["얇은 backend resource gateway"]
    Gateway -->|"로컬 Unix socket"| Manager["CCVM Monitoring Manager"]
    Manager --> DB["전용 작업 DB / 암호화 credential refs"]
    Manager -->|"승인된 설치 API"| KAPI["Kubernetes API"]
    KAPI --> Exporters["관리 Exporter: DS / Deployment"]
    Manager --> Publisher["제한된 Prometheus config publisher"]
    Publisher -->|"관리 Job / file_sd / 검증 후 reload"| Prom["기존 중앙 Prometheus"]
    Prom -->|"검증된 직접 TLS scrape"| Exporters
    Prom -->|"검증된 TLS 및 nodes/metrics"| Kubelet["기존 kubelet / cAdvisor"]
    Prom --> Wall["Wall 기존 datasource / 이후 Dashboard"]
    Mold --> Netdive["Netdive: 기존 객체·관계 탐색"]
```

선정한 데이터 경로의 현재 적용 상태는 **BLOCKED**다. 위 화살표는 설계 흐름이며 설치·네트워크·인증이 이미 구성됐다는 의미가 아니다.

## 05. 구성요소별 역할과 영속 데이터 모델

### 05.1 Manager 내부 모듈 — 신규 제안

| 모듈 | 책임 |
|---|---|
| MoldInventoryAdapter | page/ACL scope를 보존한 목록·상세, complete snapshot, config 조회 adapter |
| ClusterRegistry | site/cluster 식별, lifecycle, 마지막 정상 inventory, 접근 정책 |
| CredentialProvider | 별도 Mold/bootstrap/installer/issuer/scrape/Exporter TLS 자격 관리 |
| PreflightChecker | identity, API/Node/Exporter 경로, TLS, 권한·호환성·이미지·용량 gate |
| BundleCatalog | manifest/image digest·K8s/metrics schema 호환성·offline artifact |
| OperationController | DB queue, desired generation, lease·동시성·재시도·복구 |
| AddonReconciler | SSA, readiness, 기존 리소스 충돌, upgrade/보상 처리 |
| TargetCompiler / Publisher | allowlist 기반 Job/Target 생성·검증·원자 반영·rollback |
| HealthEvaluator | Exporter 상태 + expected Target + 실제 scrape/신선도 판정 |
| Audit | 요청자·scope·plan digest·객체 UID·단계 결과. Secret/원문 오류 제외 |

별도 DB는 **CCVM 로컬 POSIX 파일시스템의 SQLite**를 초기안으로 한다. 약 8개 cluster의 작업 상태에 외부 queue/DB를 추가하지 않는다. `/var/lib/ablestack-monitoring/manager.db`는 **제안 경로**다. Grafana DB/Netdive DB/Prometheus TSDB와 공유하지 않는다. HA 이동 시 디스크·key·작업 상태의 함께 복구 가능성은 6단계 시험 조건이다.

### 05.2 최소 테이블 계약

| 테이블 | 주요 필드·제약 |
|---|---|
| sites | site_id(PK), endpoint_ref, mold_credential_ref, sync_state, last_success_at, complete_snapshot_id |
| clusters | PK(site_id, mold_cluster_id), name/version/API endpoint/owner IDs, Mold state, desired/observed node count, last_seen, missing_since, inventory_generation |
| monitoring_specs | cluster FK, enabled, profile, bundle_revision, route_profile_ref, desired_generation, resource_version, requested_by, uninstall_policy |
| monitoring_status | phase, observed_generation, conditions[], expected/healthy Target 수, last_sync, last_error_code, stale/expiry |
| operations / operation_steps | op_id, cluster/generation/kind, request hash, actor/org, lease_owner/epoch/expiry, attempt, next_retry, 단계별 결과 |
| managed_resources | cluster, installation_id, bundle digest, GVK/namespace/name/**UID**, owned field digest, previous version, external/managed 모드 |
| credential_refs | cluster/purpose, encrypted payload ref/key_id/expiry/version, revoked_at. UI/일반 API에는 payload 없음 |
| config_revisions / audit_events | generated digest, baseline digest, pending/applied/rollback, timestamps; append-only 감사 metadata |

`monitoring_specs`의 desired state와 observed status를 분리한다. 같은 이름의 재요청이나 service restart가 “처음 설치”로 해석되지 않게 한다. credentials는 일반 operation/result JSON에 넣지 않는다.

### 05.3 비동기 실행·멱등성 — 초기 정책 제안

- API는 desired spec 변경과 operation enqueue를 **한 DB transaction**으로 저장하고 202를 반환한다.
- cluster당 활성 write operation **1개**, 전역 동시 install **1개로 시작**, 격리 시험 후 상한 2개를 검토한다. inventory/health 조회는 별도 작은 pool로 제한한다.
- unique(active cluster) + desired_generation + field manager + managed UID로 중복 적용을 막는다.
- Idempotency-Key는 actor/org/cluster/action/request body hash와 묶는다. 같은 키·같은 body는 같은 op, 다른 body는 409다.
- worker lease 초기 60s/heartbeat 15s, 단계 완료 전 journal 기록, 만료 작업은 실제 객체·config revision을 조회한 뒤 재개한다. 실패한 write를 무조건 처음부터 반복하지 않는다.
- 429/일시 timeout/5xx는 jitter를 포함한 5→15→45→120→300s, 최대 5회 예산. HTTP 결과 유실 후에는 UID/desired digest를 확인한다.
- 401/403, CA/SAN 오류, identity/owner 충돌, 이미지 미준비, SSA field conflict는 자동 재시도하지 않는다. 원인 해결 후 명시적 retry가 필요하다.
- disable/삭제가 새 generation을 만들면 예전 worker는 각 write·Target publish 직전 generation/lease를 확인하고 중단한다.
- 영구 장애 시 기존 정상 Target과 last-good config는 유지한다. Manager 장애로 기존 Prometheus process를 재시작하지 않는다.
- CCVM HA에서는 하나의 active Manager만 reconcile한다. fencing 확인 없이 DB를 여러 host에 NFS 공유해 active-active로 실행하지 않는다.

## 06. Kubernetes 클러스터 발견과 생명주기

### 06.1 발견의 원천

**Mold API를 직접 사용하는 read-only inventory adapter**를 기본으로 한다. Netdive의 signed API 구현과 DTO/test를 재사용하므로 같은 프로토콜을 새로 고안하지 않는다. Netdive probe 선택이나 가용성에 Manager 목록이 종속되지 않는다.

처음에는 승인된 site별 Mold service credential을 Manager의 전용 CredentialProvider에 등록한다. 기존 Netdive credential 파일·DB를 복사하거나 browser에 반환하지 않는다. 향후 공통 broker가 도입되더라도 권한·응답 계약을 별도 정의해야 하며 현재 존재한다고 가정하지 않는다.

초기 sync 정책 제안: **60초 ±10초 jitter**, 제한된 pagination(예: 200/page), count/중복/상한/HTTP200 error envelope 확인. 모든 page가 성공하고 scope가 동일한 경우에만 complete snapshot으로 commit한다. 비정상 count나 중간 실패는 last-good inventory를 보존한다.

새 cluster는 관리 scope에 포함된 Wall 목록에 **DISCOVERED / enabled=false**로 나타난다. 기본 발견에는 kubeconfig 조회·설치·Prometheus 변경이 필요 없다. version/API/desired node count는 Mold 값, 실제 Node 수·kubelet TLS는 명시적 연결 검사 이후 observed 값으로 따로 표시한다.

### 06.2 식별과 권한

정식 key는 **(site_id, Mold Cluster UUID)**다. Kubernetes 객체 key는 기존 v2 계약에 맞춰 **(site_id, Mold Cluster UUID, 원본 UID)**다. `kube-system` UID·이름·IP·CA fingerprint는 단독 cluster key로 쓰지 않는다.

Mold account/domain/project의 **안정적인 ID**를 Wall org/관리 정책에 매핑해야 한다. 현재 Netdive DTO의 표시 이름만으로 org를 자동 매칭하지 않는다. 매핑 미확정은 `ORG_SCOPE_UNMAPPED`로 관리 작업을 차단한다. Mold가 허용한 listall 결과가 모든 Wall 사용자에게 공개될 수 있다는 뜻도 아니다.

1차 중앙 관리자 환경은 서버에서 명시적으로 승인한 **org→site/cluster UUID allowlist**로 시작할 수 있다. Mold 응답에 필요한 owner ID가 없으면 승인된 추가 조회/API 계약을 먼저 정하고, 이름을 대신 쓰지 않는다. 여러 org가 같은 cluster를 관리하려면 설치 소유 tenant와 read-only 공유 범위를 구분하며 하나의 cluster에 별도 설치를 중복 생성하지 않는다.

### 06.3 수집 실패와 실제 삭제 구분

| 상황 | 정책 |
|---|---|
| 일시 Mold/인증/페이지 실패 | inventory stale 표시, 기존 spec/credential/Target 자동 삭제 금지 |
| 목록에서 한 번 누락 | missing_since 기록. 삭제로 확정하지 않음 |
| 같은 credential/scope의 complete snapshot 3회 연속 누락 + 최소 10분 | 개별 ID 조회와 권한 범위 확인. 그래도 삭제 확정 근거 부족하면 관리 검토로 남김 |
| Mold가 명시적으로 삭제 확정 | tombstone, desired generation 증가, Target 철회·credential 폐기 작업. Kubernetes 제거 요청은 자동 발행하지 않음 |
| Stopped | enabled 의도 유지, collection paused condition. 기존 상태 오류 spam을 억제. pause 정책에 따라 Target만 제외하며 리소스 삭제 안 함 |
| Starting/Stopping/Scaling | pending condition, 관측 주기 제한, readiness 후 재검사 |
| API 접근 불가 | BLOCKED 또는 기존 HEALTHY의 DEGRADED. cluster 존재를 삭제하지 않음 |
| 같은 이름·새 UUID 재생성 | 새 cluster로 DISCOVERED. 이전 spec/credential 자동 승계 금지 |
| 같은 UUID에서 endpoint/CA/원본 lineage 급변 | REVALIDATION_REQUIRED. 인증서 정상 회전과 재생성 여부 확인 후 승인된 교체 |
| clone된 UID/설치 marker | Mold UUID로 metric/객체 scope 분리. 관리 installation 소유권·endpoint가 모순되면 설치 중단 |

권한 축소 때문에 사라진 객체와 실제 삭제를 구분하기 어려우면 **orphan review**로 보존한다. 명시적 disable은 discovery 실패 여부와 무관하게 로컬 Target 제거를 진행할 수 있다.

## 07. Monitoring Add-on 설치 관리

### 07.1 설치 방식 비교와 선택

| 방식 | 장점 | 제약·위험 | 결정 |
|---|---|---|---|
| A API client 직접 apply | 설치 단계·UID·권한·timeout·복구를 세밀하게 제어 | 임의 동적 manifest 생성은 version/rollback 계약이 약해질 수 있음 | 실행 엔진으로 채택 |
| B Helm SDK/CLI | chart release/history 및 upstream 옵션 재사용 | hooks/자동 RBAC/복잡한 values, release Secret·추가 의존성/운영 계약. CLI shell 조합은 피해야 함 | 1차 미채택 |
| C 사전 관리 manifest | offline·검토·digest·변경 범위가 명확 | bundle release와 업그레이드 검증을 제품이 책임짐 | **artifact 형식으로 채택** |

**C의 검토·고정 bundle을 A의 API client로 SSA 적용한다.** [SSA는 field ownership과 conflict를 제공](https://raw.githubusercontent.com/kubernetes/website/release-1.34/content/en/docs/reference/using-api/server-side-apply.md)하지만 다중 객체 transaction이나 자동 rollback을 제공하지 않는다. Manager가 작업 ledger와 보상 동작을 책임진다. fieldManager는 고정된 제품 이름을 사용하고 **force conflict takeover를 기본 금지**한다.

Helm은 향후 release 체계가 실제로 필요할 때 재평가한다. 기존 Helm 배포를 발견했다고 Manager가 그 release에 `upgrade`를 실행하거나 소유권을 뺏지 않는다. [Helm release storage 등 공식 구조](https://helm.sh/docs/topics/advanced/)도 배포 버전별 검토가 필요하다.

### 07.2 기본 설치 구성과 소유권

| 구성 | 제안 | 기본 범위 |
|---|---|---|
| 전용 namespace | 예: `ablestack-monitoring` | 미구현 이름. 기존 namespace면 소유권 확인 후 충돌 처리 |
| node-exporter | apps/v1 DaemonSet + Service(필요 시) + TLS Secret/설정 | Node별 OS proc/sys/rootfs readonly. API token 자동 mount 불필요 |
| KSM | apps/v1 Deployment 1 replica + ClusterIP Service + 전용 SA/제한된 Role/ClusterRole·Binding + TLS | 선택 collector만 활성화. replica 증가로 같은 상태 지표를 중복 수집하지 않음 |
| kubelet/cAdvisor | 기존 endpoint 이용 | 신규 cAdvisor/Prometheus Operator/ServiceMonitor CRD 설치 안 함 |
| metrics-server | Mold 별도 Add-on inventory/상태만 참고 | Manager bundle에서 설치/upgrade/delete하지 않음 |
| NetworkPolicy | 보호 정책이 지원·승인된 profile에서만 포함 | CNI 지원과 실제 CCVM ingress 경로 검증 필요 |

node-exporter의 host namespace/mount는 강한 host 접근이다. privileged=false·readOnlyRootFilesystem·capability drop을 우선하되, 필요한 hostNetwork/hostPID/rootfs 접근과 Pod Security Admission 예외는 **실제 manifest·collector에 맞춰 검증**한다. 기존 namespace의 PSA 전체를 자동 완화하지 않는다. default chart의 permission 변경 init container도 그대로 가져오지 않는다. [node-exporter 컨테이너 요구](https://raw.githubusercontent.com/prometheus/node_exporter/v1.10.2/README.md)

Control Plane taint·selector·architecture를 확인해 수집 대상 Node 집합을 정의한다. 무조건 모든 taint를 tolerate하지 않는다. 해당 집합의 각 새 Node에 DS가 배치되는지, registry 접근과 host port 충돌이 없는지 확인한다.

소유권 기록은 `managed-by`, site/cluster/installation ID, bundle digest와 **실제 리소스 UID**를 함께 사용한다. 라벨은 식별 보조이고 보안 경계 자체는 아니다. cluster-scoped RBAC를 namespaced ownerReference의 GC만으로 제거하려 하지 않는다.

### 07.3 이미 설치된 Exporter

1. 이름/label/image/Service/Pod/권한/metric schema·실제 보호된 endpoint를 조사한다.
2. 사용자/Helm/타 제품 소유면 **EXTERNAL**로 표시한다. 호환성이 입증되면 “기존 사용” 모드로 endpoint만 등록할 수 있다.
3. 동일 기능/host port 충돌을 발견하면 새 배포를 만들지 않고 `EXISTING_ADDON_CONFLICT`로 중단한다. 이름을 바꿔 중복 설치하지 않는다.
4. 모호한 설치는 자동 인수하지 않는다. 별도의 명시적 adoption plan과 확인이 있어야 managed 전환이 가능하다. 1차 자동 adoption은 제외한다.
5. disable/uninstall 시 EXTERNAL 리소스는 삭제·upgrade하지 않는다.

### 07.4 Bundle·업그레이드·폐쇄망 계약

BundleCatalog는 다음을 버전으로 묶는다.

`bundle_id/revision/digest, 지원 K8s minor, API GVK, node-exporter/KSM version 및 image digest, CPU architecture, manifest digest, 허용 collector/label, metric_schema_version, route/TLS 요구, upgrade_from, rollback_to, 보안 검토 결과`.

기능 조사용으로 node-exporter **v1.10.2**의 `--web.config.file`, KSM **v2.18.0**의 TLS/collector 설정과 client-go **v0.34.3**를 확인했다. **최신성·CVE·운영 인증을 완료한 배포 버전 선택이 아니다.** v2.17.0의 client-go는 v0.33.4여서 같은 버전으로 취급하지 않는다. [KSM v2.18 의존성](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/v2.18.0/go.mod), [설정 옵션](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/v2.18.0/docs/developer/cli-arguments.md)

Manager는 Netdive의 v0.21 replace를 전파받지 않는 독립 module에서 **대상 minor에 맞춘 client-go patch를 고정**하고 선택 GVK/SSA/TokenRequest/EndpointSlice에 대한 실제 호환성 시험을 수행한다. 기존 Analyzer의 전면 dependency upgrade는 이번/6단계 필수 조건으로 묶지 않는다. [client-go 호환성 계약](https://raw.githubusercontent.com/kubernetes/client-go/v0.34.0/README.md)

폐쇄망은 사설 Registry를 기본 공급 방식으로 설계한다. digest·서명/해시·SBOM·보안 스캔, pull secret ref, Node→Registry CA/DNS/인증, 새 Node에서도 pull 가능함을 사전 검사한다. preloaded image는 모든 Node·신규 Node 공급 경로가 검증된 별도 profile만 허용한다. 런타임에 인터넷 latest manifest/chart/image를 내려받지 않는다.

Upgrade는 diff/권한 변화/대상 UID·이미지·metric schema를 검토하고 node-exporter maxUnavailable=1 등 제한된 rollout을 시험한다. immutable selector/roleRef 변경은 명시적 replacement plan으로 처리한다. 마지막 정상 manifest spec/digest를 보존하며 rollback은 **Manager 소유 field만** 대상으로 한다.

## 08. 인증·RBAC·감사 설계

### 08.1 인증 경계

| 인증정보 | 보관/사용 주체 | 사용 목적 |
|---|---|---|
| Wall 로그인 | Grafana 세션 | 사용자/org 식별. K8s token으로 변환해 browser에 주지 않음 |
| Mold inventory credential | Manager provider | 승인된 계정 범위의 cluster 발견 |
| bootstrap/설치 credential | Manager, 작업 중 메모리 중심 | 최초 승인된 namespace/RBAC/Exporter 구성. 실제 권한 검사 필요 |
| 유지보수 installer/issuer credential | Manager encrypted store | 설치 리소스 reconcile, 지정 reader의 제한된 TokenRequest 발급 |
| scrape reader token | Prometheus 전용 파일, Manager 회전 | 필요한 kubelet metrics/SD GET만 |
| Exporter TLS credential | cluster별 Secret 및 중앙 전용 client 파일 | Exporter server 신뢰·mTLS. kubelet/API CA와 목적 분리 |

관리자 kubeconfig는 **Prometheus 상시 scrape용으로 저장하지 않는다**. Netdive의 기존 kubeconfig 파일을 공유 mount하거나 설치를 위해 권한 확대하지 않는다. 기존 client 설정에 들어 있는 자격이 administrator인지 reader인지 먼저 검사한다.

초기 credential setup은 플랫폼 운영자가 승인된 CCVM 로컬 관리 채널에서 Manager 전용 provider/key와 Mold service credential을 등록하는 절차로 분리한다. 비밀을 URL·일반 CLI 인자·환경 덤프·로그에 넣지 않으며 browser의 일반 inventory/spec API로 전달하지 않는다. provider의 초기 등록/회전·복원 방식은 6단계 보안 시험에서 확정한다. 이번에는 실제 key·credential을 열거나 등록하지 않았다.

최초 구현의 bootstrap provider는 승인된 cluster에 대해 Mold `getKubernetesClusterConfig`를 작업 시점에 호출하는 adapter를 사용할 수 있다. 반환 값이 필요한 권한을 갖는지는 별도 확인하고, 관리자급 원문은 job DB/로그/Prometheus에 남기지 않는다. refresh=true는 명시적 갱신 작업에서만 허용한다. 무인 주기 작업에 administrator config를 영구 저장하는 방향은 채택하지 않는다.

외부 kubeconfig의 exec/auth-provider 실행, 임의 파일 경로, 임의 proxy URL, redirect로 credential 전달을 허용하지 않는다. 승인된 API endpoint·CA와 지원하는 인라인 인증 방식만 정규화한다. 고권한 kubeconfig 취득이 불가능하면 조건을 보고하고 설치를 BLOCKED 처리한다.

### 08.2 최소 권한의 분해

| 주체 | 필요한 권한 초안 | 기본 제외 |
|---|---|---|
| Manager inventory | Mold list/detail scope | 클러스터 create/delete 권한 |
| 최초 bootstrap | 전용 namespace/RBAC·SA/Exporter 구성에 필요한 승인된 권한 | cluster-admin 영구 보유 |
| Manager installer | 전용 namespace의 DS/Deployment/Service/ConfigMap/자기 Secret·SA get/create/update/patch 및 승인된 제거; 상태 Pod read | 앱 workload 수정, exec/attach, 다른 namespace Secret |
| Manager inventory/target watcher | nodes get/list/watch, 관리 namespace의 Pod/Service/EndpointSlice read | 전체 cluster의 무차별 watch·Secret 조회 |
| KSM SA | enabled collector 대상 list/watch, 필요한 경우에만 get | Secret·ConfigMap 데이터 collector, 광범위 RBAC/CSR/TokenReview 권한을 기본 복사하지 않음 |
| Prometheus reader | 직접 kubelet **get nodes/metrics**. native SD 사용 시 nodes get/list/watch 등 별도 | nodes/proxy, pod exec/log, Secret, 설치 권한 |
| 별도 token issuer | 지정 reader SA의 TokenRequest에 필요한 제한 권한 | reader 자신에게 token 발급/갱신 권한 부여 |
| node-exporter | host readonly 경로 | K8s API 권한·token 자동 mount |

API server 자체 `/metrics`를 수집할 때는 nonResourceURLs의 get을 별도 profile로 다룬다. 직접 kubelet `/metrics/*`의 nodes/metrics와 API server `/api/v1/nodes/.../proxy/*`의 nodes/proxy를 섞지 않는다. [v1.34 kubelet 권한 매핑](https://raw.githubusercontent.com/kubernetes/website/release-1.34/content/en/docs/reference/access-authn-authz/kubelet-authn-authz.md)

**RBAC 주의:** Roles를 생성/변경/Binding할 때 기존 보유 권한 또는 bind/escalate 관련 제약이 적용된다. RBAC의 일반 create 권한을 resourceNames나 라벨만으로 특정 객체 생성에 한정할 수 있다고 주장하지 않는다. cluster-scoped bootstrap은 별도 승인하고, 필요하면 사전 정의된 Role과 제한된 installer/admission 정책을 검증한다. [v1.34 RBAC 계약](https://raw.githubusercontent.com/kubernetes/website/release-1.34/content/en/docs/reference/access-authn-authz/rbac.md)

KSM upstream 표준 Role에는 secrets 등 넓은 대상과 TokenReview/SAR가 포함된다. 이번 native mTLS·선택 collector profile에 맞춰 필요한 목록을 줄여야 한다. 공식 example을 그대로 최소 권한이라고 배포하지 않는다. [KSM 표준 Role](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/v2.18.0/examples/standard/cluster-role.yaml)

### 08.3 저장·회전·폐기

- Manager DB credential payload는 AEAD(AES-GCM 등)와 key_id로 암호화한다. AAD에 **site/cluster/purpose/version**을 묶는다. key는 별도 보관하고 파일 권한을 제한한다. Netdive의 Mold management key를 재사용하려고 새 프로세스에 DB 관리자 권한을 주지 않는다.
- Prometheus는 암호화 payload를 직접 읽지 못하므로 **reader token/client key만** 제한된 런타임 파일로 materialize한다. directory 0700 또는 전용 group 정책, file 0600/최소 group-read, 원자 교체를 사용하고 expiry를 감시한다.
- TokenRequest의 실제 expiration/audience를 검증한다. **외부 CCVM의 파일은 kubelet projected token처럼 자동 갱신되지 않는다.** Manager가 expiry 이전 갱신·원자적 반영·새 인증 GET을 확인한다. reader에게 자기 token 재발급 권한을 주지 않는다. [ServiceAccount token 수명](https://raw.githubusercontent.com/kubernetes/website/release-1.34/content/en/docs/tasks/configure-pod-container/configure-service-account.md)
- issuer credential 자체의 갱신/만료·Mold bootstrap 재취득 경로도 시험한다. 재시작 후 필요한 권한이 사라졌으면 ERROR/BLOCKED로 표시하며 admin 상시 수집으로 후퇴하지 않는다.
- 갱신은 새 credential 준비→검증→적용→Target 성공 확인→이전 자격 만료/폐기 순서다. 회수할 수 있는 bearer SA/Binding과 달리 X509 client cert는 일반적인 즉시 revoke가 어려우므로 짧은 수명·cluster별 신뢰 범위와 issuer 정책을 사용한다.
- disable은 등록 제거를 먼저 확인하고 로컬 상시 수집 자격을 비활성화한다. uninstall/cluster 삭제는 해당 manager-owned SA/Binding 및 보관 정책에 맞춘 credential 폐기를 별도 기록한다.
- audit에는 요청자, org/site/cluster, operation/generation, plan digest, 변경 GVK/UID, 결과·시각만 저장한다. kubeconfig/Secret/token/key·서명 query·원본 HTTP 오류 body를 남기지 않는다. DB/key 백업과 복원은 분리된 접근 정책으로 검증한다.

## 09. 네트워크·TLS와 수집 경로

### 09.1 세 경로의 비교

| 항목 | **A 직접 TLS pull** | B API Proxy | C 내부 경량 collector → 중앙 전송 |
|---|---|---|---|
| CCVM 경로 | API SD + Node kubelet + Exporter의 routable endpoint | CCVM→API 공개 주소, API→kubelet/대상 서비스 | collector→kubelet/Exporter, cluster→중앙 receiver |
| TLS | API·kubelet·Exporter 각각 CA/SAN/만료 검증 | CCVM→API와 API→kubelet 두 구간 검증 필요 | 내부 scrape와 중앙 전송 양쪽 신뢰 |
| 권한 | reader nodes/metrics 등 범위 분리 | nodes/proxy의 넓은 API 권한 위험, service proxy도 별도 평가 | 내부 reader/전송 자격 분리. label 위조·queue·재전송 검증 |
| 방화벽/접근 | 승인된 중앙 출발지/경로 필요 | API 공개 경로만으로 기술 접근 범위 확대 | ingress 감소 가능, 중앙 receiver와 egress 필요 |
| 설치/운영 | Exporter 중심, 경로가 확보되면 단순 | API 부하·권한 경계·종단 인증서 문제 | 추가 collector, disk buffer/회전·remote_write 보안 운영 |
| 다중 cluster | Job/CA/token/Target 분리 | cluster별 API와 자격 분리 | 중앙에서 인증된 cluster label 강제·중복 제어 |
| 판단 | **기본 profile. 현재 미충족** | 기본/자동 fallback 미선정 | 직접 경로 승인 불가 시 별도 ADR·시험 후보 |

현재 중앙 receiver 기능은 검증하지 않았다. C는 클러스터별 Prometheus Server를 설치하는 안은 아니지만 “Exporter만 설치”하는 기본 구성보다 운영 요소가 늘어난다. remote-write receiver 설정·인증·buffer·중복·중앙 장애 시 backpressure를 해결하지 않은 채 사용할 수 있다고 보고하지 않는다.

API Proxy의 관리자 GET 성공만으로 안전한 최소 권한 scrape를 입증할 수 없다. nodes/proxy를 메트릭만 읽는 권한으로 일반화하지 않는다.

### 09.2 직접 pull의 최소 연결 계약

| 출발지→대상 | 목적 | 현재 / 향후 조건 |
|---|---|---|
| Manager/Prometheus→등록 API `:6443` | inventory/설치 또는 제한 SD | 이전 TCP/올바른 CA 성공, 실제 작업/reader 인증은 별도 |
| Prometheus→Node kubelet `:10250` | kubelet/cAdvisor/resource | 이전 3대 timeout. 안전한 경로·serving TLS·Webhook authn/authz 해결 필요 |
| Prometheus→node-exporter endpoint | OS metrics | 미설치·미검증. port/hostNetwork 충돌·route·CA/SAN/mTLS 확인 |
| Prometheus→KSM Service/Pod/승인된 endpoint | 객체 상태 metrics | ClusterIP가 외부에서 routable하다고 가정하지 않음 |
| Node→사설 Registry | 이미지 pull | DNS/route/CA/인증·architecture 검증 필요 |
| KSM→Kubernetes API | 선택 객체 list/watch | in-cluster SA·CA, collector별 권한 확인 |
| kubelet→API | TokenReview/SAR | 현재 설정 확인·제한 reader의 실제 승인/거부 시험 필요 |

Exporter의 upstream 기본 포트는 설계 참고값일 뿐 현재 제품 새 포트 정책이 아니다. 자동 NodePort/port-forward/전역 bind·방화벽 변경은 기본 동작에 넣지 않는다. 실제 endpoint는 승인된 route profile로 확정하고 노출 범위를 기록한다.

**설치 전 gate:** 기존 kubelet/API에서 검증 가능한 경로·TLS·권한은 먼저 성공해야 한다. 아직 설치되지 않은 Exporter endpoint의 접속 실패를 고장으로 분류하지 않으며, 사전에 승인된 연결/보호 설계가 있어야 설치를 시작한다. 설치 후에는 실제 exporter handshake/metric GET을 완료하기 전 REGISTERING/HEALTHY로 진행하지 않는다. 설치 없이 해결해야 하는 network/TLS 전제의 실패는 BLOCKED다.

### 09.3 정상적인 TLS 신뢰

- API kubeconfig의 server URL·CA·인증서 chain·SAN·기간을 검증한다. OS 기본 CA 실패와 올바른 Kubernetes CA 실패를 구분한다.
- kubelet serving cert는 Node의 실제 identity/address에 맞는 SAN과 신뢰 chain을 갖춰야 한다. `serverTLSBootstrap`과 CSR 승인/회전은 **Mold/클러스터 플랫폼 담당**으로 두며 Manager가 모든 CSR을 자동 승인하지 않는다. [v1.34 serving certificate 지침](https://raw.githubusercontent.com/kubernetes/website/release-1.34/content/en/docs/tasks/administer-cluster/kubeadm/kubeadm-certs.md)
- 기존 cluster의 kubelet 설정·재시작이 필요할 수 있는 조치는 별도 변경 계획이다. Exporter 설치 API가 이 조치를 몰래 수행하지 않는다.
- Exporter는 기능 확인한 native TLS 옵션(node-exporter web config, KSM tls-config)과 **cluster별 전용 mTLS 신뢰**를 우선 검증한다. API/kubelet PKI와 분리된 exporter serving CA·중앙 client 자격을 catalog에 정의한다.
- 공통 serving DNS/SNI를 쓰는 profile은 그 이름·cluster 전용 CA·허용 Target 집합을 명시하고, 이것이 Node별 암호학적 identity를 증명한다고 주장하지 않는다. Node별 SAN/cert가 필요한 운영 정책이면 공급·회전 방식을 검증한 profile을 별도로 선택한다.
- mTLS는 검증된 client certificate 정책을 요구한다. exporter-toolkit의 native TLS/인증 옵션은 버전별 검증이 필요하다. [toolkit web 설정](https://raw.githubusercontent.com/prometheus/exporter-toolkit/v0.14.1/docs/web-configuration.md)
- TLS 검증 생략, self-signed 무조건 신뢰, 임의 server_name 덮어쓰기, token/key의 URL 전달은 허용하지 않는다. 인증서/route/등록 Target의 근거를 함께 보관한다.

## 10. Prometheus Target·설정 자동 관리

### 10.1 역할을 분리한 선택

| 기능 | 처리 범위 | 이번 설계에서의 사용 |
|---|---|---|
| file_sd_configs | 주소/labels 등 Target 목록 | **채택:** Manager가 검증된 inventory로 생성, Node 변동 시 원자 교체 |
| kubernetes_sd_configs | API의 Node/Pod/EndpointSlice list/watch | 대안: cluster별 reader·SD 설정이 필요. 1차는 Manager watcher와 중복시키지 않음 |
| cluster별 Scrape Job | interval/path/TLS/auth/relabel 등 | **채택:** cluster·component·수집 경로별 고유 Job |
| scrape_config_files | 주 설정에 외부 Job fragment를 합침 | **채택:** 기존 50 Target/사용자 Job과 관리 fragment 소유 영역 분리 |
| 단일 YAML 전체 재생성 | 모든 기존/신규 설정을 한 writer가 생성 | config_wall.py와 경합·사용자 설정 유실 위험으로 1차 미채택 |

Prometheus **3.5.1에 scrape_config_files가 실제 존재**하며 포함된 Job의 중복명과 설정을 검사한다. [해당 버전 config loader](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/config/config.go)

file_sd는 TLS/인증/interval을 Target마다 지정하는 기능이 아니다. Job fragment 추가/경로·credential reference 변경은 설정 reload가 필요하다. file_sd의 Target 목록 변경은 파일 감지로 반영된다. [해당 버전 file discovery](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/discovery/file/file.go)

### 10.2 파일·소유권 계약 — 제안 경로

```text
기존 --config.file 경로 유지:
  /usr/share/ablestack/ablestack-wall/prometheus/prometheus.yml
    기존 global/rule_files/alerting/scrape_configs 유지
    향후 승인된 1회 bootstrap에서 scrape_config_files 포함 경로 추가

관리 artifact (패키지 본체와 분리):
  /var/lib/ablestack-monitoring/prometheus/
    generations/g000042/jobs/<site>_<cluster>_<component>.yml
    generations/g000042/targets/<site>_<cluster>_<component>.json
    active -> generations/g000042
    last-good revision은 DB에 기록
  /etc/ablestack-monitoring/credentials/<site>/<cluster>/<purpose>/<version>/
    필요한 CA / client cert-key / reader-token 파일
```

각 Job은 해당 generation의 **절대 Target 경로**와 versioned credential ref를 참조한다. 파일 내용에 kubeconfig 원문·관리자 인증정보를 넣지 않는다. Node 변경은 현재 적용 generation의 해당 file_sd JSON만 원자 교체한다. 새 generation 전환과 Node 갱신은 동일 publisher lock으로 직렬화한다.

주 설정에는 승인된 관리 glob만 한 번 추가한다. 이 bootstrap도 **운영 설정 변경**이므로 7단계 승인·검증 대상이다. 기존 main YAML을 관리 generator가 매 cluster마다 덮어쓰지 않는다.

**Job명과 metric label의 분리:** config job_name은 `wall-k8s/<site>/<cluster>/<component>`처럼 충돌 없는 내부 key다. metric의 `job`은 검증된 metric profile의 `kubelet/cadvisor/node-exporter/kube-state-metrics` 등으로 정규화할 수 있다. `cluster_id,site_id`를 함께 보존한다. 기존 사용자 Job은 수정하지 않는다. 전체 target label set 중복도 검사한다.

### 10.3 반영 transaction과 권한 경계

1. **계획:** cluster generation·현재 적용 config revision·기존 비관리 Job digest·Target identity snapshot을 고정한다.
2. **생성:** 제한된 profile compiler만 Job/Target을 만든다. 사용자 임의 YAML, shell, 파일 경로, remote_write/alertmanager/임의 URL/exec 설정을 받지 않는다.
3. **검증:** schema, credential 파일 권한/존재, endpoint allowlist, cluster/site labels, Job명·Target 중복, 예상 Target 수·sample budget을 검사한다.
4. **전체 검증:** 현재 main의 후보 복사본이 새 generation을 포함하도록 구성하여 **같은 버전 promtool check config**를 격리된 staging에서 실행한다. file_sd JSON의 구조·범위도 별도 검사한다. promtool 통과는 실제 TLS/권한/수집 성공을 대신하지 않는다.
5. **기존 설정 보존:** 활성 main·비관리 Job·이전 generation을 보존한다. baseline digest가 달라졌으면 재계획하고 덮어쓰지 않는다.
6. **원자 반영:** 검증된 generation을 같은 파일시스템에서 완성·sync하고, 제한된 helper가 active pointer를 원자 교체한다. 전체 publish는 1 writer다.
7. **reload:** 현 lifecycle=false·ExecReload 없음에 맞춰 승인된 helper가 **현재 prometheus.service의 검증된 MainPID에 SIGHUP**을 전달하도록 설계한다. 임의 PID/신호/서비스 제어를 허용하지 않는다. HTTP lifecycle 공개나 서비스 재시작을 요구하지 않는다. [3.5.1 reload 계약](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/management_api.md)
8. **확인:** reload 성공 시각, 적용 config/Job·Target 집합, 기존 비관리 50 Target 보존, 새 Target/metric 신선도를 확인한다. status/config의 원문은 비밀 필드를 제거한 메모리 내 비교만 한다.
9. **commit/rollback:** 확인된 revision을 applied로 기록한다. 실패/기존 기능 퇴행이면 last-good pointer로 복구 후 승인된 reload와 재검증을 수행한다. 결과 유실이면 양쪽 generation을 보존하고 조회로 적용 상태를 복구한다.
10. **정리:** 과거 config/credential artifact는 적용·rollback 유예 이후 관리 소유 영역만 정리한다. **Prometheus TSDB/WAL은 이 경로의 대상이 아니다.**

Manager는 별도 비특권 OS 계정으로 실행하는 안이다. root 권한이 필요한 reload/publish 부분은 고정 경로·profile·operation generation만 허용하는 작은 helper로 제한한다. helper는 경로 traversal·허용 범위 밖 symlink·credential 파일 참조·TOCTOU를 검증해야 한다. active pointer는 검증된 generations 내부만 가리키도록 예외를 명확히 제한한다. Grafana backend에는 helper 직접 실행 권한을 주지 않는다.

### 10.4 동적 변경·삭제·패키지 업데이트

| 상황 | 처리 |
|---|---|
| Node 증가/감소 | Manager 제한 watcher/relist → UID 기반 endpoint reconcile → file_sd 원자 교체. Job 변경 없는 경우 reload 불필요 |
| cluster 추가 | 사전 검사·설치/endpoint 검증 → 새 Job generation → 검증된 reload |
| credential 갱신 | 새 version 생성·인증 검사 → 필요 Job ref 갱신/reload → 성공 후 이전 자격 회수. 자동 hot reload를 막연히 가정하지 않음 |
| Exporter 버전 변경 | bundle/metric schema diff. scrape 변경이 있을 때만 Job revision |
| API/수집 경로 변경 | REVALIDATION_REQUIRED → 새 route/TLS 검사 → 명시적 전환 |
| Manager restart | DB applied revision/파일/실제 Prometheus 상태 비교. 동일 Job 중복 추가 금지 |
| Prometheus restart | 기존 config/active pointer/credential 권한을 보존. Manager는 기존 기동 상태를 조회해 재수렴 |
| disable/삭제 | 해당 cluster 관리 Job/Target만 철회. 기존 시계열은 자연 retention, delete-series/TSDB 조작 없음 |
| config_wall update | 향후 공통 lock·baseline 확인·관리 include 보존 테스트 필요. 기존 스크립트의 무승인 동시 실행은 지원하지 않음 |
| RPM/template 갱신 | 정적 binary/bundle와 mutable DB/key/config 분리, noreplace/보존 정책·migration/rollback 검증 필요 |

설정 파일 소유권을 나누기만 해도 main YAML include가 패키지 교체나 다른 writer로 사라질 수 있다. 따라서 **7단계 완료 조건에 기존 update/package 경로와의 동시성·보존 계약을 포함**한다. 현재 코드가 이 계약을 이미 만족한다고 보고하지 않는다.

## 11. Monitoring 상태 모델

하나의 phase만으로 모든 상황을 잃지 않도록 아래 축을 함께 저장한다.

- desired: enabled/profile/bundle/generation
- inventory: present/state/lastSuccess/stale
- installation: managed/external, per-addon readiness, applied bundle, cleanup pending
- collection: expected/observed targets, transport/auth/TLS/sample status, lastFreshAt
- conditions: type/status(True/False/Unknown)/reason/message/lastTransitionTime/**observedGeneration**

### 11.1 상태 전이와 실패 복구

| Phase | 진입/완료 조건 | 다음 상태·복구 |
|---|---|---|
| DISCOVERED | 새 cluster, 아직 관리자 의도 없음 | 명시적 보류/비활성 DISABLED, 활성화 CHECKING |
| DISABLED | desired=false, 해당 관리 Target 제외 확인 | 재활성화 CHECKING. Exporter 보존 여부는 별도 installation 축 |
| CHECKING | 승인된 spec/generation의 사전 조건 검사 중 | 성공 INSTALLING 또는 기존 설치 검증 후 INSTALLED. 미충족 BLOCKED |
| BLOCKED | network/TLS/auth/scope/버전/Prom 등록 gate 등 필수 조건 실패 | 원인 해결 후 새 check/retry. 기존 resource/Target 무조건 삭제하지 않음 |
| INSTALLING | 현재 generation의 owned resource apply/rollout 중 | readiness·endpoint 검증 성공 INSTALLED. 실패 ERROR/보상 |
| INSTALLED | required addon readiness·버전/소유권 확인 | 등록 조건 성공 REGISTERING. 수집 경로 미확보면 BLOCKED 조건 병행 |
| REGISTERING | 후보 설정 검증·publish/reload·초기 scrape 확인 중 | gate 통과 HEALTHY, 일부 실패 DEGRADED, 반영 실패 ERROR+rollback |
| HEALTHY | 현재 generation의 설치·기대 Target·실제 수집/신선도 모두 충족 | 새 spec CHECKING, 일부 이상 DEGRADED, disable REMOVING |
| DEGRADED | 운영 중 일부 target down/결측/Exporter 불일치 또는 상태 관측 불가 | bounded 재검사. 정상 복귀 HEALTHY, 관리 수정 실패 ERROR |
| ERROR | 설치/upgrade/publish/rollback 등 작업 실패 | 실패 단계·부분 설치 ledger 보존. 명시적 retry/rollback/check |
| REMOVING | disable 또는 승인된 owned resource 제거 진행 중 | Target 제거·credential/정책 완료 DISABLED. 원격 정리 미완료는 condition으로 남김 |

`INSTALLED`와 `BLOCKED`의 정보는 conditions로 함께 남길 수 있다. 예를 들어 Exporter가 설치됐지만 운영 Prometheus gate가 막혀 있으면 화면의 phase는 BLOCKED이며 installation=Ready를 별도 보여준다. **Pod Running만으로 HEALTHY가 되지 않는다.**

일반 작업의 phase는 `REMOVING → ERROR/BLOCKED → 진행 중 단계 → DEGRADED/HEALTHY → DISABLED/DISCOVERED` 순서의 현재 작업·desired/generation에 따라 결정한다. 단순 우선순위 숫자만으로 과거 error가 영구 고정되지 않도록 마지막 관측 generation을 검사한다. 관측이 만료되면 기존 HEALTHY 배지를 그대로 유지하지 않는다.

### 11.2 HEALTHY의 구체적 gate — 초기값 제안

- desired=true, observedGeneration==desiredGeneration
- required addons의 observedGeneration/available/ready 수가 기대 집합과 일치
- 기대 Node/Service/endpoint 집합이 **비어 있지 않으며**, 각 필수 Target이 등록됨
- 각 Target의 **연속 3회 scrape up**, scrape error 없음, 필수 metric family/sample 존재
- 마지막 수집 age ≤ max(3×interval, 90s) 등 profile의 신선도 기준
- cluster/site/node identity 중복·sample label 충돌 없음
- Prometheus config revision 반영과 기존 비관리 Target 보존 확인
- central storage/admission gate 통과. metrics-server/PVC/미지원 Control Plane을 required profile로 정하지 않은 경우 N/A로 표시

Node NotReady 또는 exporter 미배치를 expected 집합에서 조용히 제외해 비율을 100%로 만들지 않는다. 제외 대상은 정책과 근거가 있어야 한다. `up`만으로 sample_limit/모든 family·정확한 값·장기 WAL 건전성을 보장하지 않는다.

Stopped cluster는 desired=true를 유지하면서 phase=BLOCKED(reason=CLUSTER_STOPPED), collection=Paused로 표시한다. 서비스 장애와 관리자가 의도한 stop을 다른 이유로 구분한다. Prometheus API 자체가 불가하면 기존 enabled cluster는 DEGRADED/ObservationUnknown으로 표시한다.

## 12. 관리 API 초안

**아래 v1 API·Plugin ID는 신규 제안이며 현재 구현돼 있지 않다.** 기존 Netdive/Mold endpoint를 이 URL로 변경하지 않는다.

### 12.1 호출 경계와 인증

- Browser → 기존 Grafana resource 패턴: `/api/plugins/<제안: ablecloud-k8s-monitoring-app>/resources/v1/...`
- App backend → 로컬 Unix socket: 같은 의미의 `/v1/...` (새 TCP port 불필요)
- gateway는 Grafana가 만든 PluginContext의 user/org로 인증·역할을 검증한다. 임의 browser header/body의 org/user를 권한 근거로 사용하지 않는다.
- 초기 write는 승인된 관리자 역할 + site/cluster scope에만 허용한다. App access 자체는 설치 권한이 아니다. 익명/Viewer/Editor의 write, cross-org operation GET, 직접 socket 비허용 OS user를 거부한다.
- socket peer/파일 권한으로 gateway만 접근하고, Manager도 server-to-server context와 자기 scope policy를 재검사한다. schema에는 client가 임의 org를 지정하는 필드를 두지 않는다.
- 기존 Grafana CSRF/세션 정책을 유지하며, mutation에 CSRF/Origin 검증·rate limit·body 제한·감사 actor를 추가 검증한다.

### 12.2 Endpoint와 응답

| 메서드·경로(제안) | 의미 / 응답 |
|---|---|
| GET /v1/sites | 허용된 site 및 sync 상태 |
| GET /v1/sites/{site}/clusters | scope 필터된 inventory+cached status. 외부 설치/선택 부수효과 없음 |
| GET /v1/sites/{site}/clusters/{id} | spec/status/conditions/지원 profile, ETag |
| GET /v1/catalog | 검증 가능한 bundle·metric schema·지원 범위. credential 없음 |
| POST /v1/sites/{site}/sync | sync operation enqueue, 202. GET 목록 새로고침과 구분 |
| POST /v1/sites/{site}/clusters/{id}/checks | bounded preflight op 생성, 202. 변경 dry-run과 실제 install 구분 |
| PUT /v1/sites/{site}/clusters/{id}/monitoring | If-Match + Idempotency-Key로 desired spec 변경·작업 enqueue, 202 |
| POST /v1/sites/{site}/clusters/{id}/upgrades | 검토된 bundle revision/plan digest 승인 후 queue, 202 |
| POST /v1/operations/{op}/retry | 해결한 원인·현재 generation 확인 후 재시도. 임의 과거 install 재실행 금지 |
| GET /v1/operations/{op} | 단계·진척·sanitized 오류·retryable·결과 generation |
| POST /v1/sites/{site}/clusters/{id}/uninstall-plans | owned UID 목록·영향만 계획. 실행 안 함 |
| POST /v1/sites/{site}/clusters/{id}/uninstalls | 별도 명시적 확인된 plan digest/ETag로 owned 리소스만 제거 |
| GET /v1/sites/{site}/clusters/{id}/targets | 해당 cluster 관리 Target 상태. token/인증 URL 제외 |
| GET /v1/audit | 관리자 scope의 감사 metadata, pagination |

`checks`는 인증 GET/TLS/권한 평가 등을 한다. Kubernetes 권한 review는 POST 평가 API일 수 있지만 설치/리소스 apply와 구분하고 요청 내역을 기록한다. server-side apply dry-run도 admission 호출이 있으므로 승인된 설치 계획 단계에서만 실행한다. 이번 설계 작업에서는 어떤 POST도 호출하지 않았다.

활성화 요청 예시 — placeholder이며 실행 가능한 credential/endpoint를 포함하지 않는다.

```json
{
  "enabled": true,
  "profile": "k8s-standard-v1",
  "bundleRevision": "<catalog의 검증된 revision>",
  "routeProfileRef": "<승인된 직접 TLS route>",
  "existingAddonPolicy": "reuse-compatible-otherwise-block",
  "uninstallPolicy": "retain"
}
```

202 결과 예시:

```json
{
  "operationId": "<operation-uuid>",
  "desiredGeneration": 8,
  "phase": "CHECKING",
  "statusUrl": "<해당 resource API의 operation 경로>"
}
```

disable은 동일 PUT에서 `enabled=false`로 요청한다. **기본은 Exporter retain, Target 등록만 해제**다. 실제 리소스 삭제는 uninstall plan과 별도 권한·명시적 확인을 요구한다. 이름/라벨만으로 cluster namespace 전체를 삭제하지 않는다.

오류 계약:

| HTTP / code 예 | 의미 |
|---|---|
| 400 / INVALID_SPEC | 허용되지 않은 profile·필드·UUID |
| 401 / AUTHENTICATION_REQUIRED | 사용자 또는 gateway 인증 없음 |
| 403 / MONITORING_WRITE_DENIED | 역할·scope 부족 |
| 404 / CLUSTER_NOT_VISIBLE | 미존재 또는 타 scope 자원. cross-org 존재 노출 방지 |
| 409 / OPERATION_CONFLICT, IDENTITY_CONFLICT | 활성 작업/같은 idempotency key의 다른 요청/소유권 충돌 |
| 412 / SPEC_VERSION_CHANGED | If-Match 불일치 |
| 422 / UNSUPPORTED_PROFILE | bundle/version/route 계약 불일치 |
| 429 / OPERATION_LIMIT | 실행/요청 예산 초과 |
| 503 / MANAGER_UNAVAILABLE | 작업 저장·backend 불가. 202를 먼저 반환하지 않음 |

network/TLS 검사 실패는 주로 202로 접수한 작업이 `BLOCKED`와 code=`NODE_UNREACHABLE / TLS_SAN_MISMATCH / RBAC_DENIED` 등으로 끝난다. HTTP 접수 성공을 설치 성공으로 UI가 해석하지 않는다. credentialRef는 일반 응답에서 opaque 상태/expiry로만 제공하고 원문 조회 API는 만들지 않는다.

## 13. Wall 관리 UI 구성안

| 선택지 | 장점 | 비용/제약 | 결정 |
|---|---|---|---|
| Grafana core 내부 새 페이지 | 현재 Wall navigation과 밀접 | Grafana fork/core route·장기 유지보수 결합 | 큰 관리 로직 위치로 미선정 |
| **Grafana App Plugin** | 기존 로그인/org·App route·backend resource 재사용 | 제품용 artifact/서명·버전·enable 정책 검증 필요 | **선정** |
| 외부 관리 페이지 | 별도 배포와 기술 선택 자유 | 인증·org 전달/SSO·새 진입점/중복 UI 부담 | 1차 미선정 |

기존 소스에 App page/resource plumbing이 있으므로 backend가 Unix socket 등 비HTTP 서비스와 연동하는 얇은 gateway로 적절하다. [Grafana App backend 용도](https://grafana.com/developers/plugin-tools/how-to-guides/app-plugins/add-backend-component)

새 페이지는 기존 App route `/a/<plugin-id>/...`를 사용하고 기존 Wall 스타일·Grafana 컴포넌트로 맞춘다. Netdive용 Ant Design UI를 Wall 안에 중복 탑재하지 않는다. 제품 빌드에 plugin artifact를 포함하고, 운영 unsigned-plugin 전역 허용·임의 plugin 다운로드를 해결책으로 쓰지 않는다. 실제 서명/번들 로딩 가능성은 6단계의 작은 spike로 확인해야 한다.

UI 범위:

- “Kubernetes 모니터링” 목록: cluster name/version, Mold 상태, desired/observed Node 수, API 연결, Monitoring phase, addon ready 수, Target healthy/expected, 최근 오류·sync 시각.
- row 상세/Drawer: **연결 / 설치 / 수집** 조건, 지원/미지원·미검증 항목, operation 단계, sanitized 오류·해결 가이드.
- 액션: 사전 점검, 수동 활성화, 상태 갱신, 실패 단계 재시도, 모니터링 비활성화. destructive uninstall은 기본 액션과 구분.
- 활성화 전 설치 리소스·host 접근·이미지 공급·route·권한·수집 profile을 검토 가능하게 표시한다.
- disable 기본 retain 정책과 Target 제거/기존 데이터 자연 보관을 설명한다. 네트워크 문제 해결을 위해 방화벽 전역 변경을 제안하는 자동 버튼은 제공하지 않는다.
- 기존 Netdive 전체 진입 메뉴와 VM 연동은 유지한다. Kubernetes 관계 탐색 진입은 검증된 Cluster ID/UID 계약을 사용하는 기존 방식만 재사용한다.
- Node/Pod 수정·터미널·RBAC 편집·Mold 생성/삭제 wizard를 Wall에 복제하지 않는다.
- dashboard는 8단계 전까지 “미구성”이다. 설치/수집 상태 화면이 대시보드 제공 완료를 암시하지 않아야 한다.

현재 modern branch의 메뉴 확장 위치와 diplo 기준의 nav 구현이 다르므로, Wall 담당자와 실제 release 기준을 먼저 정한다. 기존 사용자 메뉴·dashboard JSON·datasource를 임의 교체하지 않는다.

## 14. 다중 클러스터 식별과 Label 계약

### 14.1 관리 데이터 분리

같은 이름/Node IP/원본 UID를 갖는 cluster가 있어도 **site_id + Mold Cluster ID**로 inventory/spec/operation/credential/Job/error를 분리한다. cluster 재생성은 새 UUID로 취급하고 old monitoring은 자동 승계하지 않는다. 약 8개 현재 관리 규모와 향후 16개를 동일 모델로 수용하되 실제 sample 예산은 [용량 보고서](WALL_KUBERNETES_CAPACITY_ASSESSMENT.md)의 가정·WAL gate를 유지한다.

원본 Kubernetes UID를 Netdive graph key용으로 scope하는 것과 Prometheus metric label에 UID를 전부 붙이는 것은 별개다. kubelet 본문에 없는 Pod UID를 이름/IP로 추정해 생성하지 않는다. KSM UID/owner 정보를 사용하는 join에는 cluster·namespace·pod와 시간/이름 재사용을 고려한다.

### 14.2 Metric schema v1 제안

| Label | 원천·의미 | 규칙 |
|---|---|---|
| site_id | 승인된 Mold site 식별자 | 모든 신규 관리 Target에 부여. URL에서 추정하지 않음 |
| cluster_id | Mold UUID | 정식 필터·join key. 모든 신규 metric에 신뢰된 Target label로 부여 |
| cluster_name | Mold 표시 이름 | 표시용. rename 시 시계열 churn 발생을 기록/예산화 |
| cluster | 선택 dashboard 호환 alias | 필요하면 **cluster_id와 같은 안정 값**. 이름을 ID로 대신 쓰지 않음 |
| node | Node metadata.name | Node/kubelet/node-exporter Target 및 실제 해당 KSM sample에만 사용 |
| namespace/pod/container | exporter가 제공한 실제 workload label | 임의 생성·일괄 덮어쓰기 금지 |
| job | metric source/component | cadvisor/kubelet/node-exporter/KSM 범위를 profile로 고정 |
| instance | 실제 Target 식별 | 기본 주소/endpoint 의미 보존. cluster/site와 함께 구분 |
| metrics_path | 수집 경로를 구분해야 하는 profile | 내부 __metrics_path__는 자동 저장되지 않으므로 필요할 때 명시적으로 복사 |
| exporter_namespace/exporter_pod/exporter_node | 수집기 자체 배치 정보가 필요할 때 | workload namespace/pod/node와 충돌하지 않는 별도 이름 |

**중요: KSM Pod가 배치된 Node/namespace를 모든 KSM sample의 node/namespace로 넣으면 안 된다.** KSM 본문은 각 workload의 namespace/node를 나타낸다. node-exporter에 namespace/pod/container를 억지로 붙이지도 않는다.

relabel/metric_relabel은 cluster/site 등 예약 label의 충돌을 검사하고, body의 실제 workload identity를 보존한다. wildcard labelmap과 모든 annotation/label export는 기본 금지다. `honor_labels` 선택만으로 spoofing/충돌이 해결되는 것으로 취급하지 않는다. target_label과 payload 충돌을 fixture·실제 sample로 검사한다.

`external_labels`는 외부 통신용 label이다. 이것만 넣어 로컬 TSDB의 cluster identity가 분리된다고 가정하지 않는다. [Prometheus 3.5.1 label/config 계약](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/configuration/configuration.md)

### 14.3 조직 권한은 label과 별도

Grafana org, App의 cluster scope, Mold ACL을 모두 검증해야 한다. **cluster label이나 dashboard 변수 필터는 보안 격리가 아니다.** 여러 tenant가 같은 중앙 Prometheus datasource에 임의 PromQL을 보낼 수 있으면 다른 cluster 데이터 접근을 UI만으로 막을 수 없다.

1차는 명시적으로 허용된 중앙 관리 trust domain에 한정한다. tenant별 격리가 필요하면 datasource query authorization/검증된 proxy·별도 데이터 경계를 먼저 확정하고 부정 테스트를 통과해야 한다. org 매핑이 없는 상태에서 자동 dashboard 공개·자동 설치를 활성화하지 않는다.

## 15. Grafana Dashboard 호환성 — 8단계 준비 계약

Import 대상 dashboard ID/버전은 아직 선정하지 않았다. 이번에는 다운로드·Import·rule 설치를 하지 않았다. 기존 JSON을 Import하는 방식은 가능하지만 실제 metric/label/recording rule에 대한 계약 검증이 필요하다.

참고한 Kubernetes mixin의 기본 selector는 job=`cadvisor/kubelet/kube-state-metrics/node-exporter`, 기본 clusterLabel은 `cluster`다. 이 설계의 metric schema에 맞춰 **고정 release**를 골라 selector/clusterLabel을 조정하거나 호환 alias를 사용해야 한다. master를 운영 bundle로 바로 쓰지 않는다. [mixin 설정](https://raw.githubusercontent.com/kubernetes-monitoring/kubernetes-mixin/master/config.libsonnet), [호환성 안내](https://raw.githubusercontent.com/kubernetes-monitoring/kubernetes-mixin/master/README.md)

| 대시보드 재료 | 메트릭/의존성 예 | 현재·추가 조건 |
|---|---|---|
| Node CPU/memory | node_cpu_seconds_total, node_memory_MemAvailable_bytes | K8s VM node-exporter 필요. 기존 물리 Cube 지표로 대체 금지 |
| OS disk/filesystem | node_disk_* / node_filesystem_* | mount/device·containerized hostfs 정확성, 중복 FS 필터 검증 |
| Container CPU/memory | container_cpu_usage_seconds_total, container_memory_working_set_bytes | resource/cAdvisor 중 출처 선택, 부모 cgroup 중복 제거 |
| CPU throttle | container_cpu_cfs_throttled_periods_total / periods_total | 실제 quota가 없는 대상은 N/A 가능. 미출현을 0으로 생성하지 않음 |
| Pod network | container_network_receive/transmit_bytes_total | 실제 샘플은 container="" 포함. hostNetwork 중복 및 root와 Pod 집계 구분 |
| Pod 상태/restart | kube_pod_status_phase, kube_pod_container_status_restarts_total | KSM 설치 및 선택 collector 권한 필요 |
| workload 상태/owner | kube_deployment_status_*, kube_pod_owner, kube_replicaset_owner | KSM·owner join. 실제 관계만 사용 |
| requests/limits | kube_pod_container_resource_requests/limits | unit/resource label, init/overhead/effective request 차이 확인 |
| Node condition | kube_node_status_condition | KSM, condition/status 해석 |
| PVC 사용량 | kubelet_volume_stats_* + KSM PVC/PV metadata | 실제 PVC/CSI driver 통계 필요. 기존 테스트 PVC0으로 미검증 |
| Control Plane | API histogram/etcd/scheduler/controller | 전체 기본 profile에 무조건 포함하지 않음. loopback·TLS·추가 경로/대량 series 예산 |
| 미리 집계된 시계열 | node_namespace_pod_container:container_cpu_usage_seconds_total:sum_irate 등 후보 | 선택 dashboard가 참조하는 정확한 recording rule·labels·window 필요 |

Recording rule은 Import JSON이 자동으로 만들어주지 않는다. 필요 rule과 추가 metric을 목록화하고 같은 profile/release로 테스트한다. sample rate/필터 변경 시 `$__rate_interval`, range window·histogram bucket 요구를 함께 확인한다. FS·network·requests 계산의 의미를 유지하면서 매핑한다.

8단계의 최소 산출물은 **dashboard release digest + datasource UID mapping + 변수/selector mapping + 필요한 recording rules + 지원/미검증 panel 목록 + query fixture 테스트**다. datasource UID는 실제 org의 기존 Wall datasource를 명시 매핑하고, 이름만 같다고 다른 datasource를 선택하지 않는다. 기존 사용자 dashboard UID/폴더·경보를 덮어쓰지 않는다.

## 16. 오류 복구·롤백과 8개 실행 시나리오

### 16.1 공통 복구 규칙

| 실패 지점 | 유지할 것 | 복구/보상 |
|---|---|---|
| Mold sync 중간 실패 | last-good inventory/spec/Target | snapshot commit 안 함, bounded 재시도, stale 표시 |
| API/TLS/RBAC 사전 실패 | 기존 리소스·수집 설정 | BLOCKED, code/해결 조건 표시. TLS 우회·권한 자동 확대 금지 |
| 설치 일부 성공 후 실패 | UID/적용 단계·이전 정상 manifest | 이번 작업이 만든 owned 객체만 보상 계획. 불명확하면 보존·manual action |
| upgrade 실패 | 이전 정상 revision/소유 field | 충돌 여부 확인 후 이전 spec으로 복구. 이전 동작이 정상인지 별도 확인 |
| 새 Exporter 설치 성공·등록 실패 | installation=Ready, last-good Prom 설정 | 기존 Target 유지, 새 cluster는 미수집으로 표시·register 단계만 재시도 |
| config 적용 실패 | 이전 generation·reader 자격 | active pointer/필요 file_sd 복구, reload 결과/기존 Target 재검증 |
| worker crash | operation lease/steps·현재 Kubernetes UID | lease 만료 후 read/reconcile. 이미 apply된 객체 중복 생성 금지 |
| credential 갱신 실패 | 아직 유효한 이전 credential | 만료 전에 경보, grace 내 재시도. 만료 후 DEGRADED/BLOCKED |
| disable 도중 원격 접근 불가 | 로컬 Target 제거 의도/cleanup ledger | 중앙 수집 제거를 우선 완료, 원격 리소스는 cleanup pending. 제거 성공으로 위장하지 않음 |
| Manager 자체 장애 | 기존 Prometheus config/Target·Wall/Netdive | 별도 health 경보. 서비스 동반 Restart나 empty inventory publish 금지 |

자동 rollback도 write다. **관리자가 승인한 operation plan 범위**의 보상만 수행하며, namespace 전체·외부 Exporter·공유 RBAC·앱 리소스를 일괄 지우지 않는다. UID가 바뀌었으면 작업을 중단한다. Secret의 이전 값을 audit/result JSON에 저장하지 않는다.

단계 로그에는 secret-free pre/post digest, 적용된 UID, checkpoint 결과를 저장한다. “install API timeout”은 서버에서 성공했을 수도 있으므로 재조회하고, “reload 접수 성공”은 실제 config 반영과 구분한다.

아래 모든 diagram은 **향후 구현 제안**이다. SIGHUP·API apply·credential 발급을 이번에 실행한 것이 아니다.

### 16.2 시나리오 A — Mold 생성 후 Wall 자동 발견

```mermaid
sequenceDiagram
    participant M as Mold
    participant I as Manager Inventory
    participant D as Manager DB
    participant W as Wall App
    M->>M: 기존 cluster 생성 job 완료
    loop 주기 sync / 제한 재시도
        I->>M: listKubernetesClusters (scope / pagination)
        M-->>I: cluster UUID / 상태 / owner / API 정보
    end
    alt 모든 page 및 scope 검증 성공
        I->>D: complete snapshot upsert
        Note over I,D: site+UUID 중복 방지 / DISCOVERED / enabled=false
        W->>I: 인증된 scope의 GET clusters
        I-->>W: cached 목록 / lastSync
    else 인증 또는 일부 page 실패
        I->>D: SyncFailed / stale 기록
        Note over I,D: last-good 유지가 rollback / 설치·Target 삭제 없음
        I-->>W: 발견 지연 및 retry 상태
    end
```

### 16.3 시나리오 B — 관리자 활성화

```mermaid
sequenceDiagram
    actor A as 관리자
    participant W as Wall App Gateway
    participant C as Manager Controller
    participant D as Manager DB
    participant K as Kubernetes API
    A->>W: profile / 영향 검토 후 활성화
    W->>W: Grafana user/org 및 write 권한 검증
    W->>C: PUT monitoring (If-Match / Idempotency-Key)
    C->>D: desired generation + operation 원자 저장
    Note over C,D: 같은 요청은 기존 op / cluster당 writer 1개
    C-->>W: 202 operationId / CHECKING
    C->>K: API / identity / 권한 및 연결 사전 검사
    alt 필수 조건 충족
        C->>D: INSTALLING
        Note over C,K: 승인된 설치 단계로 진행
    else 조건 미충족
        C->>D: BLOCKED / reason / retry 조건
        Note over C,K: 리소스 생성 없음 / 기존 상태 유지
    end
    W->>C: GET operation
    C-->>W: 단계 및 sanitized 결과
    Note over W,C: 원인 해결 후 같은 spec의 명시적 retry
```

### 16.4 시나리오 C — 설치 성공 후 Prometheus 등록

```mermaid
sequenceDiagram
    participant C as Manager Controller
    participant K as Kubernetes API / Exporter
    participant P as Config Publisher
    participant T as 중앙 Prometheus
    participant D as Manager DB
    C->>K: owned manifest SSA / readiness 확인
    K-->>C: UID / bundle 및 endpoint TLS·metric 확인
    C->>D: INSTALLED
    C->>P: 현재 generation의 등록 요청
    Note over C,P: generation/lease 확인 / publish writer 1개
    P->>P: Job·file_sd 후보 / promtool / baseline 검사
    alt 후보 검증 및 운영 admission 통과
        P->>T: active generation 반영 / 승인된 reload
        T->>K: profile의 인증된 TLS scrape
        T-->>C: Target / up / 필수 metric / 신선도
        C->>D: REGISTERING 이후 HEALTHY 또는 DEGRADED
    else 검증 또는 반영 실패
        P->>P: last-good config로 rollback
        P-->>C: 단계 오류 / applied revision
        C->>D: 설치 상태 보존 / 등록 ERROR 또는 BLOCKED
        Note over C,P: register 단계만 bounded 또는 명시적 retry
    end
```

### 16.5 시나리오 D — 네트워크·인증 사전 점검 실패

```mermaid
sequenceDiagram
    participant W as Wall App
    participant C as Manager Checker
    participant K as Kubernetes Endpoint
    participant D as Manager DB
    W->>C: checks 또는 enable operation
    C->>D: CHECKING / 요청 중복 여부 확인
    C->>K: bounded TCP / 검증된 TLS / 허용 인증 GET
    alt timeout / 401 / 403 / CA 또는 SAN 오류
        K-->>C: 원인에 맞는 실패
        C->>D: BLOCKED / 세부 check 결과
        C-->>W: 필요한 경로·권한·인증서 조치
        Note over C,K: 설치·등록 없음 / 우회·권한 확대 없음
    end
    Note over C,D: 일시 오류만 예산 내 retry / 나머지는 관리자 해결 후 retry
    Note over C,K: rollback할 새 자원 없음 / 기존 환경 보존
```

### 16.6 시나리오 E — 설치 중 일부 작업 실패

```mermaid
sequenceDiagram
    participant C as Manager Reconciler
    participant K as Kubernetes API
    participant D as Manager Ledger
    participant W as Wall App
    C->>D: INSTALLING / lease·generation 기록
    C->>K: namespace·SA·제한 RBAC 및 workload 순차 적용
    K-->>C: 일부 UID 성공 / 일부 거부 또는 timeout
    C->>D: 각 단계·UID·성공 여부 저장
    C->>K: 실패 객체 실제 존재·digest 재조회
    alt 현재 작업 소유·보상 plan 일치
        C->>K: 허용된 신규 객체만 보상 또는 이전 owned spec 복구
        C->>D: ERROR / rollback 결과
    else 외부 소유 또는 field·UID 불일치
        C->>D: ERROR / MANUAL_ACTION_REQUIRED
        Note over C,K: 외부 객체 수정·namespace 일괄 삭제 안 함
    end
    C-->>W: 부분 설치와 실패 단계 표시
    W->>C: 원인 해결 후 명시적 retry
    Note over C,D: 동일 generation/spec은 실제 상태로 재수렴 / 중복 설치 금지
```

### 16.7 시나리오 F — 기존 cluster Node 추가

```mermaid
sequenceDiagram
    participant M as Mold / Kubernetes
    participant S as DaemonSet Controller
    participant C as Manager Watcher
    participant P as file_sd Publisher
    participant T as 중앙 Prometheus
    M->>S: 새 Node 등록 및 scheduling
    S->>S: 정책에 맞는 node-exporter Pod 배치
    M-->>C: Node UID / resourceVersion 변경
    C->>C: UID·event 중복 제거 / relist 복구
    C->>M: Node·DS readiness·경로·TLS 확인
    alt 새 endpoint 검증 성공
        C->>P: 현재 generation의 file_sd 원자 교체
        P-->>T: 파일 감지 / Target 자동 추가
        T-->>C: 실제 scrape 및 fresh metric
        C->>C: expected 집합·HEALTHY 재평가
    else image / route / TLS 미충족
        C->>C: DEGRADED / 새 Node pending
        Note over C,T: 기존 Target 유지 / 잘못된 후보 rollback
    end
    Note over C,P: 일시 오류 bounded retry / Job 변경 없으면 reload 없음
```

### 16.8 시나리오 G — 모니터링 비활성화

```mermaid
sequenceDiagram
    actor A as 관리자
    participant W as Wall Gateway
    participant C as Manager
    participant P as Config Publisher
    participant T as 중앙 Prometheus
    participant D as Manager DB
    A->>W: 비활성화 (기본 Exporter retain)
    W->>C: enabled=false / If-Match / Idempotency-Key
    C->>D: 새 generation / REMOVING
    Note over C,D: 예전 install·register worker fencing
    C->>P: 해당 cluster의 관리 Job·Target만 제거
    P->>T: 검증된 generation 반영 / 필요 reload
    alt 제거 확인
        T-->>C: 해당 관리 Target 제외 / 기존 Target 보존
        C->>C: 상시 수집 credential 비활성화
        C->>D: DISABLED / installation retained
    else 반영 실패
        P->>P: last-good 복구
        C->>D: ERROR / 제거 미완료
        Note over C,P: bounded retry / 완료 전 DISABLED로 위장하지 않음
    end
    Note over C,T: TSDB 시계열 삭제 없음 / 별도 uninstall plan만 owned 자원 제거
```

### 16.9 시나리오 H — Mold cluster 삭제

```mermaid
sequenceDiagram
    participant M as Mold
    participant C as Manager Inventory
    participant D as Manager DB
    participant P as Config Publisher
    participant T as 중앙 Prometheus
    M->>M: 승인된 기존 cluster 삭제 lifecycle
    C->>M: complete snapshot + 개별 ID / 삭제 근거 확인
    alt 삭제 확정
        M-->>C: 확인된 삭제 상태 또는 권한 scope가 검증된 근거
        C->>D: tombstone / 새 generation / REMOVING
        Note over C,D: 중복 삭제 이벤트는 같은 tombstone에 수렴
        C->>P: 관리 Target·Job 철회
        P->>T: 검증된 반영 / 결과 확인
        C->>C: 해당 cluster credential 회수 / 감사 보존
        C->>D: DISABLED / inventory=Deleted
        Note over C,M: 삭제된 API 주소로 Kubernetes 제거 요청 안 함
    else 일시 실패 또는 권한 변경 가능
        C->>D: stale 또는 orphan review
        Note over C,P: last-good 유지 / 자동 삭제 rollback
    end
    Note over C,P: publish 실패는 ledger 보존·제한 retry / 다른 cluster 영향 없음
```

## 17. 보안·운영 위험과 검증 전제

### 17.1 우선순위와 추가 개선 의견

| 우선순위 | 발견/근거 | 이번 설계에 반영한 결정 |
|---|---|---|
| **P0** | 목록 GET이 selection 파일·kubeconfig·probe를 변경할 수 있음 | 순수 Mold adapter와 Manager inventory 분리. GET 관리 API는 cached 조회 |
| **P0** | listall·표시용 owner 이름만으로 org 권한을 보장할 수 없음 | 안정 owner ID와 site/org/cluster mapping, 서버 측 deny-by-default |
| **P0** | Node10250 timeout·kubelet TLS·최소 권한 미해결 | 직접 TLS profile의 사전 gate. API Proxy/admin 수집으로 자동 fallback 금지 |
| **P0** | 기존 config/update의 DB 초기화·삭제·여러 service restart | 설치/등록에서 기존 일괄 스크립트 호출 금지, 전용 publisher |
| **P0** | 기존 중앙 WAL checkpoint 문제 | 별도 장애 처리. 운영 등록 gate는 차단, 설계·격리 개발은 계속 |
| P1 | Netdive client-go effective v0.21과 대상 v1.34 차이 | Manager 독립 dependency module·선택 API 호환 시험 |
| P1 | 프로세스 crash/disable와 실행 중 register의 경쟁 | durable operation, generation/lease fencing, 한 publisher |
| P1 | KSM target namespace/node를 workload에 덮어쓰는 위험 | source/workload label 계약 분리·fixture 부정 테스트 |
| P1 | 이미 설치된 Exporter/host port/Helm 소유권 충돌 | external reuse 또는 BLOCKED, 자동 인수·중복 배포 금지 |
| P1 | file_sd를 모든 TLS/Job 차이 해결책으로 오해하기 쉬움 | scrape_config_files + cluster/component별 Job + file_sd |
| P1 | 기존 package/update의 mutable config 보존 계약 없음 | package 본체와 state/credential/artifact 분리, update·동시 writer 테스트 |
| P2 | dashboard selector·recording rule이 설치만으로 갖춰지지 않음 | 8단계 호환성 manifest·rule/metric fixture를 bundle 계약으로 연결 |
| P2 | 단일 cluster snapshot을 8개 운영 cluster 예산으로 고정하는 위험 | 실제 installed exporter의 samples/churn/bytes 측정 후 단계별 확대 |

특히 **삭제·권한 축소·일시 누락의 구분**, **설치 성공과 scrape 성공의 구분**, **설치 credential과 상시 수집 credential 분리**는 부가 기능이 아니라 자동화의 첫 릴리스 조건이다.

### 17.2 운영 구현 전에 확정할 미검증 사항

- Wall 실제 release branch/commit·Grafana binary와 App plugin 로딩/서명 정책, 기존 modern 메뉴 확장 기준.
- Mold API 응답의 안정 owner IDs·pagination·삭제 증거, inventory service account scope와 org mapping.
- 설치 bootstrap의 실제 subject·권한·만료 및 제한된 installer/issuer로 전환할 수 있는 방식.
- native Exporter TLS/mTLS·certificate 공급·회전, kubelet serving PKI·Node 접근 경로. Manager가 Node OS/CSR를 자동 수정하는 권한은 기본 계약에 없음.
- node-exporter host 권한/PSA/port 충돌과 KSM collector별 권한. bundle에서 cluster-scoped 권한이 추가되면 업그레이드 사전 승인 재요구.
- 사설 Registry/오프라인 artifact의 새 Node 공급, architecture·digest·보안 패치 기준.
- central TSDB 안정화와 저장/자원 admission 정책. 이전 보고서의 BLOCKED를 해제할 실제 증거.
- reload helper/active pointer/정적 package 경로·동시 config_wall update의 보존 계약.
- Manager DB/key/config의 CCVM HA 복구·fencing·backup/restore. 현재 하부 disk/HA 배치를 그대로 보장한다고 가정하지 않음.
- tenant별 Prometheus 데이터 접근 격리. management API scope 검사만으로 metrics 격리가 완성되지 않음.

### 17.3 6·7단계 검증 매트릭스

| 범위 | 재현 가능한 시험 | 완료 증거 |
|---|---|---|
| Inventory unit | fake Mold: 다중 page, HTTP200 error envelope, 401/403, partial/empty/stale, owner scope 변경, 중복 UUID | 완전한 snapshot만 commit, 누락으로 자동 삭제 안 됨 |
| Identity/Auth | 같은 이름/IP/kube-system UID, 새 UUID 재생성, cross-site/org, IDOR, Viewer write | 정확 scope만 허용, GET/오류에서 비밀·다른 org 정보 노출 없음 |
| Queue/recovery | duplicate request, crash 직전/직후 apply, lease 만료, concurrent enable/disable, restart | writer/generation fencing, 동일 resource 중복 생성 없음 |
| Kubernetes integration | **폐기 가능한 v1.34.12 환경**, SSA conflict, RBAC 거부, Pod 미배치, partial install, existing Helm/외부 addon | owned-only 변경·보상, 외부 리소스 불변 |
| Credential/TLS | CA/SAN/expiry/audience/권한 실패, 회전 중 crash, 만료, URL/log redaction | 우회 없이 실패 분류, reader/installer 분리, restart 후 안전 복구 |
| Label/metric | 실제 kubelet 샘플 fixture, KSM workload namespace/node, hostNetwork, 빈 container, duplicate sample key | UID/cluster scope 유지, 필수 메트릭 삭제/잘못된 join 없음 |
| Config publisher | 기존 50 Target+사용자 Job fixture, 잘못된 fragment, baseline 경쟁, file_sd 오류, reload 실패/결과 유실 | last-good 유지/복원, 기존 global/rules/alerting/Job 보존 |
| Offline/Node scale | registry 미접근/잘못된 CA/다른 arch, Node 추가/삭제 | 미준비 Node는 pending/DEGRADED, 정상 Node는 자동 확장 |
| Health/UI | installed-only/zero Target/일부 down/Prom API 불가/stale generation | HEALTHY 오표시 없음, 기존 Wall 기능·테마·Netdive 메뉴 보존 |
| Packaging/HA | state/secret 보존, upgrade/rollback, mount/key 불가, 두 active Manager | 지원 범위 밖 환경에서 fail closed, 자동 복구/운영 영향 기록 |
| 격리 실제 scrape | 자체 Prometheus/data path에서 1→3→8 cluster 확대 | 실제 samples/bytes/CPU/RSS·신선도·최소 두 checkpoint 주기 확인 |

운영 서비스·DB/인증/네트워크·Kubernetes 변경은 별도 승인된 시험 계획에서만 수행한다. 현재 문서는 해당 실행을 승인하거나 수행한 것이 아니다. 격리 자원도 설치 권한·대상·정리 범위를 명확히 한 후 만든다.

**이번 검증 범위:** 문서 구조·요구사항·소스 근거·Mermaid 코드 블록을 점검했다. 코드 변경이 없으므로 TypeScript/Go 테스트·production build·실제 UI/설치/스크레이프 시험은 실행하지 않았다. 과거 실패 14개/19개는 이번에 재실행한 결과가 아니며 신규 테스트 0건 실패나 전체 PASS로 표현하지 않는다. 기존 보고서와 dist를 보존한다.

문서 구조 검사에서 18개 최상위 절, 8개 sequence diagram과 1개 architecture diagram, Q1–Q7 답변을 확인했다. sequence block/participant 구조 오류는 없었다. Mermaid renderer/parser가 로컬에 없어 새 dependency를 설치하지 않았으며, 실제 렌더링은 미검증이다. 기존 3개 보고서와 dist 3개 파일의 SHA-256은 기준값과 일치했다.

Wall working tree는 처음부터 다수 미커밋 변경이 있었고 분석 중 전체 diff hash 변동도 감지했다. 본 작업은 Wall에 읽기만 수행했으며 그 변경을 되돌리지 않았다. 따라서 표에 기록한 checkout/ref와 실제 배포 기준은 후속 개발 착수 때 다시 고정해야 한다. 다른 참고 저장소의 diff/status fingerprint는 기록한 비교 구간에서 동일했다.

## 18. 향후 단계별 구현 계획과 시작 순서

### 18.1 6단계 — Monitoring Add-on 설치 자동화

**개발 저장소/모듈(새 경로는 제안):**

- `ablestack-monitor`: `monitoring-manager/cmd/manager`, `internal/{inventory,registry,operations,credentials,preflight,addons,audit}`, `bundles/`, 전용 systemd/RPM artifact.
- `ablestack-wall`: `plugins-bundled/ablecloud-k8s-monitoring-app/`에 얇은 UI/backend gateway. 실제 plugin packaging 위치는 첫 spike에서 확인.
- `skydive`: pure Mold signing/DTO·암호화 패턴·identity 계약을 참고. 공용 adapter 추출이 실제 필요하면 작은 범위로 별도 검토하며 Analyzer graph/probe refactor를 선행하지 않음.
- `ablestack-cloud`: 1차 수동 활성화에는 create wizard 변경 없음.

**가장 먼저 구현할 모듈: `MoldInventoryAdapter + ClusterRegistry + scope 정책`.** 설치 기능부터 붙이지 않는다.

진행 순서:

1. 실제 release 기준/ref를 정하고 각 저장소의 별도 개발 branch에서 진행한다. 현재 미커밋 Wall 작업·Analyzer 안정화 결과를 보존하며 watched master에 무단 병합하지 않는다.
2. App backend의 signed user/org→로컬 Manager 계약을 작은 시험으로 검증한다. org mapping·credential setup 미충족은 명확히 BLOCKED다.
3. 순수 inventory adapter의 pagination/error/complete snapshot·stable identity를 fixture로 구현한다. 이 단계는 설치 권한 없이 가능하다.
4. 전용 DB schema·desired/observed state·operation queue·idempotency/lease/recovery·감사를 구현한다.
5. bootstrap/installer/reader 분리와 PreflightChecker를 구현한다. 실제 경로/권한 미충족 시 설치 전 종료한다.
6. offline BundleCatalog와 owned/external 판정, SSA reconcile·readiness·partial failure/rollback을 구현한다.
7. 얇은 Wall 목록/사전 점검/활성화/비활성화·operation 상태 UI를 연결한다. Prometheus 등록은 아직 미구현으로 표시한다.

**API:** 절12의 read/check/spec/operation/catalog/plan 중 설치 범위.  
**재사용:** Mold signed adapter, client-go 패턴, 기존 Grafana 인증/App route·Wall UI, Exporter upstream.  
**시험:** 절17 inventory/auth/queue/K8s disposable integration·offline/기존 설치 충돌.  
**운영 영향:** 배포·권한/설치 승인 전까지 없음. 승인 후에는 관리 namespace·cluster RBAC·host 접근이 생기므로 구체적 plan 검토 필요.  
**완료:** fake/disposable 환경에서 설치·복구·중복 차단·Secret 비노출·기존 기능 보존. 결과는 INSTALLED이며 **운영 scrape HEALTHY는 7단계까지 보장하지 않음**.

### 18.2 7단계 — 중앙 수집 경로·Target 자동 관리

- `ablestack-monitor`: `internal/{targets,publisher,health}`, 제한된 reload helper, bootstrap include·보존 정책, update/RPM 경로의 lock·동시성 테스트.
- `ablestack-wall`: Target·health conditions/신선도/등록 실패 상세를 기존 App에 추가.
- 플랫폼 담당: kubelet serving 인증서·승인된 CCVM 경로·전용 scrape reader를 별도 변경 계획으로 해결. Mold/템플릿 변경이 필요하면 해당 저장소·승인 범위를 별도 확정.
- 기본 API는 monitoring desired spec에 이어 동작하며 internal publisher contract와 targets/status 응답을 추가한다. 운영 config를 임의 작성하는 public API는 만들지 않는다.

**재사용:** Prometheus 3.5.1의 scrape_config_files/file_sd/promtool/SIGHUP, 기존 datasource와 50 Target.  
**시험:** 격리 Prometheus + 기존 Job fixture → actual TLS·sample ingest → credential rotation/Node scale → rollback·update 보존·동시 writer.  
**운영 영향:** 실제 운영 등록은 WAL 안정화·용량 admission·변경 승인 후. 기존 50 Target과 저장 경로/retention 변경을 묶지 않음.  
**완료:** 1개 cluster에서 end-to-end 검증 후 3/8개 확대 gate 통과, HEALTHY 정확성, 기존 수집/조회 퇴행 없음. 경로가 미해결이면 코드 완료와 운영 BLOCKED를 구분한다.

### 18.3 8단계 — Grafana Dashboard Import·메트릭 매핑

- `ablestack-monitor`: 검증한 dashboard/rule bundle·datasource UID mapping/provisioning artifact.
- `ablestack-wall`: 기존 Grafana API/Import와 App의 dashboard 연결. 필요 mapping·상태만 추가.
- Manager catalog에 metric_schema/dashboard compatibility 정보를 연결한다. 기존 Grafana DB를 SQL로 초기화·수정하지 않는다.

**API:** 실제 지원 Grafana dashboard/datasource/rule provisioning 또는 HTTP API 재사용, 제품 검증 plan만 추가.  
**시험:** 고정 release JSON과 recording rule fixture, cluster/namespace/node/pod 필터·빈 데이터·미지원 panel·org/UID 충돌 검증.  
**운영 영향:** 승인된 폴더/UID 범위의 Import·rules만. 기존 사용자 dashboard/경보/테마 유지.  
**완료:** 실제 수집 지표로 필수 panel 확인, 누락/미지원은 N/A·미검증 표시, 기존 Netdive 링크/Wall 화면 퇴행 없음.

### 18.4 9단계 — Mold 생성 과정의 자동 활성화 요청

- `ablestack-cloud/ui/src/views/compute/CreateKubernetesCluster.vue`: 선택적 Monitoring 활성화/profile 확인. 초기 기본 false.
- `plugins/integrations/kubernetes-service/.../CreateKubernetesClusterCmd.java`·Manager/cluster details: **제안 인자** monitoringEnabled/profile을 서버에 영속화.
- Mold 생성 완료 lifecycle에서 **durable outbox 또는 검증 가능한 영속 의도**를 남기고, Manager가 요청을 재수렴한다. browser의 생성 성공 callback 한 번에만 의존하지 않는다.
- `ablestack-monitor`: scoped system ingress 또는 Mold 의도 polling adapter, 요청 중복 키·출처/권한·profile 검증. 기존 queue/상태/installer/publisher를 그대로 사용한다.
- metrics-server는 Mold의 기본 Add-on 정책/버전/상태로 별도 관리한다.

**제안 계약:** `(site, cluster UUID, desired monitoring/profile, 요청자/owner ID, policy revision, event UUID)`. 인증된 Mold service 출처만 허용하고 사용자나 다른 cluster의 권한을 위임받은 것처럼 처리하지 않는다. wall user session이나 admin kubeconfig를 생성 이벤트에 넣지 않는다.

**시험:** UI 종료·Manager 중단·Mold 재시작·중복 이벤트·생성 실패·Running 전 활성화·삭제/enable 경쟁·권한 축소.  
**운영 영향:** 명시적 opt-in의 생성 후 Monitoring 작업만. **Monitoring 실패로 이미 생성된 cluster를 삭제하거나 생성 job 전체를 rollback하지 않는다.** 두 결과를 별도로 표시하고 재시도한다.  
**완료:** 새 cluster가 자동 발견되고 opt-in 의도만 한 번 수렴, 기존 수동 활성화/Netdive 기능 보존. 자동 설치 정책은 별도 권한·감사·폐쇄망 검증 통과 후 활성화한다.

### 18.5 질문 Q1–Q7의 답

| 질문 | 결정 |
|---|---|
| Q1 설치 기능은 어디에 두는가? | **CCVM 독립 경량 Manager(C)**. monitor 패키징, Wall App은 인증/UI gateway, Netdive는 기존 관계 탐색 |
| Q2 Netdive 재사용 범위는? | Mold 서명·DTO·client/오류 패턴·암호화 테스트·복합 identity 계약. 선택/probe 부수효과·admin kubeconfig·global auth/DB를 공유하지 않음 |
| Q3 활성화 시 어떤 API/작업인가? | 인증된 App resource→Manager desired PUT→DB transaction/operation→preflight→owned reconcile/readiness→별도 Target publish·실제 scrape 검증. 202와 HEALTHY 구분 |
| Q4 kubeconfig/권한은 어떻게 관리하는가? | 작업 한정 bootstrap, 제한 installer/issuer, 전용 scrape reader 분리. cluster/purpose별 암호화 ref·최소 런타임 파일·갱신/폐기·감사. admin 상시 scrape 금지 |
| Q5 기존 설정 보존·Target 자동 등록 방식은? | **scrape_config_files + cluster/component별 Job + file_sd**, 기존 Job 유지, 전체 후보 검증·단일 writer·원자 generation·승인된 SIGHUP·last-good rollback |
| Q6 Mold 자동 활성화에 필요한 변경은? | 서버에 opt-in 의도·profile·owner 영속화, 생성 후 durable 전달/poll, Manager 기존 queue 재사용. browser callback 의존/cluster 삭제 rollback 금지 |
| Q7 실증 전 필요한 조건은? | 명확한 release/scope·dedicated credential·offline bundle·PSA/ownership, Node/Exporter 경로와 CA/SAN·RBAC, 격리 환경. **운영 등록에는 별도 WAL 안정화·용량/보존·publisher/update 계약 검증 추가** |

### 18.6 다음 작업의 첫 번째 구체적 산출물

**6단계 첫 PR은 “read-only Mold inventory 및 안정 scope/작업 상태 기반”으로 제한하는 것을 권장한다.**

산출물은 pagination/error fixture를 갖춘 MoldInventoryAdapter, site+cluster UUID registry, org/owner authorization 계약, desired/observed schema, 중복 요청/재시작 복구의 최소 operation skeleton이다. 외부 설치/Prometheus writer는 기본 비활성으로 둔다. 이어 PreflightChecker와 credential 분리를 검증한 뒤, 폐기 가능한 cluster에서 bundle 설치를 연결한다.

WAL 장애 해결을 이 설계의 선행 코드 개발 조건으로 묶지 않는다. **운영 서비스에 새 수집 부하를 넣는 gate는 계속 별도로 유지**한다. 이번 작업 결과는 이 설계 문서이며 운영 구현·설치·설정 반영은 수행하지 않았다.




