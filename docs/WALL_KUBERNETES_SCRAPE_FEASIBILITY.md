# Wall Kubernetes 중앙 Prometheus 수집 가능성 검증

검증일: 2026-11-13 · 작업 유형: 소스 분석 및 조회 전용 연결 검사

**최종 판정: 4. 현재 증거 부족 — 추가 검증 필요.** 기존 CCVM Prometheus에는 필요한 수집·검색 기능이 있지만, 대상 클러스터의 메트릭을 안전하게 수집했다는 증거는 아직 없다. CCVM에서 API Server TCP 연결은 성공했고 Node 3대의 kubelet TCP 연결은 모두 시간 초과였다. API Server Proxy의 인증된 메트릭 응답과 두 구간의 TLS 검증은 미확인이다. 따라서 현재 설정 그대로 직접 수집 가능하다고 보고할 수 없다.

클러스터마다 Prometheus Server를 설치해야 한다는 결론도 아니다. 먼저 기존 kubelet 엔드포인트의 경로·TLS·최소 권한을 검증하고, 필요한 메트릭에 대해서만 Exporter 추가를 검토하는 순서가 적절하다.

## 검증 범위와 증거 구분

- **이번 실측:** Cockpit `https://10.10.31.3:9090/system/terminal`에서 기존 SSH 인증으로 CCVM `10.10.31.10`에 접속하여 실행한 조회, CCVM 서비스의 조회 전용 HTTP API, 저장소 소스.
- **이전 실측:** 같은 날 별도 Metrics API 진단에서 확보한 8개 클러스터 결과. 이번 CCVM 출발지 인증 시험과 구분한다.
- **사용자 제공 기준:** 테스트 클러스터의 OS·Runtime 및 Prometheus/kube-state-metrics/node-exporter 미설치 정보. 이번에는 클러스터에 인증하여 전체 설치 목록을 다시 확인하지 않았다.
- **미검증:** 대상 클러스터용 인증을 사용한 CCVM의 Kubernetes API 조회, kubelet 메트릭 본문, Proxy 메트릭 본문, 실제 Mold 가상 라우터의 NAT/ACL 규칙, API Server→kubelet TLS 설정, 8개 클러스터의 중앙 동시 수집 부하.

Prometheus 설정·소스·운영 DB·RBAC·방화벽·라우팅을 변경하지 않았다. 설치, 서비스 재시작/Reload, 인증정보 복사, TLS 검증 우회, Kubernetes 리소스 생성/삭제를 수행하지 않았다. 보고서만 작성했다. 기존 Metrics Server 시험 설치 승인은 이번 사전 검증의 변경 금지 범위에 적용하지 않았다.

## [A] Wall Prometheus 실제 실행 환경

### 실행 상태

| 항목 | 실제 확인 결과 |
|---|---|
| 호스트 / 주소 | `ccvm` / `enp0s20: 10.10.31.10/16` |
| 실행 방식 | 직접 실행 systemd 서비스. `/proc/2491742/cgroup`: `0::/system.slice/prometheus.service` |
| Unit / 실행 사용자 | `/etc/systemd/system/prometheus.service` / `root` |
| PID / 시작 | `2491742` / `2026-10-22 09:48:00 KST` |
| 실행 파일 | `/usr/share/ablestack/ablestack-wall/prometheus/prometheus` |
| 버전 | Prometheus·promtool `3.5.1`, revision `7d42ddfaad88c3a1fd52236e5a7707315c58e84d`, Go `1.24.12`, Linux/amd64 |
| 설정 파일 | `/usr/share/ablestack/ablestack-wall/prometheus/prometheus.yml` |
| 데이터 경로 / 보관 | `/nfs/prometheus` / `90d` 또는 `60GB` 한도 |
| Listen | `0.0.0.0:3001`, 현재 조회는 HTTP |
| 주요 실행 인자 | `--config.file=…/prometheus.yml`, `--storage.tsdb.path=/nfs/prometheus`, `--web.listen-address=0.0.0.0:3001`, `--web.enable-admin-api`, 보관 기간·용량 인자 |
| 관리 플래그 | `web.enable-lifecycle=false`, `web.enable-admin-api=true`, `web.config.file` 빈 값 |
| 마지막 설정 적재 | `2026-10-22T00:48:02Z`, `reloadConfigSuccess=true` |
| 셸 / Prometheus 네트워크 NS | 둘 다 `net:[4026531840]`. Blackbox·Netdive도 같은 NS |

현재 패키징 소스의 systemd 구성과 주요 실행 경로는 일치한다. 단, 실제 실행 바이너리에 대한 `rpm -qf`는 **어떤 패키지에도 소유되지 않음**을 반환했다. 이 환경을 RPM 설치 상태라고 단정할 수 없으며 설치·업데이트 이력은 별도 확인이 필요하다.

### 현재 수집 구조

`/api/v1/status/config`를 인증·비밀 필드를 출력하지 않는 방식으로 검사했다. **13개 Job 모두 static_configs**이며 Kubernetes SD, file SD, HTTP SD가 없다. 현재 Job에 별도 인증/TLS 설정은 확인되지 않았다. 기본 scrape/evaluation 간격은 15초, scrape timeout은 10초다.

| Job | Active Target 수 |
|---|---:|
| libvirt / cube / ipmi / scvm / ccvm | 3 / 3 / 3 / 3 / 1 |
| cube-process-exporter / scvm-process-exporter / ccvm-process-exporter | 3 / 3 / 1 |
| cube-blackbox / scvm-blackbox / ccvm-blackbox | 3 / 3 / 1 |
| blackbox-tcp / host-license | 20 / 3 |
| **합계** | **50** |

조사 전후 모두 50개 Target의 scrape health가 `up`이었다. 이는 Blackbox의 각 대상 연결 결과인 `probe_success=1`까지 보장하지 않는다. Prometheus 시작 시각과 마지막 설정 적재 시각도 동일했다. 신규 Target은 등록하지 않았다.

### 설정 변경·Reload·업데이트 보존

`ablestack-monitor/python/config_wall.py`의 `configYaml()`(238–347행)은 기존 YAML을 읽고 알려진 Job의 static targets를 수정한다. 이 함수에서는 별도 이름의 사용자 Job을 일괄 삭제하지 않는다. 그러나 전체 YAML을 다시 쓰므로 주석·서식 보존은 보장되지 않는다.

같은 파일의 `update` 실행 경로(665–695행)는 설정 수정 후 원격 Exporter 관리, Loki/Promtail 설정, promtool 검사, **Prometheus 재시작**, Netdive 설정 갱신을 수행한다. 따라서 단순한 조회·추가 Job 검사 목적으로 이 스크립트를 실행하면 안 된다. 이번에는 실행하지 않았다. CCVM 설치본 `config_wall.py`의 SHA-256은 로컬 분석본과 일치했다.

현재 Unit에는 ExecReload가 없고 lifecycle HTTP Reload도 비활성이다. Prometheus 자체는 SIGHUP으로 설정 재적재가 가능하므로, 향후 승인된 적용에서 프로세스 전체 재시작이 필수인 것은 아니다. 이번에는 신호나 Reload 요청을 보내지 않았다. [Prometheus 3.5.1 관리 API](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/management_api.md)

RPM spec은 monitor 트리 전체를 패키지 경로에 복사하며, 현재 분석본에 사용자 Kubernetes 설정용 `%config(noreplace)`/분리 보존 계약이 없다. **일반 configYaml 호출에서 남는 것과 템플릿·패키지 업데이트 후 보존되는 것은 별개다.** 향후에는 수집 인벤토리·인증정보를 패키지 교체 영역과 분리하고, 상위 Job 설정의 유지·백업·업그레이드 검증을 명시해야 한다. 실제 업데이트 보존 시험은 수행하지 않았다.

## [B] 네트워크 접근 검증

### CCVM 출발지 실측

| 출발지 | 목적지 | 포트 | 결과 | 근거 |
|---|---|---:|---|---|
| CCVM `10.10.31.10` | API `10.10.31.142` | 6443 | **PASS: TCP** | CCVM Python socket 연결 성공. 실제 source IP `10.10.31.10` |
| CCVM | control plane `10.1.1.104` | 10250 | **FAIL: timeout** | 3초 제한 TCP 연결 시간 초과 |
| CCVM | worker `10.1.1.34` | 10250 | **FAIL: timeout** | 동일 |
| CCVM | worker `10.1.1.177` | 10250 | **FAIL: timeout** | 동일 |
| CCVM | `https://10.10.31.142:6443` | 6443 | **FAIL: 시스템 기본 CA 검증** | `CERTIFICATE_VERIFY_FAILED: unable to get local issuer certificate` |

Blackbox exporter의 CCVM 프로세스(PID `1073091`)도 같은 네트워크 NS였다. 별도 TCP probe에서 API는 약 0.00049초에 성공했고 Node 3대는 약 4.50초 제한에서 `dial tcp4 … i/o timeout`이었다. 이 결과는 CCVM 셸의 직접 socket 결과와 일치한다. Exporter를 경유한 조회는 임시 probe 요청일 뿐 설정이나 Target 목록 변경이 아니다.

**TLS 오류의 범위:** 시스템 기본 저장소가 대상 클러스터 CA를 신뢰하지 않는다는 사실만 확인했다. 올바른 클러스터 CA를 제공하면 성공할지, API 인증서의 SAN·유효기간·전체 체인이 적절한지는 이번에 확인하지 못했다. 인증서가 잘못 발급됐다고 단정하지 않는다. TLS 검증을 끄지 않았으므로 HTTP 401/403/404/200까지 도달하지 않았다.

### 경로와 확인 한계

CCVM 라우팅 조회 결과는 다음과 같다.

```text
10.10.31.142 dev enp0s20 src 10.10.31.10
10.1.1.104 via 10.10.0.1 dev enp0s20 src 10.10.31.10
10.1.1.34  via 10.10.0.1 dev enp0s20 src 10.10.31.10
10.1.1.177 via 10.10.0.1 dev enp0s20 src 10.10.31.10
```

API 공개 주소는 CCVM의 on-link 목적지이고 Node InternalIP는 게이트웨이를 통한다. TCP timeout만으로 중간 ACL·반환 경로·Node 수신 제한·서비스 대기 상태 중 어느 구간이 원인인지 확정할 수 없다. 호스트에 경로가 있다는 사실만으로 최종 도달성을 보장하지 않는다.

Mold 소스의 `KubernetesClusterResourceModifierActionWorker`는 isolated network에서 API 공개 IP→control plane의 Load Balancer를 만들고, VPC 구성에서는 HA Load Balancer 또는 단일 control plane 포트포워딩을 구성한다. API 포트 상수는 6443이다. 따라서 **API 공개 주소에 연결돼도 Guest Network Node IP가 직접 노출되는 구조는 아니다.** 다만 대상의 실제 network type·VR·DNAT/SNAT·방화벽 규칙은 조회하지 못했으므로 구체적인 NAT 경로를 확정하지 않았다.

| 경로 구분 | 현재 확인 |
|---|---|
| A. CCVM→API 공개 Endpoint | TCP PASS, 클러스터 CA·인증 미검증 |
| B. CCVM→Mold Gateway→Node InternalIP | route lookup 확인, TCP timeout |
| C. 기존 API LB/포트포워딩 | 소스에 생성 경로 존재. 대상의 실제 규칙 미검증 |
| D. Netdive의 별도 경로 | client-go가 kubeconfig의 API server에 연결. 별도 우회 터널 구현은 확인되지 않음 |

개발 Analyzer `10.10.1.97:8082`와 UI `10.10.254.196:8082`의 `/api`는 같은 개발 Analyzer 정보를 반환했다. 실제 CCVM의 `10.10.31.10:8082`는 HTTP 요청에 HTTPS 서버라는 400 응답을 반환했다. CCVM을 개발 서버와 동일한 실행 설정·선택 클러스터로 간주하지 않았다. 현재 프로토콜·포트는 변경하지 않았다.

## [C] 메트릭 엔드포인트 접근성

`PASS`는 해당 단계의 성공만, `FAIL`은 확인된 실패, `NOT VERIFIED`는 증거 부족, `NOT INSTALLED`는 미설치 근거가 있는 구성요소를 뜻한다. HTTP 200도 Prometheus/OpenMetrics 형식의 유효한 샘플을 확인하기 전에는 메트릭 수집 PASS로 처리하지 않는다.

| 대상 | 수집 경로 | 네트워크 | 인증/TLS | 메트릭 본문 | 종합 |
|---|---|---|---|---|---|
| API Server | `10.10.31.142:6443`, `/version`, resource discovery | TCP PASS | 기본 CA 검증 FAIL, 대상 인증 NOT VERIFIED | NOT VERIFIED | **NOT VERIFIED** |
| Node `.104` kubelet | `/metrics`, `/metrics/cadvisor`, `/metrics/resource` | TCP FAIL: timeout | NOT VERIFIED | NOT VERIFIED | **FAIL: 직접 경로** |
| Node `.34` kubelet | 위 3개 경로 | TCP FAIL: timeout | NOT VERIFIED | NOT VERIFIED | **FAIL: 직접 경로** |
| Node `.177` kubelet | 위 3개 경로 | TCP FAIL: timeout | NOT VERIFIED | NOT VERIFIED | **FAIL: 직접 경로** |
| API Server Proxy, Node 3대 | `/api/v1/nodes/{node}/proxy/metrics` | API까지 TCP PASS | 호출자 인증/RBAC 및 API→kubelet TLS NOT VERIFIED | NOT VERIFIED | **NOT VERIFIED** |
| API Server Proxy, Node 3대 | `/api/v1/nodes/{node}/proxy/metrics/cadvisor`, `/metrics/resource` | API까지 TCP PASS | 동일 | NOT VERIFIED | **NOT VERIFIED** |
| Metrics API | `/apis/metrics.k8s.io/v1beta1/nodes`, `/pods` | 이전 인증 조회에서 응답 | 이전 조회 404, APIService 없음 | CPU·메모리 JSON 제공 안 됨 | **NOT INSTALLED: 이전 실측** |
| kube-state-metrics | 배포 후 확인할 exporter `/metrics` | NOT VERIFIED | NOT VERIFIED | 없음: 제공된 미설치 정보 | **NOT INSTALLED: 사용자 제공, 이번 재조회 안 함** |
| node-exporter | 배포 후 확인할 exporter `/metrics` | NOT VERIFIED | NOT VERIFIED | 없음: 제공된 미설치 정보 | **NOT INSTALLED: 사용자 제공, 이번 재조회 안 함** |
| 클러스터 Prometheus | `/federate` | NOT VERIFIED | NOT VERIFIED | 없음: 제공된 미설치 정보 | **NOT INSTALLED: 사용자 제공, 이번 재조회 안 함** |

### 기존 결과를 이번 성공으로 오인하지 않도록 할 사항

이전 Metrics API 진단에서 8개 클러스터 모두 Node/Pod Metrics가 404였고 Metrics Server Deployment/APIService가 없었다. `k8-kernel-update-test`에 승인받아 진행했던 시험 설치는 kubelet 3대의 serving 인증서 IP SAN 누락 때문에 수집에 실패했으며, 신규 10개 리소스와 시험 Pod를 모두 제거한 상태로 기록돼 있다. 이번에는 설치하지 않았다.

이전 API node proxy의 `/configz` 성공은 설정 조회 성공일 뿐 `/metrics*`의 성공 또는 두 구간 TLS 검증을 증명하지 않는다. 이전 r13 클러스터의 한 노드 `no route to host`도 이번 대상 3대의 CCVM TCP timeout과 구분한다.

### 수집 가능한 종류와 추가 설치의 관계

다음 표는 엔드포인트가 검증되었을 때의 수집 범위이며 **현재 실측으로 수집된 항목 목록은 아니다**. 정확한 metric name/label은 실제 본문 확인 후 확정해야 한다.

| 원하는 정보 | 데이터 제공 주체 | 추가 구성 판단 |
|---|---|---|
| kubelet 동작, Pod/컨테이너 CPU·메모리 및 제공되는 네트워크·파일시스템 지표 | 기존 kubelet의 `/metrics`, `/metrics/cadvisor`, `/metrics/resource` | 별도 Prometheus/standalone cAdvisor 설치를 먼저 요구하지 않음. 기존 endpoint 활성화·TLS·권한·네트워크 검증 우선 |
| Deployment replica, Pod phase, 소유 관계, PVC/PV 상태 등 객체 상태 시계열 | kube-state-metrics | 해당 지표가 필요하면 설치 검토. Exporter의 읽기 권한과 중앙 접근 경로도 필요 |
| Node OS의 상세 CPU·메모리·디스크·파일시스템·네트워크 지표 | node-exporter | 해당 지표가 필요하면 Node별 설치 검토. 기존 물리 호스트용 exporter가 K8s VM OS를 대신한다고 가정하지 않음 |
| `kubectl top`, Netdive의 현행 Node/Pod CPU·메모리 표시 | Metrics Server 등 Metrics API 제공자 | 중앙 Prometheus 수집과 별도 과제. Metrics API를 필요로 하는 화면 복구에는 제공자 필요 |
| 애플리케이션 업무 지표 | 앱 자체 Prometheus endpoint 또는 전용 exporter | 실제 노출 여부에 따라 개별 판단 |

Kubelet은 여러 Prometheus 형식 메트릭 경로를 제공한다. Metrics API 제공자가 없다는 이유로 이 경로까지 없다고 판단할 수 없다. [Kubernetes 시스템 메트릭](https://kubernetes.io/docs/concepts/cluster-administration/system-metrics/)

Metrics API는 리소스 사용량 API이며, Netdive의 현행 코드도 이 JSON API를 읽는다. Wall Prometheus에서 kubelet을 수집하더라도 **Netdive의 기존 Metrics API 실패가 자동으로 해결되지는 않는다**. [리소스 메트릭 파이프라인](https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/)

객체 상태와 OS 지표의 역할은 각각 [kube-state-metrics](https://github.com/kubernetes/kube-state-metrics), [node-exporter](https://github.com/prometheus/node_exporter)의 제공 범위에 따른다. 이번에는 어느 구성요소도 설치하지 않았다.

## [D] Kubernetes 인증 및 권한

### 기존 Netdive 방식과 실제 CCVM 상태

Analyzer 소스는 Mold의 서명 API `listKubernetesClusters`, `getKubernetesClusterConfig`를 사용한다. 선택 시 클러스터별 kubeconfig 및 첫 선택 클러스터의 `selected.kubeconfig`를 저장한다. `writeSecureFile()`은 디렉터리 0700, 파일 0600 및 임시 파일을 통한 교체를 사용한다.

실제 CCVM의 kubeconfig 디렉터리에 있는 파일명·server·인증 방식의 키 이름만 확인했다. 인증정보 원문은 출력하거나 복사하지 않았다.

```text
/usr/share/ablestack/ablestack-netdive/kubeconfigs/
  49424a5e-d6d2-49aa-a904-bc385a77fe0f.kubeconfig
  selected.kubeconfig
server: https://10.10.31.101:6443
insecure-skip-tls-verify: false
auth field names: client-certificate-data, client-key-data
```

이 파일은 이전 인벤토리의 `k8s-ui1330-final-managed`용이며 대상 `k8-kernel-update-test`(`10.10.31.142`)용이 아니다. 다른 클러스터의 인증서를 대상에 대입하지 않았다. CCVM에 kubectl은 없고 `/opt/bin/kubectl`도 없다. 사용자 제공 경로는 Kubernetes VM 측 기준으로 보아야 한다. Python Kubernetes 모듈은 있지만, embedded credential을 임시 파일로 추출할 수 있는 kubeconfig 로더는 사용하지 않았다.

상세 client의 10분 TTL은 Mold에서 kubeconfig를 다시 읽어 client를 만드는 캐시 정책이다. 인증서 발급/갱신, ServiceAccount 토큰 자동 회전, 저장된 topology kubeconfig의 정기 갱신 계약을 의미하지 않는다. 현재 파일의 인증서 만료/회전과 실제 권한은 이번에 검증하지 않았다.

### Prometheus용 최소 권한 설계 — 제안, 생성하지 않음

| 용도 | 최소 시작 범위 | 주의 |
|---|---|---|
| Native node SD | core `nodes`: get/list/watch | Node role로 시작. Pod/Service 권한을 일괄 부여하지 않음 |
| kubelet 직접 메트릭 | core `nodes/metrics`: get | kubelet 인증·Webhook 인가 구성, TLS가 함께 맞아야 함 |
| Pod/Service/EndpointSlice SD 추가 | 실제 사용하는 role의 리소스에 get/list/watch | 필요할 때만 pods/services/endpoints 또는 discovery.k8s.io/endpointslices 추가 |
| API Server 자체 `/metrics` | nonResourceURLs `/metrics`: get | kubelet metric 권한과 별개. 필요할 때만 |
| API Server node proxy | core `nodes/proxy`: get | 범위가 넓어 기본 권장 Role에서 제외. 명시적인 위험 검토 필요 |
| kube-state-metrics | 선택한 collector가 읽는 객체 get/list/watch | Exporter 자신의 권한. Prometheus가 동일한 모든 객체 권한을 가질 필요는 없음 |

Kubelet `/metrics/*`는 `nodes/metrics` 권한으로 구분된다. 반면 **`nodes/proxy`의 get은 읽기 전용 권한이 아니며**, WebSocket GET을 이용하는 컨테이너 명령 실행 API까지 접근할 수 있다. 단순히 verb가 get이라는 이유로 최소 조회 권한이라고 부르면 안 된다. [Kubelet 인증·인가](https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/)

클러스터별 수집 전용 ServiceAccount/자격증명, 전용 CA 신뢰, 제한된 소유권·파일 권한을 설계해야 한다. 관리자 kubeconfig 재사용을 기본안으로 채택하지 않는다. 단기 토큰을 쓰면 클러스터 외부 CCVM까지의 안전한 갱신 경로와 만료 감시가 필요하다. 기존 Netdive client TTL이 이를 대신하지 않는다. Secret 조회·exec·관리자 Role은 기본 수집 권한에 포함하지 않는다.

Prometheus 3.5.1의 Kubernetes SD는 kubeconfig 또는 API endpoint와 별도 HTTP client 설정을 지원한다. **SD용 인증과 scrape용 인증은 별도**이므로 SD가 성공해도 kubelet scrape 인증이 자동으로 설정되지 않는다. 클러스터별 API/CA/자격증명과 scrape job을 명시적으로 분리해야 한다. [3.5.1 Kubernetes SD 구현](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/discovery/kubernetes/kubernetes.go)

### API Server Proxy의 두 구간 TLS

검증해야 할 구간은 `CCVM→API Server`, `API Server→kubelet` 두 개다. Kubernetes v1.34.12의 kubelet client 소스는 CA 설정이 없을 때 TLS Insecure를 설정한다. 따라서 Proxy에서 200을 받아도 후단 인증서가 검증됐다고 단정하면 안 된다. 실제 API Server의 `--kubelet-certificate-authority`, preferred address, client certificate/key 설정의 존재와 검증 결과를 비밀정보 없이 확인해야 한다. [v1.34.12 kubelet client 구현 102–117행](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/pkg/kubelet/client/kubelet_client.go)

이는 실제 대상 API Server가 검증을 우회한다는 확정 진단이 아니다. 해당 실행 설정은 미조회다. SAN 누락을 Proxy로 감춰 해결했다고 보고하지 않는다. 이전 진단에서 Node.status의 Hostname도 노드 간 중복이 있었으므로, 단순한 Hostname 우선 변경 역시 검증된 해결책이 아니다.

### Netdive 재사용 범위

| 항목 | 분석 결과 |
|---|---|
| Cluster ID·공개 Endpoint·Node 인벤토리 | 재사용 가치 있음. Mold site 식별자와 Cluster ID를 Target label로 연결 가능 |
| 현재 클러스터 목록 GET | 그대로 무변경 HTTP SD로 사용하기 부적합. 응답 형식도 Prometheus SD 형식이 아님 |
| GET의 부수 효과 | `handleMoldKubernetesClusters()`는 stale 선택이면 selection 기록·관리 kubeconfig 제거·probe 중단을 수행. 목록 생성도 lifecycle event를 기록할 수 있음 |
| 인증정보 공유 | 원문 kubeconfig/API key를 UI·SD endpoint로 내보내지 않음. 공개 인벤토리와 전용 수집 자격증명을 분리 |
| 클러스터 추가/삭제 | 현 코드에 Wall Target writer나 credential issuer 없음. 자동 등록은 구현된 기능이 아님 |
| Netdive 장애 | scrape 경로를 Netdive 응답 프록시에 종속시키지 않아야 함. 독립 native SD 또는 마지막 정상 인벤토리 보존 구조 검토 |

위 GET의 부수 효과를 확인하여 이번 검증 중 해당 인벤토리 API를 호출하지 않았다. 향후 재사용하려면 **상태를 수정하지 않는 공개 인벤토리 snapshot 계약**과 Prometheus 대상 형식으로의 변환 경계가 필요하다. 이는 새로 구현할 제안이며 현재 존재하는 API라고 가정하지 않는다.

8개 이상 클러스터에서 `mold_site_id + cluster_id`를 각 Target에 넣고 Node 이름/Pod UID를 함께 보존해야 한다. 이름·IP·kube-system UID만으로 혼합하지 않는다. 하나의 global external_labels 값으로 여러 클러스터의 로컬 시계열을 구분하려 하지 않는다. Proxy는 모든 주소가 같은 API endpoint이므로 `instance`/Node label까지 분리하지 않으면 서로 다른 Node 시계열이 충돌할 수 있다. 3.5.1 native Node SD에 없는 UID meta label을 임의로 가정하지 말고, 필요하면 검증된 인벤토리에서 보강한다. [3.5.1 Node SD 구현](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/discovery/kubernetes/node.go)

## [E] 직접 수집 방식 비교

| 기준 | A. Node 직접 Scrape | B. API Server Proxy | C. 기존 Prometheus Federation |
|---|---|---|---|
| 현재 실제 도달성 | Node 3대 TCP timeout | API TCP PASS, 인증된 metrics 미검증 | 대상 Prometheus 미설치 정보 |
| 연결 경로 | CCVM→Node:10250 또는 exporter | CCVM→API:6443→Node | CCVM→기존 cluster Prometheus |
| 인증·TLS | 전용 계정, Node CA·SAN·kubelet 인가 | 호출자 인증 + 광범위한 nodes/proxy + 후단 TLS 확인 | 기존 Prometheus 노출 정책·인증·TLS 필요 |
| 추가 설치 | kubelet 기본 경로에는 새 Prometheus 불필요. 상태/OS 지표는 KSM/Node exporter 선택 | kubelet 경로만이면 새 Prometheus 불필요. 추가 exporter 경로는 별도 설계 | 기존 서버가 없다면 클러스터별 서버 신규 설치 필요 |
| 보안 | CCVM 출발지만 허용하는 관리망과 nodes/metrics로 제한 가능하나 실제 구성 미검증 | 중앙에서 nodes/proxy 탈취 시 영향 큼. 기본 권장 경로로 확정 불가 | 클러스터 경계 분리는 가능하지만 서버·자격증명·저장소 관리가 증가 |
| 부하·확장 | API는 주로 discovery, metrics는 Node가 직접 제공 | 모든 metrics가 control plane을 경유 | 중앙에는 선별 시계열만 전송 가능. 클러스터별 수집·보관 비용 추가 |
| 장애 영향 | 특정 Node 장애를 분리 가능. 중앙 Prometheus 장애는 공통 | API 장애가 discovery와 전체 Node metrics에 동시 영향 | 클러스터 서버가 살아 있으면 로컬 수집 유지. 중앙 federation 지연/실패 가능 |
| 8개 이상 운영 | 클러스터별 SD·인증 회전·라벨 관리 필요 | 같은 작업에 proxy 권한·control plane 용량 관리 추가 | 클러스터 수만큼 서버 운영 부담 추가 |
| Wall 호환성 | 현 Prometheus가 필요한 기능 보유. Job 적용·운영 보존 계약 필요 | 엔진 교체 불필요하나 운영·보안 조건 큼 | 표준 지원. 현재 환경에는 대상 없음 |
| 우선순위 | **안전한 직접 경로 확보 후 우선 검증** | **후단 TLS·권한을 확인한 경우에만 대안 검토** | **이미 서버가 있는 클러스터에서 후순위 검토** |

Federation은 다른 Prometheus의 `/federate`에서 `match[]`로 선택한 시계열을 수집하는 방식이다. kubelet이나 Netdive JSON API를 직접 federation할 수 없다. 원본 label 보존 정책도 필요하다. [Prometheus 3.5.1 Federation](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/federation.md)

용량 실측은 수행하지 않았다. 단순한 요청 수 예로 8클러스터×3Node×3경로를 15초마다 수집하면 72 scrape/15초, 평균 4.8요청/초이며 discovery·추가 exporter·재시도는 별도다. 이는 실제 23Node 구성의 수치나 CPU/저장소 벤치마크가 아니다. 본문 크기·샘플 수·활성 시계열·retention·API 부하를 단일 클러스터부터 측정해야 한다.

## [F] 최종 판정

**선택: 4. 현재 증거 부족 — 추가 검증 필요.**

“ABLESTACK CCVM의 기존 Wall Prometheus가 Mold Kubernetes 클러스터의 메트릭을 직접 수집할 수 있는가?”에 대한 현재 답은 **엔진 기능은 갖추고 있으나, 이 대상에 대한 안전한 실제 수집 가능 여부는 아직 입증되지 않았다**이다.

판정 근거:

1. 실제 CCVM에서 API까지 TCP가 도달하며 Prometheus도 같은 네트워크 환경을 사용한다.
2. 실제 Node 3대의 kubelet 직접 TCP 연결은 모두 timeout이므로 현 직접 경로는 사용할 수 없다.
3. API는 올바른 클러스터 CA·대상 인증으로 아직 검증하지 못했다. 시스템 기본 CA 실패를 인증 실패나 인증서 SAN 오류로 확대 해석하지 않았다.
4. API Server Proxy `/metrics*`와 후단 TLS·최소 권한은 미검증이다. 이전 `/configz` 조회 성공만으로 대체할 수 없다.
5. 별도 Exporter 및 클러스터 Prometheus의 성공한 scrape 본문이 없다.

현재 상태를 1번 “직접 Scrape 가능”으로 보고하지 않는다. 2번으로 확정하려면 최소한 하나의 경로에서 정상 TLS와 전용 권한을 사용한 유효 메트릭 응답을 확보하고, 남은 적용 조건을 구체화해야 한다. 지금 증거로 모든 직접 경로가 부적합하다는 3번 판정도 하지 않는다.

## [G] 다음 단계 제안

### 우선순위와 승인 경계

| 우선순위 | 후속 확인·작업 | 통과 조건 | 이번 수행 |
|---|---|---|---|
| P0 | 대상에 맞는 기존 승인된 인증 수단·공개 CA의 현장 확인 | CA/SAN/기간 검증, 인증된 API discovery | 미수행. 관리자 config 복사하지 않음 |
| P0 | CCVM→Node timeout 구간 확인 | CCVM·Mold VR·Node의 기존 route/ACL/listener 조회로 차단 구간 확인 | CCVM route/TCP까지만 수행 |
| P0 | 기존 kubelet serving 인증서와 API→kubelet 설정 확인 | Node별 IP/DNS SAN, CA 및 검증된 양방향 경로 | 이전 SAN 문제 있음. 이번 재발급/변경 안 함 |
| P1 | 한 클러스터에서 직접 endpoint 읽기 시험 | 3대×3경로의 정상 TLS, 기대 권한, 유효 metrics | 미수행 |
| P1 | 직접 경로 불가 시 Proxy 대안 검토 | 두 구간 TLS 검증, nodes/proxy 위험 수용 여부, 실제 본문 확인 | 소스 분석만 수행 |
| P1 | 전용 계정·회전·권한 설계 | 관리자 정보 배제, 클러스터별 격리, 만료 시 안전 실패 | 설계 제안만 |
| P2 | 인벤토리 연계·업데이트 보존·최소 Job 실증 | 기존 50 Target 유지, cluster/node 라벨 분리, 삭제·정지·API 장애 처리 | 미구현 |
| P2 | 필요한 Exporter만 선정 | 객체 상태면 KSM, OS 상세면 Node exporter | 미설치 |

인증정보 발급, 인증서 교체, route/ACL 변경, Exporter/ServiceAccount 생성, Prometheus Job 추가·Reload는 모두 **후속 변경 작업**이다. 각각 구체적인 변경안과 롤백 범위를 준비한 뒤 별도 승인해야 한다. 이번 보고서의 제안은 실행 승인이 아니다.

### 권장 운영 방향

먼저 **기존 중앙 Prometheus + 전용 인증 + 직접 kubelet 수집**을 검증한다. 실제 Node 도달 경로를 안전하게 제공할 수 없다면 Proxy의 권한·TLS·control plane 비용을 평가한다. 두 경로가 모두 적합하지 않을 때에만 클러스터 내부 수집기/기존 Prometheus federation 같은 추가 구성의 범위를 검토한다. NodePort를 일괄 열거나 TLS를 끄는 해결책은 채택하지 않는다.

인벤토리는 Mold/Netdive의 공개 식별 정보를 재사용하고, 수집 자격증명은 별도로 관리하는 편이 적절하다. 적은 첫 실증은 정적 인벤토리로 시작할 수 있고, 자동화가 필요해지면 native Kubernetes SD 또는 side effect 없는 snapshot→file/HTTP SD adapter를 비교한다. 마지막 정상 snapshot은 원자적으로 갱신하고 조회 장애 시 전체 Target을 즉시 비우지 않는다. 삭제·장기 정지·인증 만료는 TTL과 운영 정책으로 구분해야 한다.

Prometheus 3.5.1은 Kubernetes/file/HTTP SD 및 scrape 크기·샘플 제한을 지원한다. file SD도 최초 Job 등록은 설정 적용이 필요하며, 이후 대상 파일 갱신을 감지할 수 있다. 초기 Job 적용과 동적 목록 갱신을 구분하고, sample/body 제한은 실제 본문 측정 후 결정해야 한다. [Prometheus 3.5.1 설정](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/configuration/configuration.md)

한 클러스터 실증의 완료 기준은 단순 HTTP 200이 아니다. 메트릭 본문 파싱, 실제 CPU·메모리 등 샘플 존재, cluster/node 분리, 시간에 따른 샘플 갱신, 전용 계정의 불필요한 접근 거부, 기존 Target 영향 및 API/CCVM 자원 사용량까지 확인해야 한다. 이후에만 8개 이상으로 확대한다. 이번에는 장시간 벤치마크나 기능 구현을 하지 않았다.

## [H] 검증 근거

### 소스·파일 위치

로컬 저장소 기준 경로는 `/Users/hongwookryu/repository/GitHub/stardom3645/` 아래다. 줄 번호는 검증 당시 소스 기준이다.

| 저장소 / 파일 | 핵심 위치·확인 내용 |
|---|---|
| `ablestack-monitor/systemds/vm/prometheus.service` | 10–18행: systemd 직접 실행·경로·포트·보관 인자 |
| `ablestack-monitor/python/config_wall.py` | 222행 ensureScrapeJob, 238행 configYaml, 345행 전체 YAML 쓰기, 589행 promtool 검사, 665–695행 update 및 restart |
| `ablestack-monitor/python/config_netdive.py` | 62–70행 Analyzer 시작·재시작, 95–97행 agent 관리. 조회용 실행 금지 이유 |
| `ablestack-monitor/tools/make-rpms/ablestack-wall.spec` | 35–43행 전체 트리 복사 및 post, 49–53행 파일 속성. 설정 보존 계약 미확인 |
| `ablestack-monitor/systemds/vm/blackbox-exporter.service` | 직접 실행·3005 포트 |
| `ablestack-monitor/exporters/blackbox-exporter/blackbox.yml` | tcp_connect/http_2xx module. 이번 실행 구성도 TLS 우회 false 확인 |
| `ablestack-cockpit-plugin/src/features/card-cloud-cluster-status.js` | 264–294행: cluster.json의 CCVM IP로 config_wall.py update 원격 실행 경로 |
| `ablestack-cloud/plugins/integrations/kubernetes-service/src/main/java/com/cloud/kubernetes/cluster/actionworkers/KubernetesClusterResourceModifierActionWorker.java` | 726–775행 방화벽/API LB, 838–847행 VPC HA LB/단일 control plane 포트포워딩 |
| 같은 디렉터리 `KubernetesClusterActionWorker.java` | 157행: CLUSTER_API_PORT=6443 |
| `skydive/api/server/mold_kubernetes_api.go` | 223–263행 목록 GET 부수 효과, 301–345행 config 저장, 812–860행 Metrics API JSON, 891행 목록/Mold lifecycle, 943행 config 조회, 1175행 per-ID 경로, 1334행 secure write |
| `skydive/api/server/mold_kubernetes_detail_api.go` | 25행 TTL 10분, 59–113행 client 생성·캐시·watch |
| `skydive/topology/probes/k8s/k8s.go` | 422–460행 선택 상태·클러스터별 config 로딩 |
| `skydive/common/mold.go` | 30–43, 76–119행 Mold 인증 설정 저장·조회. 원문 비밀정보 미출력 |
| `skydive/config/config.go` | 205–206행 기본 kubeconfig/selection 경로 |
| `skydive/docs/measurements/kubernetes-metrics-api-diagnosis-2026-11-13.json` | 이전 Metrics API·SAN·시험 설치 롤백 근거. 이번 CCVM 메트릭 성공 증거로 사용하지 않음 |

분석 기준 HEAD: UI `master 3e4c9d4`, Analyzer `codex/kubernetes-metrics-api-diagnosis db254a33`, monitor `c07ac15`. monitor 작업 트리에는 미커밋 변경이 있으므로 커밋만으로 분석 파일 전체를 식별할 수 없다. 위 분석은 현재 작업 트리 기준이며, 핵심 `config_wall.py`는 명시한 SHA-256으로 실제 CCVM 설치본과 일치했다. 이번 작업에서 monitor 파일을 수정하지 않았다.

master 병합·빌드·배포를 하지 않았고 기존 UI dist 3개 파일의 SHA-256이 사전 기록과 동일함을 확인했다. 코드 변경이 없는 보고서 작업이므로 TypeScript/production build/기능 테스트는 실행하지 않았다. 네트워크 실측과 소스 분석을 테스트 성공으로 대신 표시하지 않는다.

### 실행한 주요 조회 명령·비밀정보 제거 결과

Cockpit은 `ablecube31-3`의 터미널이었다. 그 터미널에서 아래 SSH로 CCVM에 들어간 후 `hostname=ccvm`을 확인하여 네트워크 시험의 출발지를 확정했다. 로컬 Mac에서 동일 계정으로 시도한 SSH는 인증 거부였으며, 이 실패를 CCVM 네트워크 실패로 분류하지 않았다.

```sh
ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=5 root@10.10.31.10
hostname
systemctl show prometheus --property=MainPID,FragmentPath,ActiveState,SubState,User,ExecStart,ExecReload --no-pager
```

아래 항목은 CCVM에서 Python `subprocess.run`/파일 읽기/socket으로 조회했다. 파이썬은 `python3 -B -`로 실행하여 원격 스크립트 파일을 만들지 않았다.

```text
/proc/2491742/exe                 → …/prometheus/prometheus
/proc/2491742/cgroup              → /system.slice/prometheus.service
/proc/<shell>/ns/net              → net:[4026531840]
/proc/2491742/ns/net              → net:[4026531840]
/proc/1073091/ns/net              → net:[4026531840] (blackbox)
/proc/1072396/ns/net              → net:[4026531840] (netdive)
ip route get 10.10.31.142         → on-link, src 10.10.31.10
ip route get 10.1.1.104           → via 10.10.0.1, src 10.10.31.10
ip route get 10.1.1.34            → via 10.10.0.1, src 10.10.31.10
ip route get 10.1.1.177           → via 10.10.0.1, src 10.10.31.10
…/prometheus/promtool --version   → 3.5.1
rpm -qf …/prometheus/prometheus   → not owned by any package
```

TCP/TLS 검사 핵심 코드는 다음과 같다. 연결 제한 3초이며 명시적 대상 4개만 검사했다. 포트 스캔·설정 변경은 없다.

```python
socket.create_connection((ip, port), timeout=3)
# API CA 검증: 클러스터 CA가 없는 시스템 기본 신뢰로만 시도
ssl.create_default_context().wrap_socket(
    socket.create_connection(("10.10.31.142", 6443), timeout=3),
    server_hostname="10.10.31.142",
)
```

Prometheus 조회 API는 로컬 Mac과 마지막 CCVM localhost 조회를 구분했다. buildinfo/runtimeinfo/targets는 CCVM의 `http://127.0.0.1:3001`로도 재확인했다. config/flags는 `http://10.10.31.10:3001` 조회 후 allowlist 필드만 출력했다.

```text
GET /api/v1/status/buildinfo   → 3.5.1 / revision 위 표
GET /api/v1/status/flags       → config.file, storage, listen, lifecycle/admin 플래그만 확인
GET /api/v1/status/runtimeinfo → startTime/lastConfigTime/reloadConfigSuccess
GET /api/v1/status/config      → Job 이름·개수·SD/auth/TLS 설정 유무만 출력
GET /api/v1/targets            → 50 active / 50 scrape up (전후 동일)
```

기존 Blackbox 서비스에 보낸 읽기 probe는 다음 요청 형태였다. Node 시험에는 `X-Prometheus-Scrape-Timeout-Seconds: 5`로 제한했고 각 약 4.5초에서 timeout을 반환했다.

```text
GET http://10.10.31.10:3005/probe?module=tcp_connect&target=10.10.31.142:6443
GET http://10.10.31.10:3005/probe?module=tcp_connect&target=10.1.1.104:10250
GET http://10.10.31.10:3005/probe?module=tcp_connect&target=10.1.1.34:10250
GET http://10.10.31.10:3005/probe?module=tcp_connect&target=10.1.1.177:10250
GET /probe?module=http_2xx&target=https://10.10.31.142:6443/version
  → 시스템 기본 CA로 x509 unknown authority, HTTP 상태 미도달
```

현재 설정/관리 스크립트 파일의 조회 SHA-256:

```text
config_wall.py:
257f6093fb545614af19d80b96e026aa59af1ee0134446f80186996a3c359d58
prometheus.yml:
3965dbfbe585a15023775135c53383af2b7feb8cdeb88880eb6960f135289e45
```

config_wall.py는 로컬 분석본과 동일했다. YAML 해시는 조회 시점 식별용이며, 작업 전후 YAML 해시 비교를 수행했다고 주장하지 않는다. 프로세스·reload 시각·Target 수는 전후 조회로 확인했다.

### 미실행 후속 조회와 결과 해석

아래는 **승인된 현장 인증 수단을 갖춘 뒤** 실행할 수 있는 조회 예시다. 현재 CCVM에는 대상용 승인된 kubectl/auth 구성이 없으므로 실행하지 않았다. 관리자 config 복사, 토큰 생성, 패키지 설치 명령은 포함하지 않는다. 모든 결과를 다시 CCVM 출발지 결과와 구분해야 한다.

```sh
# CCVM: 이미 설치·승인된 CLI 및 현장 전용 읽기 인증 구성이 있을 때만
kubectl --context=<approved-target-read-context> get --raw=/version
kubectl --context=<approved-target-read-context> get nodes -o wide
kubectl --context=<approved-target-read-context> get --raw=/api/v1/nodes/<node>/proxy/metrics
kubectl --context=<approved-target-read-context> get --raw=/api/v1/nodes/<node>/proxy/metrics/cadvisor
kubectl --context=<approved-target-read-context> get --raw=/api/v1/nodes/<node>/proxy/metrics/resource
```

Proxy 결과가 200이어도 API→kubelet TLS 검증 설정을 별도로 확인해야 한다. Node 직접 endpoint 시험은 승인된 CA/인증을 **기존 위치에서** 사용하고 각 본문의 형식과 실제 샘플을 검사한다. Node/Pod discovery, exporter 설치 여부 조회도 같은 인증 경계에서 수행한다. 권한 확인을 위해 SelfSubjectAccessReview를 생성하는 `kubectl auth can-i`는 이번에 사용하지 않았다.

결과 해석: `refused`는 TCP 거절, `timeout`은 응답 제한 초과, `no route`는 경로/도달 오류, TLS 오류는 HTTP 이전 검증 실패다. TLS 통과 후 401은 인증, 403은 권한, 404는 요청 경로·리소스 미제공을 우선 확인한다. 200은 응답 형식·비어 있지 않은 샘플·갱신 여부를 확인한 뒤에만 수집 성공으로 판정한다.

---

## 1.5단계 추가 검증 — API TLS 및 Node Proxy

검증일: 2026-11-13. 위 1단계 본문과 당시 판정을 보존하고, 이번에 확인한 사실을 추가한다. 기존 보고서는 지정 경로에 있었고 Prometheus 실행 환경도 1단계와 일치했다.

**후속 실측을 반영한 현재 판정: 2. 기술적으로 가능하지만 권한 문제로 비권장.** 초기 1.5단계의 접속 제한으로 인한 4번 판정 이후, 사용자가 제공한 로컬 SSH 키로 Control Plane 접속을 확보했다. 기존 관리자 kubeconfig를 제자리에서 사용한 Proxy GET 9건은 모두 HTTP 200과 Prometheus 텍스트 메트릭을 반환했다. 그러나 표준 nodes/proxy의 과도한 권한과 실제 API Server의 후단 kubelet CA 미설정 문제가 확인됐다. **CCVM의 인증된 Proxy GET 및 실제 중앙 Prometheus scrape는 계속 미검증**이다. 기술적 성공 범위와 운영 보안 적합성을 구분한다.

### [A] TLS 검증

#### 실제 대상과 검증 방법

- Mold Cluster ID: `6762b478-6a75-4e4f-b256-13975da0c738`
- 클러스터: `k8-kernel-update-test`
- Mold `getKubernetesClusterConfig` 응답의 server: `https://10.10.31.142:6443`
- 해당 kubeconfig: CA 내장, `insecure-skip-tls-verify` 사용하지 않음.
- 현재 CCVM에 저장된 Netdive config 2개는 계속 `10.10.31.101`용이었다. 대상과 다른 config를 사용하지 않았다.

실제 `/usr/share/ablestack/ablestack-netdive/netdive.yml`의 topology config 경로도 `kubeconfigs/selected.kubeconfig`, selection 경로도 같은 디렉터리의 `selected-cluster.json`으로 확인했다. CCVM의 `/root/.kube/config`, `/etc/kubernetes/admin.conf`는 존재하지 않았다. 다른 경로에 대상 인증정보가 있다고 추정하지 않았다.

기존에 로그인된 Mold UI 세션으로 Netdive와 동일한 Mold 조회 API를 호출했다. 브라우저 내부에서 응답을 처리하여 **공개 CA와 server/TLS 설정만** 분리했다. 관리자 인증서·비밀키·Token·kubeconfig 원문은 브라우저 밖으로 반환하거나 파일에 저장하지 않았다. 공개 CA만 CCVM Python 프로세스 메모리에 전달했다. 이는 관리자 인증정보를 CCVM이나 Prometheus로 복사한 것이 아니다.

CCVM에서 `ssl.create_default_context(cadata=공개_CA)`와 IP `server_hostname=10.10.31.142`로 검증했다. 체인·기간·주소 검증을 활성화한 상태였고, 인증서를 검증하기 전 가져오기 위해 검증을 끄는 작업도 하지 않았다.

| 검사 | 출발지 | 결과 | 실제 근거 |
|---|---|---|---|
| A. OS 기본 CA | CCVM | **FAIL** | `unable to get local issuer certificate` 재현 |
| B. 대상 kubeconfig CA | CCVM `10.10.31.10` | **PASS** | TLS handshake와 인증서 검증 성공 |
| C. 접속 IP와 SAN | CCVM | **PASS** | leaf SAN에 `10.10.31.142`, SSL IP 검증 성공 |
| 인증서 기간 | CCVM 검증기 | **PASS** | 검증일이 leaf·CA 유효기간 안에 있음 |
| 인증서 체인 | CCVM 검증기 | **PASS** | 대상 CA를 신뢰 anchor로 사용한 정상 handshake. OS 전역 trust store 변경 없음 |
| HTTP `/version` | CCVM, 위 CA 사용, 자격증명 없음 | **200** | JSON의 `gitVersion=v1.34.12` |
| HTTP `/api/v1/nodes` | CCVM, 위 CA 사용, 자격증명 없음 | **403** | Kubernetes Status/Forbidden, `system:anonymous`의 nodes list 거부 |

인증서 공개 메타데이터:

| 항목 | 확인 값 |
|---|---|
| API leaf Subject / Issuer | `CN=kube-apiserver` / `CN=kubernetes` |
| leaf 유효기간 (UTC) | `2026-11-06 06:19:28` ～ `2027-11-06 06:24:28` |
| leaf DNS SAN | `k8-kernel-update-test-control-1a1af86a07e`, `kubernetes`, `kubernetes.default`, `kubernetes.default.svc`, `kubernetes.default.svc.cluster.local` |
| leaf IP SAN | `10.96.0.1`, `10.1.1.104`, **`10.10.31.142`** |
| leaf SHA-256 | `7bc729aaacd391ad0300592f05eda6dd196139ce04f592883585e796f2806c79` |
| CA Subject / Issuer | `CN=kubernetes` / `CN=kubernetes` |
| CA 유효기간 (UTC) | `2026-11-06 06:19:28` ～ `2036-11-03 06:24:28` |
| CA SHA-256 | `3d993f4187dd4af9065b98bec3875ef442c0d28b58b29434cc17fcc759414d12` |

**확인된 원인:** 기본 CA 저장소에서 Kubernetes 자체 CA를 신뢰하지 않아 발생한 실패다. 이번 API 접속 주소에서는 SAN 불일치·만료·대상 CA 기반 체인 검증 실패가 없었다. 이 검사에서 API 인증서를 교체할 근거는 발견되지 않았으며, 다른 클러스터나 향후 인증서 갱신까지 검증한 결과는 아니다.

Netdive 소스의 `getMoldKubernetesConfig()` → `RESTConfigFromKubeConfig()` 및 topology `NewConfig()`는 client-go의 kubeconfig CA·server 설정을 사용하며, 이번 분석 경로에서 TLS 우회를 강제하는 별도 설정은 확인되지 않았다. 실제 대상의 Mold kubeconfig도 우회 설정이 없었다. 다만 topology loader에는 명시적 config 실패 시 기본 로딩 규칙을 다시 시도하는 기존 동작이 있어, 장애 진단에서는 파일명뿐 아니라 실제 context/server까지 확인해야 한다. 이번 실제 파일의 server는 위와 같이 구분했다.

**API 서버 인증서와 kubelet serving 인증서는 별개다.** 이번 API TLS PASS는 이전 kubelet IP SAN 문제를 해결하거나 재검증한 결과가 아니다.

후속 Control Plane 조회에서 `/etc/kubernetes/pki/ca.crt`의 SHA-256이 위 Mold kubeconfig CA와 동일함을 확인했다. 관리자 kubeconfig의 server도 `https://10.10.31.142:6443`이며 insecure 설정은 없었다. kubelet의 별도 후단 TLS 검증 결과는 아래 [C]에 기록한다.

### [B] Proxy 접근성

#### Control Plane 접근 상태

현재 인증된 Cockpit 터미널의 셸은 CCVM이었다. `hostname=ccvm`을 확인했다. CCVM에서 `10.1.1.104:22`로 기존 SSH 인증을 시도했지만 TCP timeout이었다.

Mold의 기존 조회 API `listPublicIpAddresses` 및 `listPortForwardingRules`로 다음 **기존** 전달 규칙을 확인했다. 규칙을 생성·변경하지 않았다.

```text
10.10.31.142:2222 → Control Plane VM SSH :22
VM: k8-kernel-update-test-control-1a1af86a07e
state: Active, protocol: tcp
```

처음에는 CCVM에 신뢰할 ED25519 host key가 없어 SSH가 중단됐다. 이후 사용자가 제공한 **Mac의 기존 SSH 키 파일**을 복사 없이 사용했다. Mac에는 해당 주소의 기존 신뢰 host key가 등록돼 있어 `StrictHostKeyChecking=yes`, `UpdateHostKeys=no`를 유지한 채 `cloud@10.10.31.142:2222`로 접속에 성공했다. agent forwarding·포트포워딩은 사용하지 않았다. SSH 키 파일 권한은 원래 0600이었고 변경하지 않았다.

실제 원격 hostname은 `k8-kernel-update-test-control-1a1af86a07e`, 로그인 계정은 `cloud`였다. `/opt/bin/kubectl`과 `/etc/kubernetes/admin.conf`를 확인하고 `sudo -n`으로 해당 노드 안에서만 사용했다. 관리자 kubeconfig나 Kubernetes 인증정보를 Mac·CCVM·Prometheus로 복사하지 않았다. `cloud`는 Mold 소스의 기본 계정이며 이번 실제 로그인으로도 확인됐다.

현재 Node 이름은 kubectl의 `/api/v1/nodes` GET 결과에서 읽었다. discovery cache 생성을 피하기 위해 raw API 조회를 사용했으며, Mold VM 이름으로 대체하지 않았다. Kubernetes 버전은 실제 API에서 `v1.34.12`였다.

| 실제 Node 이름 | InternalIP | Ready | kubelet port |
|---|---|---|---:|
| `k8-kernel-update-test-control-1a1af86a07e` | `10.1.1.104` | True | 10250 |
| `k8-kernel-update-test-node-1a1af86c8ec` | `10.1.1.34` | True | 10250 |
| `k8-kernel-update-test-node-1a1af86ee74` | `10.1.1.177` | True | 10250 |

| 실행 위치 / Node | `/proxy/metrics` | `/proxy/metrics/cadvisor` | `/proxy/metrics/resource` | 의미 |
|---|---|---|---|---|
| Control Plane / `10.1.1.104` | **200 / 텍스트 PASS** | **200 / 텍스트 PASS** | **200 / 텍스트 PASS** | 기존 관리자 인증. 후단 TLS 보안 적합 PASS를 뜻하지 않음 |
| Control Plane / `10.1.1.34` | **200 / 텍스트 PASS** | **200 / 텍스트 PASS** | **200 / 텍스트 PASS** | 위와 동일 |
| Control Plane / `10.1.1.177` | **200 / 텍스트 PASS** | **200 / 텍스트 PASS** | **200 / 텍스트 PASS** | 위와 동일 |
| CCVM / 위 Node 3대 | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | 대상 관리자 인증을 복사하지 않았고 전용 인증도 없음 |

CCVM의 `/api/v1/nodes` 403은 **익명 요청 거부**다. 정상 kubeconfig 사용자의 인증·인가 실패나 Node Proxy의 403으로 잘못 기록하지 않는다. `/version` 200 역시 메트릭 응답이 아니다. Control Plane의 Proxy GET 성공은 API Server→각 kubelet의 통신 가능성을 보여주지만, CCVM 관리자 인증이나 후단 TLS 검증 성공을 증명하지 않는다.

#### 실제 응답 요약

각 GET의 stdout은 Control Plane 프로세스 메모리에서만 처리하고 요약만 반환했다. HTTP 상태는 kubectl의 진단 stderr를 메모리에서 필터링하여 숫자만 추출했다. 인증 헤더·진단 로그 원문·전체 메트릭은 출력하거나 파일에 저장하지 않았다.

| Node IP | 경로 | HTTP | 서로 다른 metric name 수 | 샘플 행 수 | 응답 크기 (byte) |
|---|---|---:|---:|---:|---:|
| `10.1.1.104` | `/metrics` | 200 | 332 | 1,871 | 232,345 |
| `10.1.1.104` | `/metrics/cadvisor` | 200 | 78 | 2,615 | 990,335 |
| `10.1.1.104` | `/metrics/resource` | 200 | 12 | 92 | 13,977 |
| `10.1.1.34` | `/metrics` | 200 | 335 | 2,058 | 259,758 |
| `10.1.1.34` | `/metrics/cadvisor` | 200 | 74 | 683 | 189,666 |
| `10.1.1.34` | `/metrics/resource` | 200 | 12 | 20 | 3,787 |
| `10.1.1.177` | `/metrics` | 200 | 325 | 1,611 | 200,925 |
| `10.1.1.177` | `/metrics/cadvisor` | 200 | 74 | 698 | 193,875 |
| `10.1.1.177` | `/metrics/resource` | 200 | 12 | 20 | 3,788 |

모두 `# TYPE`와 숫자 샘플 행을 포함하는 Prometheus 텍스트였다. 개수는 해당 응답에서 정규표현식으로 식별한 name·샘플 행 기준이며, histogram의 bucket/sum/count를 하나의 family로 합친 수가 아니다. 실제 Prometheus ingest 또는 promtool 전체 파싱 검사는 이번에 실행하지 않았다. 9건 합계 2,088,456 byte, 9,668개 샘플 행이며, 한 시점의 관측값으로 장기 부하나 클러스터 전체 고유 시계열 수를 뜻하지 않는다.

| 경로 | 실제 확인한 대표 metric name |
|---|---|
| `/metrics` | `kubelet_running_pods`, `kubelet_running_containers`, `process_cpu_seconds_total` |
| `/metrics/cadvisor` | `container_cpu_usage_seconds_total`, `container_memory_working_set_bytes`, `container_network_receive_bytes_total`, `container_fs_usage_bytes` |
| `/metrics/resource` | `container_cpu_usage_seconds_total`, `container_memory_working_set_bytes`, `node_cpu_usage_seconds_total`, `node_memory_working_set_bytes`, `pod_cpu_usage_seconds_total` |

일부 수치 샘플은 다음과 같다. label을 제거한 첫 샘플이므로 특정 Pod 값·클러스터 합계·현재 CPU 사용률로 해석하지 않는다. CPU seconds와 network bytes는 누적값이다.

```text
/metrics:          process_cpu_seconds_total 6984.65
/metrics/cadvisor: container_network_receive_bytes_total 6.1425277e+07
/metrics/resource: node_cpu_usage_seconds_total 97963.294906
```

#### 실행한 GET 범위

아래 조회를 Control Plane 안에서 기존 관리자 config로 수행했다. 세 메트릭 경로를 실제 Node 3대에 대해 각각 조회했다. config view 원문과 verbose HTTP 헤더는 출력하지 않았다.

```sh
/opt/bin/kubectl --kubeconfig=/etc/kubernetes/admin.conf --request-timeout=5s get --raw=/api/v1/nodes
/opt/bin/kubectl --kubeconfig=/etc/kubernetes/admin.conf --request-timeout=5s get --raw=/api/v1/nodes/<실제_Node_이름>/proxy/metrics
/opt/bin/kubectl --kubeconfig=/etc/kubernetes/admin.conf --request-timeout=5s get --raw=/api/v1/nodes/<실제_Node_이름>/proxy/metrics/cadvisor
/opt/bin/kubectl --kubeconfig=/etc/kubernetes/admin.conf --request-timeout=5s get --raw=/api/v1/nodes/<실제_Node_이름>/proxy/metrics/resource
```

실제 실행에서는 위 GET을 Python subprocess로 감싸 stdout을 메모리에서 요약하고, HTTP 상태 추출용 `--v=6`의 stderr도 필터링했다. 원문 진단 출력은 반환하지 않았다. 이 내부 성공과 CCVM 성공은 별도 표로 유지한다.

### [C] 인증 및 보안

| 권한 | 실제 쓰임 | 이번 권한 실증 |
|---|---|---|
| `nodes`: get/list/watch | Kubernetes API 기반 Node 조회·native SD 동기화 | **관리자 list 성공**, CCVM 익명 list 403. 개별 get/watch·전용 계정 미검증 |
| `nodes/metrics`: get | **kubelet 직접** `/metrics*`의 Webhook 인가 | 미검증. API Server node proxy 진입 권한을 대체하지 못함 |
| `nodes/proxy`: get | API Server `/api/v1/nodes/{name}/proxy/...`의 호출자 인가 | **관리자 메트릭 GET 9건 성공**, 전용 계정 미검증 |

v1.34.12 request-info는 `/nodes/{name}/proxy/metrics`를 resource `nodes`, subresource `proxy`, verb `get`으로 분류한다. 뒤의 `/metrics`라는 문자열로 `nodes/metrics` 권한으로 바뀌지 않는다. [Kubernetes v1.34.12 request-info](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/staging/src/k8s.io/apiserver/pkg/endpoints/request/requestinfo.go)

기본 RBAC의 `nodes/proxy` get만으로 suffix를 `/metrics*`에 제한할 수 없다. 리소스 이름을 제한하더라도 허용된 Node의 다른 Proxy API 위험은 남는다. 해당 권한은 WebSocket GET 기반 컨테이너 실행 API까지 허용할 수 있어, Prometheus용 단순 읽기 계정으로 보기 어렵다. 실제 명령 실행이나 권한 확대를 시험하지 않았다. [Kubelet 권한 경고](https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/)

| 구분 | 이번 판단 |
|---|---|
| A. 관리자 권한으로 기술적 조회 가능 | **Control Plane에서 검증됨.** 기존 관리자 인증 GET 9건 성공. CCVM·운영 전용 계정 검증을 대신하지 않음 |
| B. 전용 최소 권한으로 안전한 조회 | **미검증.** ServiceAccount 생성·RBAC 변경·인증정보 발급 없음 |
| C. 과도한 권한으로 운영 부적합 | 표준 nodes/proxy 직접 부여는 비권장. 실제 후단 TLS 신뢰 문제도 있어 현재 상태를 안전한 운영 수집안으로 승인할 수 없음 |

#### 실제 후단 TLS 설정과 추가 실패 확인

실행 중인 `kube-apiserver` PID `2527`의 `/proc/.../cmdline`에서 다음 필드만 필터링했다. 비밀키 내용이나 전체 프로세스 인자는 출력하지 않았다.

```text
--kubelet-certificate-authority: 없음
--kubelet-client-certificate: 설정 존재
--kubelet-client-key: 설정 존재
--kubelet-preferred-address-types: InternalIP,ExternalIP,Hostname
```

v1.34.12 기본 Node Proxy transport는 이 kubelet client 설정을 사용하고, CA가 없으면 `TLS.Insecure=true`로 설정된다. **현재 실행 인자와 해당 버전 소스를 함께 보면 후단 kubelet 인증서 검증을 생략하는 기존 경로로 판단된다.** 정상적인 API GET으로 메트릭이 반환됐어도 end-to-end TLS 보안 성공이 아니다. 이번 검증에서 이 설정을 만들거나 TLS 우회 옵션을 추가한 것이 아니다. [Node transport 선택](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/pkg/registry/core/node/strategy.go), [Kubelet client TLS 102–117행](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/pkg/kubelet/client/kubelet_client.go)

Control Plane에서 기존 `/etc/kubernetes/pki/ca.crt`를 사용해 Node InternalIP:10250으로 **검증을 유지한** TLS 연결도 별도로 시도했다.

| 목적지 | 엄격한 TLS 결과 | 오류 |
|---|---|---|
| `10.1.1.104:10250` | FAIL | verify code 19, `self-signed certificate in certificate chain` |
| `10.1.1.34:10250` | FAIL | 동일 |
| `10.1.1.177:10250` | FAIL | 동일 |

이 결과는 Kubernetes API CA를 신뢰했을 때 세 kubelet의 인증서 체인이 신뢰되지 않음을 확인한 것이다. 적절한 별도 kubelet CA 구성 가능성까지 부정하지 않으며, 모든 가능한 CA에서 실패한다고 확대 해석하지 않는다.

Control Plane의 기존 공개 인증서 파일 `/var/lib/kubelet/pki/kubelet.crt`는 Issuer `k8-kernel-update-test-control-1a1af86a07e-ca@1793946269`, Subject `k8-kernel-update-test-control-1a1af86a07e@1793946269`이며, SAN에는 해당 Node DNS 이름만 있고 IP는 없었다. 유효기간은 `2026-11-06 05:24:29Z`～`2027-11-06 05:24:29Z`였다. 이것은 **Control Plane 디스크 파일의 메타데이터**이며, 검증을 끈 연결로 live 인증서를 가져온 결과가 아니다. 다른 두 Node의 인증서 SAN을 이번에 다시 읽었다고 주장하지 않는다.

따라서 `--kubelet-certificate-authority`만 무작정 추가하면 현재 인증서 체인·주소 문제로 Proxy를 끊을 수 있다. 먼저 Node별 serving CA·체인·IP/DNS SAN을 검증하고 적용·롤백을 설계해야 한다. 실제 Node.status Hostname도 control plane과 worker 1이 `ablecube31-3`으로 중복이고 worker 2는 `ablecube31-1`이었다. 임의로 Hostname 우선으로 바꾸는 방식은 인증·식별 정확성을 보장하지 않는다.

Control Plane kubelet config는 `anonymous.enabled=false`, `authentication.webhook.enabled=true`, `authorization.mode=Webhook`이었다. 이는 직접 수집의 전용 권한 설계에 참고할 실제 설정이지만, `nodes/metrics` 전용 계정의 성공 실증은 아니다. worker의 동일 설정을 추정하지 않는다.

RBAC 수정, 신규 ServiceAccount/TokenRequest/SelfSubjectAccessReview, Secret 조회, Kubernetes exec API, 클라이언트 TLS 검증 우회, 인증서 교체는 수행하지 않았다. 관리자 계정의 높은 권한을 Prometheus에 그대로 부여하는 안은 채택하지 않는다.

### [D] Wall Prometheus 지원 여부

실제 Wall 버전은 계속 **3.5.1**이다. 아래는 해당 버전 소스의 지원 여부이며 운영 설정을 적용하거나 scrape에 성공한 결과가 아니다.

| 기능 | 3.5.1 지원 및 조건 |
|---|---|
| `kubernetes_sd_configs`, `role: node` | 지원. Node API list/watch로 Node당 Target을 발견 |
| `kubeconfig_file` | SD에서 지원. 같은 SD 항목의 `api_server`나 custom HTTP client 설정과 함께 사용할 수 없음 |
| SD 인증 | 전용 kubeconfig 또는 명시적 API endpoint+전용 HTTP 인증/TLS 선택 |
| Scrape 인증 | SD kubeconfig가 scrape client에 자동 적용되지 않음. Job HTTP 인증·CA를 별도로 지정해야 함 |
| Node 직접 경로 | native SD의 Node address/kubelet port를 사용. 현 CCVM→10250 timeout 문제는 그대로 남음 |
| API Proxy 경로 | `__address__`를 API endpoint로, `__metrics_path__`를 Node 이름을 포함한 Proxy 경로로 relabel하는 구성 가능 |
| 고유 label | `mold_site_id`, `cluster_id`, Node 이름을 Target에 보존. IP/이름만으로 여러 클러스터를 통합하지 않음 |
| `instance` | native Node SD는 기본으로 Node 이름을 설정. API 주소로 바꾸면서 이 구분을 덮어쓰지 않아야 함 |
| 자동 추가/제거 | 접근·권한이 검증된 각 클러스터의 Node SD 이벤트로 가능. 전체 클러스터의 추가/삭제 Job 관리는 별도 인벤토리 계약 필요 |

SD config의 상호 배타 조건은 [3.5.1 Kubernetes SD 소스](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/discovery/kubernetes/kubernetes.go), native Node의 address/instance 및 삭제 처리는 [3.5.1 Node SD 소스](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/discovery/kubernetes/node.go)에서 확인했다.

개념적인 Proxy Target 변환은 다음과 같다. **미적용 설계**이며 인증정보나 운영 YAML을 생성하지 않았다.

| 값 | 의미 |
|---|---|
| `__scheme__ = https` | CCVM→API CA/SAN 검증 유지 |
| `__address__ = 10.10.31.142:6443` | Node InternalIP 직접 접속과 구분 |
| `__metrics_path__ = /api/v1/nodes/<node>/proxy/metrics…` | `__meta_kubernetes_node_name`으로 Node별 경로 구성 |
| `instance` / `node` | 실제 Node 이름 유지 |
| `cluster_id` | `6762b478-6a75-4e4f-b256-13975da0c738` |

하나의 Node Target을 relabel만으로 3개 endpoint Target으로 복제할 수는 없다. 세 경로가 모두 필요하면 경로별 Job 또는 endpoint별 인벤토리를 설계하고 수집 중복·부하를 평가해야 한다. 개별 Job의 CA·자격증명은 해당 클러스터 전용으로 분리한다. Node 발견 성공, 인증 성공, 유효 metrics scrape 성공을 각각 기록해야 한다. [3.5.1 scrape·relabel 설정](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/configuration/configuration.md)

### [E] 최종 판정

**2. 기술적으로 가능하지만 권한 문제로 비권장.** 여기에 실제 후단 TLS 신뢰 문제도 추가로 확인됐다.

기술적 성공은 **Control Plane 내부에서 기존 관리자 인증으로 Node 3대×3경로를 조회한 범위**다. CCVM→API의 CA/SAN 검증도 별도 성공했지만, CCVM의 인증된 Proxy 조회나 Wall Prometheus scrape까지 성공한 것은 아니다.

1번을 선택하지 않은 이유는 `nodes/proxy get`의 과도한 범위, 실행 API Server의 kubelet CA 미설정 및 엄격한 kubelet TLS 검사 3건 실패다. API 공개 인증서의 CA를 올바르게 지정하는 일만으로 이 위험이 해결되지 않는다. 관리자 kubeconfig를 Prometheus에 복사하는 방식도 채택하지 않는다.

중앙 Prometheus 재사용 방향은 유지하되, **현재 Proxy 설정 그대로 운영 수집을 적용하는 것은 비권장**이다. CCVM 인증·전용 계정·실제 scrape·부하 검증은 남은 별도 실증 항목이다.

### [F] 다음 단계

1. **P0 — 후단 TLS 적용안 설계:** 관리자 GET과 현재 실행 설정 확인은 완료했다. Node별 serving CA·체인·IP/DNS SAN을 먼저 정리하고, kubelet CA 설정을 포함한 검증 가능한 변경·롤백 계획을 만든다. 인증서나 API Server 설정을 이번에 수정하지 않는다.
2. **우선 대안:** 중앙 Prometheus를 유지하면서 CCVM 관리 출발지에 한정된 Node 경로와 정상 serving CA/SAN을 확보하고 `nodes/metrics` 전용 권한으로 직접 수집하는 방식을 비교한다. nodes/proxy 범위를 모니터링 계정에 주지 않는 장점이 있다. 현재 CCVM→Node timeout 해결과 실제 네트워크·인증서 변경은 별도 승인 범위다.
3. **Proxy가 필요한 경우:** 경로 allowlist로 메트릭 GET만 노출하는 별도 경계의 필요성을 검토할 수 있으나, 상위 자격증명에 남는 nodes/proxy 권한·감사·회전·운영 비용을 포함해야 한다. 그러한 게이트웨이가 현재 있다고 가정하거나 이번에 구현하지 않는다.
4. **격리 scrape 시험:** 위 인증·보안 조건이 확보된 뒤 동일 3.5.1의 별도 시험 인스턴스에서 전용 자격증명으로 검증한다. 운영 `/nfs/prometheus`·설정·Listen 포트를 공유하지 않고 단일 클러스터·단일 경로부터 비교한다. 설치/실행/포트 선정과 인증 발급은 현재 수행하지 않았으며 구체적인 시험안을 만든 뒤 승인할 작업이다.
5. **확대 조건:** 본문 파싱·실제 metric sample·시계열 갱신·Node/Cluster label 분리·인증 만료·Node 추가/삭제·API 실패·샘플 수·본문 크기·CPU/API 부하를 확인한 뒤 범위를 넓힌다. CA를 넣었다는 사실만으로 scrape 성공을 선언하지 않는다.

추가 구성요소의 역할은 다음처럼 분리한다. 아래 경로의 기술적 역할과 이번 실측 성공 여부는 별개다.

| 구성요소 / 경로 | 제공 범위 | 이번 수집 성공 | 후속 최소 조건 |
|---|---|---|---|
| 기존 kubelet `/metrics` | kubelet 동작·프로세스 등 제공 메트릭 | **Control Plane Proxy 3/3 성공**, CCVM NOT VERIFIED | 검증된 직접 경로 또는 안전성 검토된 Proxy, TLS·인가 |
| 기존 kubelet `/metrics/cadvisor` | 실제 응답에서 컨테이너 CPU·메모리·네트워크·파일시스템 지표 확인 | **Control Plane Proxy 3/3 성공**, CCVM NOT VERIFIED | 위와 동일. 별도 standalone cAdvisor 설치 없이 기존 경로 응답 확인 |
| 기존 kubelet `/metrics/resource` | Node/Pod/컨테이너 리소스 사용량 | **Control Plane Proxy 3/3 성공**, CCVM NOT VERIFIED | 위와 동일 |
| kube-state-metrics | Kubernetes 객체 상태 시계열 | 현재 K8s 리소스에서 해당 이름/이미지 미발견 | 필요 객체 get/list/watch 전용 exporter 권한, 중앙 접근 가능한 제한된 endpoint |
| node-exporter | Kubernetes VM OS 상세 지표 | 현재 K8s 리소스에서 해당 이름/이미지 미발견. Node OS 서비스는 미조회 | Node별 exporter, 필요한 OS 접근, CCVM에서 제한된 endpoint 접근·인증 |
| metrics-server | Metrics API·kubectl top·현 Netdive 사용량 API | 현재 APIService NotFound, 해당 Pod/Deployment 미발견 | kubelet TLS/통신과 aggregation 인증·권한. 중앙 Prometheus raw scrape의 필수 전제는 아님 |

설치 확인은 인증된 GET으로 Pods 15개, Deployments 4개, DaemonSets 2개의 이름·container image를 검사했다. `metrics-server`, `kube-state-metrics`, `node-exporter`, `prometheus`에 해당하는 이름/이미지는 없었다. 임의 이름·이미지나 Node OS의 별도 바이너리까지 전수 확인한 결과는 아니다. `v1beta1.metrics.k8s.io` APIService는 현재도 NotFound였다. 기존 kubelet 경로의 기술적 응답을 확인했으므로 **메트릭 제공을 위해 클러스터마다 Prometheus Server를 먼저 설치할 필요는 없다.** 안전한 중앙 수집의 네트워크·인증·TLS 조건은 별도로 남는다. 이번에는 어떠한 구성요소도 설치하지 않았다.

### 1.5단계 근거 및 변경 없음 확인

- CCVM hostname `ccvm`, TLS source IP `10.10.31.10` 실측. Control Plane 내부 성공으로 대체하지 않았다.
- 공개 CA는 Mold의 기존 로그인 세션에서 대상 ID로 조회한 kubeconfig의 CA만 사용했다. 저장된 CCVM 다른 클러스터 config는 인증·CA 대용으로 사용하지 않았다.
- 실제 Netdive 소스: `api/server/mold_kubernetes_api.go:943`(Mold config 조회), `api/server/mold_kubernetes_detail_api.go:85`(REST config), `topology/probes/k8s/k8s.go:111`(TLS 설정 로딩·fallback).
- CCVM의 HTTP GET은 자격증명 없이 CA 검증을 유지한 `/version`, `/api/v1/nodes`였다. 이후 **Control Plane 내부**에서 기존 관리자 인증으로 Node 목록과 Proxy 메트릭 9건을 조회했다. 실제 Node 이름을 확인한 후에만 해당 URL을 구성했다.
- 후속 SSH는 Mac에 원래 있는 host key 신뢰 정보와 사용자 제공 키 경로를 사용했다. 키 내용 출력·복사·권한 변경, host key 변경, agent forwarding 없이 수행했다. Mold 기본 계정 근거는 `KubernetesClusterActionWorker.java:156,387`이며 실제 cloud 로그인 성공으로 확인했다.
- 후속 실행 설정 근거는 Control Plane의 `/proc/2527/cmdline`에서 필터링한 kubelet 관련 필드다. 공개 인증서 metadata만 openssl로 확인했다. SSH·kubectl의 정상 인증에 필요한 사용 외에 키 원문을 추출·출력·복사하지 않았다. 사용자 지정 SSH 키와 Kubernetes 관리자 인증정보를 구분한다.
- 후속 Prometheus API 조회는 **Mac→CCVM**에서 수행했다. 시작 `2026-10-22T00:48:00.18250099Z`, 마지막 설정 적재 `2026-10-22T00:48:02Z`, **50 active / 50 scrape up**, reloadConfigSuccess=true로 이전 조회와 동일했다. 이 조회를 CCVM 출발지 Kubernetes 인증 시험으로 계산하지 않았다.
- 앞선 CCVM 터미널 조회의 Prometheus PID는 `2491742`, `prometheus.yml` SHA-256은 `3965dbfbe585a15023775135c53383af2b7feb8cdeb88880eb6960f135289e45`로 1단계 기록과 동일했다. 후속 API에서도 시작·적재 시각 변경이 없었다.
- 운영 설정·인증 정책·서비스·DB·Kubernetes 리소스·Wall 소스는 변경하지 않았다. 보고서 추가만 수행했다.
