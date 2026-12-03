# Wall Kubernetes 상세 메트릭 수집 가능성 — 3단계 검증

검증일: 2026-11-13, Asia/Seoul. **분석 보고서만 작성했으며 코드·운영 설정·서비스·Kubernetes 리소스를 변경하지 않았다.**

기존 kubelet에서 Node/Pod/Container CPU·Working Set, RSS/Cache·OOM counter·일부 I/O, Pod/Node 인터페이스 트래픽을 실제 확인했다. 그러나 per-core CPU, 객체 상태 이력, 정확한 Requests 비율, 완전한 OS·파일시스템 정보, PVC 사용량, Service 통신 품질까지 모두 충족하지는 않는다.

**클러스터마다 Prometheus Server를 설치하지 않고 중앙 Wall로 상세 모니터링하는 구조는 기술적으로 가능하다. 현재 환경에서 안전한 중앙 수집이 성공했다는 판정은 아니다.** KSM, Node OS exporter, 검증된 인증·TLS·네트워크, 대시보드·규칙 개발이 필요하다. Control Plane 전체·PVC·스토리지 backend·통신 Flow에는 추가 조건이 있다.

## [A] 검증 환경

| 항목 | 실제 확인 결과 |
|---|---|
| 대상 | `k8-kernel-update-test`, Mold Cluster ID `6762b478-6a75-4e4f-b256-13975da0c738` |
| Kubernetes / OS / Runtime | 모든 Node `v1.34.12`, Debian GNU/Linux 12, `containerd://2.3.5` |
| Node | CP `10.1.1.104`, W1 `10.1.1.34`, W2 `10.1.1.177` |
| 용량 | API 기준 Node당 4 CPU, 메모리 `8129244Ki`. 총 12 CPU |
| 상태 | 모두 Ready=True, Memory/Disk/PID Pressure=False |
| 커널 | CP/W1 `6.1.0-53-amd64`, W2 `6.1.0-54-amd64` |
| Pod / 일반 Container | CP 11/11, W1 2/2, W2 2/2. 합계 15/15 |
| 인증·실행 위치 | Mac의 기존 SSH 키로 `cloud@10.10.31.142:2222` 접속 후 Control Plane 안의 `/opt/bin/kubectl`, `/etc/kubernetes/admin.conf` 사용 |
| SSH 보안 | StrictHostKeyChecking=yes, UpdateHostKeys=no. 키 복사·권한 변경·agent forwarding·포트포워딩 없음 |
| 조회 | 순차 GET, Kubernetes 요청 timeout 5초. 원본은 원격 프로세스 메모리에서 분석 후 폐기 |
| Wall | CCVM Prometheus 3.5.1, 기존 HTTP 3001, 13 Job / 50 Target scrape up |
| 보관 설정 | `/nfs/prometheus`, `90d`, `60GiB`, lifecycle=false |

객체 확인 시각은 **11:37:58 KST**다. Namespace 4, Deployment 4, DaemonSet 2, Service 3개였다. StatefulSet·Job·HPA·PVC·PV·StorageClass·CSIDriver는 모두 0개였고 CSINode는 3개였다. CSINode 존재만으로 활성 CSI driver나 볼륨 통계 지원을 보장하지 않는다. Pod volume은 hostPath·projected·ConfigMap·Secret 참조였으며 Secret 내용은 조회하지 않았다.

CPU Requests 설정 Container는 10개, CPU Limits는 CP의 1개뿐이었다. Memory Requests는 CP 4개, Memory Limits는 CP 3개였다. API restartCount 합계는 CP/W1/W2 각각 0/0/4였다. 이 스냅샷은 Prometheus 시계열이 아니다.

### 기존 결과와 이번 결과 구분

[기존 보고서](WALL_KUBERNETES_SCRAPE_FEASIBILITY.md)는 수정하지 않았다. 이전 실측인 CCVM→API TCP/올바른 CA 검증 성공, CCVM→Node:10250 timeout, nodes/proxy 권한 위험, kubelet TLS 문제를 유지한다. 이번에는 **Control Plane에서의 상세 메트릭과 객체 구성**을 확장 확인했다.

CCVM의 대상 클러스터 인증된 Proxy GET, 전용 ServiceAccount 권한, Wall의 실제 Kubernetes scrape/적재, 다른 7개 클러스터의 상세 메트릭은 **미검증**이다. 아래의 “가능”은 데이터 제공·계산 가능성이며, 현재 Wall에 해당 시계열이나 화면이 존재한다는 뜻이 아니다.

- **실측:** endpoint/객체에서 실제 확인.
- **코드 확인:** 로컬 또는 해당 버전 upstream 소스 확인. 실행 성공을 대신하지 않음.
- **기술적 가능성:** 추가 조건을 만족하면 가능한 설계. 미구현.
- **미관측/미검증:** 응답에 없거나 검증 조건 부족. 값 0 또는 영구 미지원으로 일반화하지 않음.

## [B] 실제 메트릭 수집 결과

실제 Node 이름을 `/api/v1/nodes`에서 읽은 후 `/api/v1/nodes/{name}/proxy` 뒤에 각 경로를 붙였다. 요청 출발지는 **Control Plane**이며 CCVM이 아니다.

최종 스냅샷은 **11:41:15.879～11:41:16.345 KST**에 순차 수집했다. Family는 서로 다른 `# TYPE` 선언 수다. Histogram bucket/sum/count를 각각 Family로 세지 않았다. 샘플은 숫자 행/label set 기준으로, metric name 개수와 다르다.

| Node | 경로 | HTTP | Family | Counter/Gauge/Histogram/Summary | 샘플·고유 label set | 응답 byte |
|---|---|---:|---:|---|---:|---:|
| CP | `/metrics` | 200 | 256 | 122 / 96 / 37 / 1 | 1,903 | 236,730 |
| CP | `/metrics/cadvisor` | 200 | 78 | 36 / 42 / 0 / 0 | 2,615 | 990,313 |
| CP | `/metrics/resource` | 200 | 12 | 3 / 9 / 0 / 0 | 92 | 13,975 |
| W1 | `/metrics` | 200 | 257 | 122 / 96 / 38 / 1 | 2,090 | 264,126 |
| W1 | `/metrics/cadvisor` | 200 | 74 | 33 / 41 / 0 / 0 | 683 | 189,665 |
| W1 | `/metrics/resource` | 200 | 12 | 3 / 9 / 0 / 0 | 20 | 3,791 |
| W2 | `/metrics` | 200 | 253 | 121 / 96 / 35 / 1 | 1,643 | 205,290 |
| W2 | `/metrics/cadvisor` | 200 | 74 | 33 / 41 / 0 / 0 | 698 | 193,878 |
| W2 | `/metrics/resource` | 200 | 12 | 3 / 9 / 0 / 0 | 20 | 3,790 |

합계 **9,764개 샘플, 2,101,558 byte(약 2.00 MiB)**다. Node·endpoint별 Target을 구분했을 때의 순간 시계열 후보 수이며, 전체 고유 Family 수나 장기 Active Series 수가 아니다.

TYPE 선언과 숫자 샘플을 확인했고, 분석한 행의 중복 label set·미해석 행은 0이었다. 첫 상세 분석에서는 선언 Family 모두에 샘플이 있고 미선언 sample name도 없었다. Python Prometheus parser는 미설치여서 추가하지 않았으며 메모리 내 텍스트 분석을 사용했다. Prometheus ingest/promtool 전체 검증 성공과 구분한다.

Node별 차이:

- cAdvisor의 CP 전용 4 Family는 `container_cpu_cfs_periods_total`, `container_cpu_cfs_throttled_periods_total`, `container_cpu_cfs_throttled_seconds_total`, `container_spec_cpu_quota`다. 각각 CP 2개, Worker 0개 샘플이다. CP의 CPU Limit 설정 1 Container와 정합적인 관측이며 Worker에서 영구 미지원이라는 뜻은 아니다.
- `/metrics` 공통 Family는 253개다. Pod 시작·image pull histogram, sandbox error, client transport counter의 출현 차이가 있었다. 미출현을 값 0이나 장애로 바꾸지 않는다.
- resource의 Container CPU 15개 샘플은 현재 Pod/namespace·Container 이름과 **15/15개 일치**했다.
- `cadvisor_version_info`의 version/revision 값은 비어 있었다. upstream v1.34.12 go.mod는 cAdvisor v0.52.1을 참조하지만 실행 바이너리 내 버전을 그 값으로 실증한 것은 아니다. [의존성 정의](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/go.mod)

### 주요 레이블 — 실제 값은 비공개

| 대상 | 실제 주요 label key | 해석 |
|---|---|---|
| resource Container CPU/Working Set | `namespace,pod,container` | 간결한 Container 귀속. UID/node/cluster는 본문에 없음 |
| resource Pod CPU/Working Set | `namespace,pod` | Pod 수준 직접 지표 |
| resource Node CPU/Working Set | 없음 | node/cluster는 Target에서 부여해야 함 |
| cAdvisor CPU | `namespace,pod,container,cpu,id,image,name` | 앱·Pod cgroup·sandbox·시스템 포함. `cpu`는 전 Node에서 `total`만 관측 |
| cAdvisor memory/spec/pressure | 위에서 `cpu` 제외 | key가 있어도 값이 빈 행 존재. 부모·자식 cgroup 단순 합산 금지 |
| cAdvisor network | 공통 key + `interface` | Pod 귀속 샘플 전부 `container` 값이 비어 있음 |
| cAdvisor filesystem | 공통 key + `device` | usage와 I/O의 Pod 귀속 가능 범위가 다름 |
| kubelet container log | `namespace,pod,container,uid` | 이 UID가 모든 리소스 지표에 있는 것은 아님 |
| machine capacity | `boot_id,machine_id,system_uuid` | 실값은 기록하지 않음. Cluster/Node 정식 식별자를 대체하지 않음 |

### 네트워크·중복 집계 검증

`container_network_receive_bytes_total`의 샘플 구분:

| Node | Pod 귀속 없음 | 일반 Pod | hostNetwork Pod | named Container | root interface 수 |
|---|---:|---:|---:|---:|---:|
| CP | 7 | 10 | 42 | 0 | 7 |
| W1 | 2 | 0 | 4 | 0 | 2 |
| W2 | 2 | 0 | 4 | 0 | 2 |

Pod spec의 hostNetwork는 CP 6개, Worker 각 2개였다. hostNetwork RX 샘플 50개 중 19개가 같은 interface의 root counter 값과 일치했다. 나머지의 값 차이도 독립 통신의 증거로 보지 않는다. **hostNetwork Pod를 더해 Node/Namespace 통신량을 만들면 중복된다.** 일반 Pod도 interface·loopback 범위를 정해야 한다.

C와 R은 `container_cpu_usage_seconds_total`, `container_memory_working_set_bytes`, `container_start_time_seconds`를 공유한다. 같은 label set은 0건이어도 같은 Container를 다른 구조로 측정하므로 Job 구분 없는 합계는 의미상 이중 집계가 된다.

## [C] 상세 메트릭 지원 매트릭스

**K**=`/metrics`, **C**=`/metrics/cadvisor`, **R**=`/metrics/resource`. 아래 수는 CP/W1/W2 샘플 개수다. Pod/앱 Container 개수와 같지 않다. Type은 실제 TYPE 선언 기준이다.

### CPU

| 분류 | 메트릭 / Type | 실제 존재 | 경로 | 귀속·Wall 활용 | 제약 |
|---|---|---|---|---|---|
| Node 사용 시간 | `node_cpu_usage_seconds_total` / Counter | 1/1/1 | R | rate로 CPU core 사용량 | 단일 누적값은 사용률이 아님 |
| Node CPU 용량 | `machine_cpu_cores` / Gauge | 1/1/1 | C | Node CPU% 분모 후보 | 양수 용량 사용, API capacity 대조는 후속 시험 |
| Core별 CPU | `container_cpu_usage_seconds_total{cpu=...}` | `cpu="total"`만 관측 | C | 현재 per-core 사용률 불가 | node-exporter의 per-CPU 통계 등 필요 |
| Pod CPU | `pod_cpu_usage_seconds_total` / Counter | 11/2/2 | R | Pod/Namespace 사용 core | percent 분모와 Requests/Limit는 별도 |
| Container CPU | `container_cpu_usage_seconds_total` / Counter | C:38/11/11, R:11/2/2 | C/R | CPU 시간·rate | 사용량 정식 소스를 하나로 선택. 부모 cgroup 중복 주의 |
| user/system | `container_cpu_user_seconds_total`, `container_cpu_system_seconds_total` / Counter | 각38/11/11 | C | CPU 내역 | container/id별 대상 선택 필요 |
| Throttling 시간 | `container_cpu_cfs_throttled_seconds_total` / Counter | 2/0/0 | C | throttled 시간 rate | named Container 귀속은 CP 1개. 미설정 Limit를 0으로 처리하지 않음 |
| CFS 기간 | `container_cpu_cfs_periods_total` / Counter | 2/0/0 | C | enforcement 기간 | Worker 미관측 |
| Throttled 기간 | `container_cpu_cfs_throttled_periods_total` / Counter | 2/0/0 | C | CFS 기간 대비 rate 비율 | 시간 비율·CPU 사용률과 구분 |
| CPU 제한 | `container_spec_cpu_quota`, `container_spec_cpu_period` / Gauge | quota 2/0/0, period 38/11/11 | C | 유한 quota/period로 제한 core 산출 | quota 없는 대상은 비율 없음 |
| CPU 가중치 | `container_spec_cpu_shares` / Gauge | 38/11/11 | C | 스케줄링 가중치 | Kubernetes Request core와 동일하지 않음 |
| Requests/Limits 대비 | 리소스 spec + 사용량 | 설정은 API 스냅샷 | API/KSM + R/C | 분모 시계열 확보 후 가능 | kubelet만으로 모든 Pod의 정확한 Requests 비율 제공 불가 |

### 메모리·압박·OOM

| 분류 | 메트릭 / Type | 실제 존재 | 경로 | 귀속·Wall 활용 | 제약 |
|---|---|---|---|---|---|
| Node Working Set | `node_memory_working_set_bytes` / Gauge | 1/1/1 | R | Working Set bytes | OS 전체 Used/Available과 다름 |
| Node 용량 | `machine_memory_bytes` / Gauge | 1/1/1 | C | Working Set/용량 비율 | 이를 MemAvailable 기준 OS 사용률로 표시하지 않음 |
| Node MemAvailable | OS의 대응 지표 | 3개 경로에서 미관측 | — | 완전한 Node 화면에는 node-exporter 등 | 설치·수집 성공으로 처리하지 않음 |
| Pod | `pod_memory_working_set_bytes` / Gauge | 11/2/2 | R | Pod/Namespace Working Set | RSS/Cache와 혼동 금지 |
| Container Working Set | `container_memory_working_set_bytes` / Gauge | C:38/11/11, R:11/2/2 | C/R | Container 메모리 | CPU처럼 정식 소스 선택 |
| Usage | `container_memory_usage_bytes` / Gauge | 38/11/11 | C | cgroup 사용량 | 부모·자식 중복 주의 |
| RSS / Cache | `container_memory_rss`, `container_memory_cache` / Gauge | 각38/11/11 | C | 메모리 구성 | Working Set과 단순 가산하지 않음 |
| 메모리 제한 | `container_spec_memory_limit_bytes` / Gauge | 38/11/11 | C | 제한 정보 | 미제한/시스템 cgroup과 실제 Pod Limit 구분. API상 설정은 CP 3 Container |
| 메모리 실패 | `container_memory_failcnt` / Counter | 38/11/11 | C | 실패 증가분 후보 | 존재만으로 실제 OOM·유효 증가를 입증하지 않음 |
| 실패 내역 | `container_memory_failures_total` / Counter | 152/44/44 | C | `failure_type,scope` 구분 | OOMKilled 상태와 별도 |
| OOM 이벤트 | `container_oom_events_total` / Counter | 38/11/11 | C | OOM 증가분 후보 | 실제 OOM 발생 시험 없음. 종료 이유·재시작은 API 상태 |
| PSI | `container_pressure_memory_stalled_seconds_total`, `container_pressure_memory_waiting_seconds_total` / Counter | 각38/11/11 | C | 압박 시간 관측 | Node Condition MemoryPressure와 별도 |
| Requests/Limit 비율 | 설정 + 사용량 | 사용량 있음, 설정 시계열 없음 | API/KSM + R/C | 추가 후 산출 | 미설정 분모는 N/A, 0%로 표시하지 않음 |

### 네트워크

다음 8개 이름은 모두 **Counter**, C에 각 CP 59/W1 6/W2 6개 샘플이 있었다.

| 분류 | 실제 메트릭 | 존재·경로 | 귀속·Wall 활용 | 제약 |
|---|---|---|---|---|
| RX/TX bytes | `container_network_receive_bytes_total`, `container_network_transmit_bytes_total` | 3 Node, C | Node/interface·일반 Pod rate | 앱 Container별 귀속 없음 |
| RX/TX packets | `container_network_receive_packets_total`, `container_network_transmit_packets_total` | 동일 | packets/sec | hostNetwork 중복 배제 필요 |
| RX/TX errors | `container_network_receive_errors_total`, `container_network_transmit_errors_total` | 동일 | interface 오류 증가 | 실제 오류 발생 시험 아님 |
| RX/TX drops | `container_network_receive_packets_dropped_total`, `container_network_transmit_packets_dropped_total` | 동일 | drop 증가 | R에는 제공 안 됨 |
| Container별 통신 | 독립 통신량 미확인 | 현재 불가 | 공유 network namespace로 취급 | 빈 container를 앱별로 추정 배분 금지 |
| 실제 Flow/Service 품질 | 해당 Flow/L7 지표 없음 | 미검증·별도 기능 | capture/CNI/앱 계측 필요 | bytes에서 상대·경로·latency를 생성하지 않음 |

Node에는 root `id="/"` interface 통계가 있다. CPU용 `container!=""` 필터를 전 지표에 적용하면 이번 Pod 네트워크 전체를 지워버린다. 용도별 정규화가 필요하다.

Netdive 코드에는 flow probe/capture가 있지만 Kubernetes API 객체 수집만으로 Pod간 Flow가 자동 확보되지는 않는다. probe 배치·실제 capture·CNI/network namespace·Pod UID 연계를 별도 검증해야 한다. 이번에는 capture를 시작하지 않았다.

### 디스크·파일시스템·PVC

| 분류 | 메트릭 / Type | 실제 존재 | 경로 | 귀속·Wall 활용 | 제약 |
|---|---|---|---|---|---|
| FS 사용량 | `container_fs_usage_bytes` / Gauge | 17/5/6 | C | 일부 Node/cgroup/device 정보 | **Pod 식별값 있는 샘플 0/0/0**. 이름만 보고 Container FS 지원으로 표시 금지 |
| FS 용량/inode | `container_fs_limit_bytes`, `container_fs_inodes_free`, `container_fs_inodes_total` / Gauge | 각17/5/6 | C | 일부 device 용량 | 전체 mountpoint·Pod ephemeral 사용량 아님 |
| Read/Write bytes | `container_fs_reads_bytes_total`, `container_fs_writes_bytes_total` / Counter | 각29/10/10 | C | throughput, named Container 귀속11/2/2 | 부모 cgroup·device 계층 중복 주의 |
| Read/Write ops | `container_fs_reads_total`, `container_fs_writes_total` / Counter | 각46/15/16 | C | IOPS 후보, named Container 각11/2/2 | block/FS 범위를 맞춰 계산 |
| Read/Write 시간 | `container_fs_read_seconds_total`, `container_fs_write_seconds_total` / Counter | 각17/5/6 | C | 일부 Node/device 시간 | Pod 식별값0. Container latency 일반 제공 불가 |
| I/O 시간 | `container_fs_io_time_seconds_total`, `container_fs_io_time_weighted_seconds_total` / Counter | 각17/5/6 | C | 일부 device busy 시간 | 모든 OS disk util을 망라하지 않음 |
| block I/O | `container_blkio_device_usage_total` / Counter | 58/20/20 | C | `device,major,minor,operation` 구분 | bytes 통계이며 IOPS와 구분 |
| Container log | `kubelet_container_log_filesystem_used_bytes` / Gauge | 11/2/2 | K | `namespace,pod,container,uid`별 로그량 | ephemeral storage 전체가 아님 |
| 전체 OS disk/FS | node-exporter diskstats/filesystem 등 | K8s VM에서 미검증/미설치 정보 | — | 완전한 OS 화면에 필요 | cAdvisor 부분 통계로 모두 대체했다고 하지 않음 |
| PVC Used | `kubelet_volume_stats_used_bytes` | 0/0/0 | K 후보 | 현재 표시 불가 | PVC0이므로 driver 미지원 단정 불가 |
| PVC Available/Capacity | `kubelet_volume_stats_available_bytes`, `kubelet_volume_stats_capacity_bytes` | 각0/0/0 | K 후보 | 동일 | 요청/할당 용량과 실제 사용량 구분 |
| PVC inode | `kubelet_volume_stats_inodes`, `kubelet_volume_stats_inodes_free`, `kubelet_volume_stats_inodes_used` | 미관측 | K 후보 | 동일 | 실제 volume/driver 필요 |
| 스토리지 backend | pool/volume latency·IOPS 등 | 미검증 | 별도 exporter 후보 | 실제 CSI/backend에 따라 선정 | SC/CSIDriver가 없으므로 Glue/Ceph로 추정 연결하지 않음 |

cAdvisor I/O 범위는 runtime·filesystem·활성 collector에 의존한다. 이번 이름/귀속을 우선하며 공식 목록 전체를 제공한다고 가정하지 않는다. [cAdvisor 지표 정의](https://raw.githubusercontent.com/google/cadvisor/v0.52.1/docs/storage/prometheus.md)

v1.34.12 volume collector는 PVC 참조가 있는 volume stats를 Gauge로 공개한다. CSI의 GET_VOLUME_STATS/NodeGetVolumeStats 지원이 필요한 경로가 있으며, 요청 용량에서 실사용량을 계산할 수 없다. 이번에는 PVC/PV/SC/CSIDriver0으로 유형별 실증이 불가능했다. 향후 filesystem CSI, block volume, hostPath/local, backend 통계를 구분한다. [volume collector](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/pkg/kubelet/metrics/collectors/volume_stats.go), [CSI stats 경로](https://raw.githubusercontent.com/kubernetes/kubernetes/v1.34.12/pkg/volume/csi/csi_metrics.go)

### PromQL 작성 가능성 — 미실행 설계 예시

아래 Job명은 설명용이며 현재 존재하지 않는다. **안전한 수집 후** `cluster_id,node`를 Target에 부여하고 사용량 정식 소스를 R, 상세를 C로 선택한 경우다. 현재 시계열이 없으므로 식의 실행·rate 값은 미검증이다. Counter는 rate 후 합산한다. [Prometheus 3.5.1 rate](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/querying/functions.md)

```promql
# Node CPU: 용량 대비 사용률. Container의 '1 core=100%'와 구분
100 * sum by (cluster_id, node) (
  rate(node_cpu_usage_seconds_total{job="k8s-resource"}[5m])
) / on (cluster_id, node) (
  max by (cluster_id, node) (machine_cpu_cores{job="k8s-cadvisor"}) > 0
)

# Pod CPU: core 사용량
sum by (cluster_id, node, namespace, pod) (
  rate(pod_cpu_usage_seconds_total{job="k8s-resource"}[5m])
)

# Container CFS throttled 기간 비율: 양수 분모만 채택
100 * sum by (cluster_id, node, namespace, pod, container) (
  rate(container_cpu_cfs_throttled_periods_total{job="k8s-cadvisor",container!=""}[5m])
) / (
  sum by (cluster_id, node, namespace, pod, container) (
    rate(container_cpu_cfs_periods_total{job="k8s-cadvisor",container!=""}[5m])
  ) > 0
)
```

미설정·분모0은 N/A로 표시한다. 유한 quota/period에서 CPU Limit core를 얻을 수 있지만 이번 앱 Container 적용 대상은 CP 1개뿐이다. Container CPU%는 1 core 기준인지 설정 Limit 기준인지 구분한다.

Requests 비율에는 API 설정을 시계열로 변환하거나 KSM의 `kube_pod_container_resource_requests` 등이 필요하다. KSM 추가 후 **Container** 비율은 동일 cluster/namespace/pod/container의 사용 core÷양수 request core로 가능하다. Pod effective request는 init container·overhead·Pod-level resources 때문에 단순 Container 합계와 다를 수 있다. KSM 문서는 scheduler `/metrics/resources`의 effective request/limit도 안내하지만 이 환경의 해당 본문은 미검증이고 scheduler TLS도 실패했다. [KSM Pod 지표 명세](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/main/docs/metrics/workload/pod-metrics.md)

### 객체 상태·Netdive 재사용과 중복

아래 KSM 항목은 **추가 후 후보**이며 현재 존재하는 시계열이 아니다.

| 상태 | 현재 Netdive 코드/API 능력 | kubelet만으로 동등 이력 | Wall 장기 이력에 필요한 경로 |
|---|---|---|---|
| Node Ready/Condition | detail·graph metadata 있음 | 정식 Condition 시계열 미관측 | KSM `kube_node_status_condition` 등 |
| Pod Phase | detail/status 분류 있음 | CPU에서 Phase 추정 불가 | KSM `kube_pod_status_phase` |
| Restart/OOMKilled | restart·종료 분류 있음 | OOM counter와 종료 이유는 별개 | KSM restart/termination 지표, 필요시 event 수집 |
| Deployment replicas | desired/ready/available 등 있음 | replica 상태 미제공 | KSM Deployment collector |
| StatefulSet replicas | desired/ready/current/updated 있음 | 대상0, 실제 UI 미검증 | KSM StatefulSet collector |
| DaemonSet status | desired/current/misscheduled 있음 | Pod 수만으로 전체 상태 불가 | KSM ready/available 등 |
| Job | active/succeeded/failed 있음 | 대상0, 상태 지표 부족 | KSM Job collector |
| HPA | 조사한 probe 등록에 없음 | 미제공, 대상0 | KSM HPA 또는 별도 API 구현 |
| PVC/PV/SC | graph/참조 코드 있음 | 실제 사용량과 별개, 대상0 | KSM 상태·설정 + 실제 volume stats |
| Requests/Limits | Pod/namespace detail·집계 있음 | shares/quota가 완전 대체하지 않음 | KSM, effective resources 별도 검증 |
| Service 관계 | selector/EndpointSlice 등 코드 있음 | bytes에서 관계 생성 불가 | 상태/관계와 실제 통신을 분리 |

Netdive와 KSM은 API 객체 조회가 중복되지만 역할은 다르다. Netdive는 관계 탐색·상세·진단, KSM은 Prometheus 상태 시계열 표준화를 담당할 수 있다. **기존 Netdive JSON/graph를 그대로 scrape해도 Prometheus 시계열이 되지 않는다.** 독자 exporter를 만들면 타입·결측·삭제·UID·권한·호환성 운영을 새로 맡게 되므로, 상태 이력은 KSM을 우선 검토한다. Netdive는 식별자·관계·inventory 재사용에 집중해 같은 exporter를 이중 구현하지 않는 편이 적절하다.

코드 존재는 실제 권한·선택 클러스터·화면의 전 기능 성공을 뜻하지 않는다. 이번에는 상태 변경 부수효과가 있는 Netdive 목록 GET 등을 호출하지 않고 소스를 읽었다. [KSM 상태 시계열 설계](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/main/docs/design/metrics-best-practices.md)

## [D] 추가 구성요소 필요성

| 요소 | 확보 정보·중복 | 배치·네트워크 | 권한 | 예상 자원과 측정 한계 |
|---|---|---|---|---|
| metrics-server | Metrics API/top/CPU·메모리 autoscaling/Netdive 현 usage API. 상세 network/disk·장기 저장 추가 아님 | 보통 cluster당 Deployment. aggregation→server, server→모든 kubelet의 통신·TLS 필요 | node metrics 읽기, aggregation 위임 등의 전용 RBAC | 미설치·미측정. v0.8.1 기본 request CPU100m/Memory200MiB는 최대100 Node용 참고치이며 실소비량 아님 |
| KSM | Ready/phase/restart/replicas/Requests/Limits/PVC 상태 시계열 | cluster당 Deployment 기본 후보. API 및 중앙→exporter의 보호된 경로 필요 | 선택 collector 대상만 get/list/watch. Secret collector를 기본 전제로 두지 않음 | 미설치·미측정. 공식 일반 배정 참고치 0.1 core/250MiB. 객체/collector/label에 따라 증가 |
| node-exporter | per-core/mode CPU, MemAvailable, OS disk/mountpoint/interface. cAdvisor root와 일부 중복 | 각 K8s VM의 OS service 또는 host 참조 DaemonSet. 관리 출발지 한정 접근 | OS proc/sys/fs 읽기. exporter 본체가 K8s 상태 RBAC를 필요로 하는 것은 아님 | 미설치 정보·미측정. collector/device/fs 수에 의존하며 고정 실소비량을 제시할 근거 없음 |

metrics-server는 상세 모니터링 중계가 아니다. 공식도 모니터링에는 kubelet resource endpoint 직접 수집을 안내한다. Netdive의 기존 Metrics API 사용량 복구는 별도 요구다. [metrics-server v0.8.1](https://raw.githubusercontent.com/kubernetes-sigs/metrics-server/v0.8.1/README.md)

KSM은 외부 API/kubeconfig로 실행할 수도 있지만 cluster별 client·인증·갱신·장애 분리가 필요하며 이번 미검증이다. 도입 버전은 각 cluster API와 호환 검증 후 고정한다. [KSM 자원 참고치](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/main/README.md), [KSM CLI](https://raw.githubusercontent.com/kubernetes/kube-state-metrics/main/docs/developer/cli-arguments.md)

node-exporter를 컨테이너에 넣기만 하면 OS 전체를 올바르게 측정하는 것은 아니다. host namespace/rootfs 읽기 구성이 필요하다. 기존 물리 Cube/CCVM exporter가 Kubernetes VM의 OS 지표를 대신한다고 가정하지 않는다. [node-exporter 공식](https://raw.githubusercontent.com/prometheus/node_exporter/master/README.md)

### Control Plane 실제 결과

실행 프로세스의 허용된 flag, ss의 관련 listener, `/etc/kubernetes/manifests/`의 네 정적 Pod YAML에서 필요한 필드만 조회했다. 네 구성 모두 hostNetwork=true이며 scheduler/controller의 loopback bind와 etcd metrics URL은 실제 파일과 실행 상태가 일치했다. 설정 파일·인증정보 원문이나 비밀키는 출력하지 않았다.

| Component | 실제 listener/경로 | 보안 요구·현재 상태 | 실제 메트릭 | CCVM 경로 |
|---|---|---|---|---|
| API Server | `*:6443`, `/metrics`, advertise `10.1.1.104` | client CA, TLS cert/key 있음. Node,RBAC. 기존 관리자 config 사용 | **200, 297 Family, 33,552 sample, 4,967,368 byte** | 공개 API의 TCP/CA는 이전 성공. CCVM 전용 인증 GET 미검증. non-resource `/metrics get` 별도 설계 |
| Scheduler | `127.0.0.1:10259`, `/metrics` 후보 | authn/authz kubeconfig 있음. 기존 cluster CA로 TLS code19 | TCP 성공, TLS 실패로 HTTP/body **미검증** | loopback은 CCVM 직접 접근 불가 |
| Controller Manager | `127.0.0.1:10257`, `/metrics` 후보 | client CA·authn/authz config 있음. cluster CA로 TLS code19 | **미검증**, workqueue를 수집했다고 하지 않음 | 동일. 안전한 국소 수집 경계 필요 |
| etcd | `http://127.0.0.1:2381/metrics` | 기존 loopback HTTP. 별도 client2379는 client-cert-auth=true | **200, 130 Family, 1,484 sample, 175,056 byte** | CCVM 직접 접근 불가. 2379를 무인증 metrics 포트로 취급하지 않음 |

Control Plane 상세 스냅샷은 **11:43:40 KST**다. API Server의 실제 주요 Family:

| Family / Type | 샘플 | 실제 주요 label key | 활용 |
|---|---:|---|---|
| `apiserver_request_total` / Counter | 356 | `code,component,dry_run,group,resource,scope,subresource,verb,version` | 요청률·code별 오류율 |
| `apiserver_request_duration_seconds` / Histogram | 7,618 | `component,dry_run,group,le,resource,scope,subresource,verb,version` | latency 분포. bucket 등 포함 |
| `apiserver_request_sli_duration_seconds` / Histogram | 5,064 | `component,group,le,resource,scope,subresource,verb,version` | SLI latency. 위 지표와 용도 분리 |
| `apiserver_current_inflight_requests` / Gauge | 2 | `request_kind` | 동시 처리 수 |

etcd에서는 `etcd_server_has_leader`, `etcd_server_is_leader`, `etcd_mvcc_db_total_size_in_bytes`가 Gauge, `etcd_server_proposals_failed_total`이 Counter, `etcd_disk_wal_fsync_duration_seconds`, `etcd_disk_backend_commit_duration_seconds`가 Histogram으로 존재했다. leader 장애나 latency 이상을 발생시키는 시험은 하지 않았다.

Scheduler scheduling latency/failure, Controller workqueue는 기술적 제공 후보이지만 이번 본문을 읽지 못해 실측 지원 목록에 넣지 않는다. 안전한 local collector/인증 경계를 설계해야 하며 bind 전체 개방이나 CA 무시를 해결책으로 제안하지 않는다.

## [E] Wall 대시보드 구현 가능 범위

**모든 화면에 공통으로 안전한 중앙 수집·적재·dashboard/rule 개발이 미실시 상태다.** “현재 메트릭으로 가능”은 데이터 재료의 판정이다.

| 화면 | 현재 재료로 가능한 범위 | 추가 조건·판정 |
|---|---|---|
| Cluster Overview | Node/Pod CPU·Working Set·capacity 집계 | 현재 부분 가능. Ready/replicas/요청량 이력은 KSM |
| Node Monitoring | CPU total, Working Set, root interface, 일부 I/O | node-exporter 후 per-core/OS memory/disk/mountpoint 확장 |
| Namespace Monitoring | Pod CPU/Working Set namespace 집계 | 현재 부분 가능. 설정·상태·owner는 KSM. hostNetwork 합계 주의 |
| Workload Monitoring | 검증된 owner로 Pod 사용량 연결 | KSM/별도 시계열화·owner join 필요. STSet/Job 실대상0 |
| Pod Monitoring | CPU/Working Set, 일반 Pod network | 현재 부분 가능. Phase/restart/OOMKilled는 상태 지표 필요 |
| Container Monitoring | CPU/RSS/Cache/Working Set, 제한적 CFS, block I/O | 현재 부분 가능. 독립 network/전체 FS 사용량 지원 아님 |
| Network Monitoring | root interface·일반 Pod RX/TX·packets/errors/drops | Flow/Service 품질/L7은 CNI·앱·capture 등 별도 계측 |
| Storage/PVC | 일부 I/O·로그량 | KSM 상태, node-exporter OS FS, 실제 CSI/PVC 검증, backend exporter 별도 |
| Control Plane | API 요청/latency/error, local etcd leader/disk | API 추가 인증, loopback component의 안전한 경로·TLS 필요 |
| Alert Dashboard | CPU/Working Set/counter 재료 | 규칙·알림·결측 처리 개발 필요. 상태 경보는 KSM 등 추가 |

Service 존재·참조와 실제 통신량/성공률/latency를 구분한다. PVC requested/capacity/phase와 실제 used/available/latency도 구분한다. KSM 설치가 후자를 자동으로 모두 제공하지 않는다.

## [F] 중앙 Prometheus 수집 고려사항

### 인증·TLS·네트워크

- 현재 Proxy의 성공은 관리자 GET까지다. 앞선 실측에서 API Server의 kubelet CA 설정이 없고 엄격한 kubelet TLS는 3대 모두 cluster CA로 실패했다. 안전한 end-to-end TLS 성공으로 표시하지 않는다.
- `nodes/proxy get`은 경로를 metrics로만 제한하는 단순 조회 권한이 아니다. 관리자 config를 Prometheus에 복사하지 않는다. 직접 kubelet의 `nodes/metrics`, API 자체의 non-resource `/metrics get`, exporter 인증을 분리한다. [Kubelet 권한](https://kubernetes.io/docs/reference/access-authn-authz/kubelet-authn-authz/)
- CCVM→Node10250 timeout이 남는다. API6443 접근만으로 Node/Pod exporter에 도달한다고 가정하지 않는다. 미생성 NodePort·port-forward를 전제로 두지 않는다.
- cluster별 수집 credential·CA/SAN/기간·회전·실효 권한·출발지 제한이 필요하다. SD kubeconfig가 scrape 인증에 자동 적용되지 않는다.
- scheduler/controller/etcd loopback은 중앙 직접 접근 불가다. 국소 수집·인증 경계 설계가 필요하며, 향후 중앙 HTTPS/새 포트 전환은 이번 범위에 포함하지 않는다.

### 식별자·Target·집계

`cluster_id,cluster_name,node,namespace,pod,container`를 의미 있는 범위에 유지한다. node/cluster가 본문에 없으면 Target에서 부여한다. 여러 Mold site에서는 site ID도 필요하며, 표시용 cluster_name보다 Mold Cluster ID를 정식 식별자로 사용한다. Node 지표에 가상의 namespace/pod/container를 생성하지 않는다.

Node metadata.name을 사용하고, 기존에 중복 확인된 Node.status Hostname·IP·kube-system UID만으로 식별하지 않는다. 일반 리소스 지표에는 Pod UID가 없으므로 이름 재사용·owner 변경에는 검증된 KSM/Netdive UID inventory가 필요하다.

Native SD는 각 cluster의 Node 추가/삭제를 추적할 수 있지만 cluster 자체의 추가/삭제·인증·정지 상태는 별도 계약이다. Netdive의 부수효과 있는 기존 GET을 그대로 HTTP SD로 삼지 않는다. 상태를 바꾸지 않는 공개 snapshot, 마지막 정상 inventory, 정지/삭제/만료 정책이 필요하며 이번 구현하지 않았다.

CPU/Working Set 정식 소스를 선택하고 C 상세를 별도 Job으로 구분한다. id/image/name/boot_id를 무조건 삭제하면 부모 cgroup/sandbox가 충돌할 수 있다. 먼저 범위를 선택하고 중복을 검증한다. metadata/annotation 전체 label화도 피한다.

### 시계열·저장 용량

| 실측 대상 | 순간 시계열 후보 | 제한 |
|---|---:|---|
| Node3×3경로 | 9,764 | Node/endpoint별 Target 구분·전량 보관 가정 |
| API Server1 | 33,552 | histogram 및 resource/verb 등 조합 포함 |
| local etcd1 | 1,484 | 중앙 접근 미검증 |
| 합계 | 44,800 | KSM/node-exporter/scheduler/controller·향후 workload 미포함 |

이는 중앙 Active Series 실측이 아니다. Pod 재생성·image/id/UID·histogram·label 변경으로 Head/장기 시계열은 늘 수 있다. Family 수에서 RAM을 직접 산출할 수 없으며 새 수집의 CPU/RAM·ingest 능력은 미검증이다.

| 기존 Wall 관측 기준값 | 읽기 결과 |
|---|---|
| Head series | 90,261～90,262, 관측 사이 소폭 변화 |
| Process RSS | 약1.88 GiB |
| storage blocks | 약3.54 GiB |
| WAL storage size metric | **약51.50 GiB** |
| retention | 90d / 60GiB, 먼저 도달하는 조건 적용. 90일 보장 아님 |
| `/nfs` exporter 관측 | **XFS**, 약349.83 GiB, available 약41.98 GiB |

Prometheus 자체 `/metrics`·status API와 기존 CCVM node-exporter의 저장된 filesystem 지표를 읽었다. `/nfs`라는 이름만으로 NFS라고 판단하지 않는다. 파일 실체 symlink 추적이나 전체 data directory du는 하지 않았다.

**WAL 약51.5GiB는 추가 수집 전에 확인할 실제 용량 문제다.** 원인은 미확정이고 WAL 삭제·수리·retention 변경·재시작을 하지 않았다. 기존50 Target과 추가 수집의 저장 예산을 먼저 정해야 한다.

다음은 **가정 계산**이다. 실측 샘플 수가 일정하고 15초 간격·90일·압축 샘플당1～2 byte라는 일반 참고치로 계산한 데이터 부분만이다. index/WAL/Head/compaction 여유, 기존50 Target, 추가Exporter, churn을 포함하지 않는다. [Prometheus 용량 산식](https://prometheus.io/docs/prometheus/latest/storage/)

| 가정 | 추가 시계열 후보 | 90일 데이터량 개산 |
|---|---:|---:|
| 이 cluster Node9경로 | 9,764 | 4.71～9.43 GiB |
| 같은 규모8cluster 가정, Node만 | 78,112 | 37.71～75.42 GiB |
| 이 cluster Node+API+etcd 전량 | 44,800 | 21.63～43.26 GiB |
| 같은 규모8cluster 가정, 전량 | 358,400 | 173.03～346.07 GiB |

실제8cluster의 규모를 측정한 수치가 아니다. 단순 Head 참고 계산은 기존90,262+44,800×8=448,662지만 미래 Head 보장값이 아니다. 현재60GiB 설정으로 전 cluster 전량90일 수집이 안전하다고 결론 낼 수 없다.

30초 간격이면 단순 샘플 수는 절반, 60초면1/4가 참고치지만 RAM/index/churn도 비례 감소한다고 보장하지 않는다. 피크 검출·rate 창도 달라진다. allowlist·histogram·collector 범위와 실측 예산을 먼저 정한다.

API Server의 metric relabel로 저장 시계열을 줄여도 약4.97MB 본문 전송·API 생성 비용은 줄지 않는다. 빈도·안전한 국소 집계도 별도 검토해야 한다.

## [G] 권장 수집 구성

**중앙 Wall Prometheus + cluster별 표준 상태 exporter + Node별 OS exporter + 기존 kubelet/Control Plane endpoint**를 기본 후보로 한다. cluster마다 Prometheus Server를 설치하는 것은 필수가 아니다.

| 역할 | 최소 후보 | 현재 상태 |
|---|---|---|
| 시계열 저장·PromQL·규칙 | 기존 중앙 Wall Prometheus | 운영 중, K8s 신규 Job 없음 |
| 리소스 사용량 | 기존 kubelet R, 필요한 C/K 상세만 | 본문 확인, 안전한 중앙 경로 미확보 |
| 객체 상태·owner·설정량 | KSM의 선택 collector | 미설치. 중복 Netdive exporter 개발을 우선하지 않음 |
| 완전한 OS 정보 | Node별 node-exporter 또는 동등 agent | K8s VM 미검증/미설치 정보 |
| top/HPA/현 Netdive Metrics API | 필요한 cluster의 metrics-server | 미설치. 중앙 상세 수집의 필수 전제 아님 |
| Control Plane 전체 | API 전용 인증 + loopback 국소 수집 경계 | API/etcd 본문 확인, 나머지 미검증 |
| PVC/backend | 실제 CSI stats + KSM 상태 + 필요시 backend exporter | 대상 없음, 유형별 검증 필요 |
| 통신 Flow/L7 | 검증된 Netdive capture/CNI/앱 계측 | 이번 미실시 |

Netdive는 Mold Cluster ID, Node/Pod UID, 관계·owner·공개 inventory, 탐색·상세 화면 연계를 재사용한다. 시계열·이력·경보의 중심은 Wall에 둔다. Netdive JSON을 인증정보 배포·metrics 중계 API로 그대로 공개하지 않는다.

Mold에는 cluster 생성·SSH·managed addon 배치/재조정 경로가 있어 향후 exporter 배치·inventory·Node 변경 자동화의 기반이 될 수 있다. 그러나 확인한 `reconcileManagedAddonPlacement()`는 CCM/HEADLAMP 대상이다. KSM/node-exporter/metrics-server의 중앙 수집 계약이 구현됐다고 보지 않는다.

자동화에는 새 리소스 식별·멱등성·수동 변경 보호·image/version 고정·제한 RBAC·CA/SAN/기간·credential 회전·cluster 삭제시 실효·health·Wall 업데이트시 설정 보존이 필요하다. 이번에는 어느 저장소 코드도 수정하지 않았다.

## [H] 다음 단계·검증·롤백·근거

### 첫 실제 수집 시험 후보

**한 cluster의 API Server `/metrics`를 동일3.5.1의 격리 Prometheus에서 제한 인증으로 수집하는 시험**을 우선 후보로 한다. 기존 API6443 경로/CA가 확인돼 있고, 넓은 nodes/proxy 권한이나 kubelet 후단 TLS에 의존하지 않으므로 검증을 분리할 수 있다. 전용 인증은 미발급·미검증이며 현재 시험을 실행하지 않았다.

첫 allowlist는 request counter와 inflight 정도가 후보다. 이번 응답은 356+2=358개 샘플이었다. 원본 전체 생성·전송 비용은 남으므로 예를 들어60초 간격의 짧은 시험부터 설계한다. 그 다음 Node serving CA/chain/IP·DNS SAN과 CCVM 경로를 정리하고, 단일 Node R에서 CPU/Working Set 수집을 검증한다. CA flag만 추가하면 현재 chain/SAN 문제로 수집을 끊을 수 있다.

### 선행 조치와 검증 기준

1. 전용 credential/RBAC, 인증서·경로·collector 변경은 구체적인 안과 rollback을 준비해 별도 승인 후 수행한다. 관리자 config 이동·TLS 우회는 사용하지 않는다.
2. 격리 시험은 운영 설정·`/nfs/prometheus`·운영 Listen을 공유하지 않는다. 시험 실행·포트·경로 선정도 이번 미실시다.
3. WAL 약51.5GiB와 free/retention 예산을 먼저 읽기 전용 조사한다. 원인 미확정 상태에서 삭제/수리/재시작하지 않는다.
4. 정상 TLS, 전용 권한 경계, 기대 Family/label·갱신·counter reset·결측, Target 추가/삭제, Pod 이름 재사용·cluster 충돌을 검증한다.
5. 실제 ingested samples/Head/RSS/CPU/WAL/blocks, scrape duration/body, API 부하를 단기 비교한다. 단발 본문에서 성능 회귀 없음이나 RAM 증가량을 보장하지 않는다.
6. dashboard는 No data·미설정 Limit·미검증/미지원과0을 구분한다. hostNetwork·부모 cgroup·owner·스토리지 유형의 오집계를 우선 검증한다.

Rollback은 승인된 격리 시험과 신규 리소스 범위에 한정한다. 운영 Target을 변경하지 않는 시험이면 운영 Prometheus 재시작·복구 작업은 필요 없고 기존50 Target을 전후 확인한다. 인증서/경로를 바꿀 단계는 별도의 구체적 rollback이 필요하며 이 문서는 실행 승인이 아니다.

### 실행·소스 근거

| 구분 | 확인 경로 |
|---|---|
| 실제 GET | CP 기존 kubectl/admin.conf로 Node/Pod/namespace/service/workload/storage API, 실제 Node명의3종 Proxy, API `/metrics` |
| 로컬 확인 | `/etc/kubernetes/manifests/{kube-apiserver,kube-scheduler,kube-controller-manager,etcd}.yaml`의 허용 필드, process flag, 해당 ss listener, cluster CA의 scheduler/controller TLS, 기존 etcd loopback GET |
| 분석 | TYPE Family·샘플 수·label key·고유 label set·Pod spec 귀속 대조. 원본/실 label 값은 지속 저장 안 함 |
| Netdive client/usage | `skydive/api/server/mold_kubernetes_api.go:812,836,943`, detail API `59,126` |
| Node/Pod 상태·설정 | `mold_kubernetes_detail_api.go:603,1344,1388`, `kubernetes_endpoint_status.go`, `kubernetes_pod_aggregation.go` |
| replica·지원 객체 | `topology/probes/k8s/k8s.go:278`, `deployment.go:38`, `statefulset.go:38`, `daemonset.go:38`, `job.go:36`. 조사한 등록에 HPA 없음 |
| 관계/Flow | detail API `1174` 이후 owner/PVC 연결, `flow/probes/probes.go`의 capture 인터페이스 |
| Mold 자동화 | `KubernetesClusterActionWorker.java:156,373,387`. 읽기만 수행 |
| Wall 설정 관리 | `ablestack-monitor/python/config_wall.py:238,665`. 기존 설정 변경/업데이트 제약 참조, 실행하지 않음 |

로컬 저장소 기준은 `/Users/hongwookryu/repository/GitHub/stardom3645/` 아래다. 관측 스크립트는 stdin에서 실행해 원격 코드/인증 파일을 만들지 않았다. 첫 HTTP 상태 추출의 형식 차이를 보완해9경로를 재확인했고, 변수 이름 충돌로 빠진 etcd 조회는 수정 후 해당 검사를 수행했다. 이를 서비스 연결 실패로 분류하지 않았다.

코드/설정 변경, 패키지/Helm/Exporter 설치, Kubernetes 리소스·CSR·RBAC·TokenRequest 생성, 인증정보 복사, TLS 우회, 포워딩/NodePort, 운영DB 변경, Reload/Restart는 수행하지 않았다. 코드 변경이 없어 TypeScript/production build는 실행하지 않았고 실제 ingest·Grafana 화면 회귀가 검증됐다고 표시하지 않는다.

조사 전후 기존 Prometheus는 **50 Target / 50 scrape up**, 시작 시각 `2026-10-22T00:48:00.18250099Z`, 마지막 설정 적재 `2026-10-22T00:48:02Z`, reloadConfigSuccess=true로 동일했다. 기존 보고서 SHA-256은 `906cd20aae3a4fdcfe2e1640820c6977bd86e9fd5fc81aabaf46808b7e145bcd`로 유지했다. UI의 기존 dist 3개 파일도 사전 SHA-256과 같았다. 이번 작업에서 새로 작성한 산출물은 이 보고서뿐이다.

### 최종 요구사항 답변

1. **기존 kubelet 범위:** CPU total/시간, Working Set/RSS/Cache, 제한적 CFS, OOM/PSI counter, Pod/Node 인터페이스 통계, 일부 I/O·로그량. per-core·완전한 OS·독립 Container network·Pod FS 전체·PVC까지 보장하지 않는다.
2. **추가 exporter 효과:** KSM은 객체 상태/owner/설정량의 표준 시계열, node-exporter는 OS/per-core/MemAvailable/disk/mountpoint. metrics-server는 별도 Metrics API 용도다.
3. **cluster마다 Prometheus 필요 여부:** 필수 아님. 중앙 Wall+필요 exporter/기존 endpoint로 구성 가능하나 안전한 중앙 scrape와 모든 목표는 아직 실증되지 않았다.
4. **현재 막힌 범위:** CCVM Node 직결/전용 인증, 현 Proxy 보안 적합성, loopback component의 중앙 접근, PVC/CSI 사용량, 독립 Container 통신·실제 Flow, 미설치 exporter 지표.
5. **최소 구성·개발:** 정상 TLS/제한 인증/안전한 경로, KSM+Node OS exporter, Control Plane/PVC의 부족 경로, 식별자·Target·회전·용량 관리, 정확한 PromQL·dashboard·alert·결측 표현. 이번에는 구현·배포하지 않았다.
