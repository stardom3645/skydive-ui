# Wall Kubernetes 모니터링 고도화 — 4단계 중앙 Prometheus 스토리지 및 확장성 검증

검증일: **2026-11-13, Asia/Seoul**. 대상: CCVM `10.10.31.10`, 기존 Wall Prometheus HTTP `3001`.

## 01. 개요

**최종 판정: BLOCKED — 현재 TSDB의 WAL checkpoint/정리 실패를 안정화한 뒤 Kubernetes 운영 수집을 확대해야 한다.**

기존 50개 Target은 정상 수집 중이다. 그러나 최근 로그에서 WAL 세그먼트 `00000611`의 `unexpected full record` 오류로 checkpoint 생성과 WAL truncation이 반복 실패한다. 정상 수집과 저장소의 장기 건전성은 별도로 평가해야 한다.

이번에 확인한 중요한 구성 정정은 다음과 같다.

- **실제 설정 확인:** `/nfs/prometheus`는 CCVM의 **로컬 XFS/LVM**이다. Prometheus가 NFS 클라이언트 마운트에 직접 쓰는 구성이 아니다.
- **실측:** 같은 `/nfs` 파일시스템을 Mold Secondary/Primary Storage·Loki와 공유한다. 약 349.83GiB 중 308.04GiB 사용, 41.79GiB 여유다.
- **실측:** WAL 디렉터리 지표는 약 51.7GiB다. 별도 루트 파일시스템에 보존된 70개 WAL 링크 대상 약 7.33GiB까지 합하면 **WAL 관련 논리 파일 총량은 약 59.05GiB**다.
- **확인된 장애:** WAL checkpoint 읽기 오류와 정리 실패. **미검증:** 손상의 최초 원인, 과거 보존/링크 작업 주체·방법, 하부 Glue 디스크의 현재 구성과 지연.

**권장 순서:** 현재 Wall·로컬 XFS 구조를 유지하며 WAL 복구·보존 계획을 먼저 검증하고, 장기적으로 Prometheus 전용 Glue 블록/XFS 분리안(B)을 조건부 검토한다. 현재 자료만으로 즉시 이전할 필요성이나 성능 향상을 확정할 수 없다.

### 증거 구분 및 작업 제한 준수

| 분류 | 의미 |
|---|---|
| 실측 | 이번 운영 조회 API·프로세스·파일 메타데이터·로그에서 직접 확인 |
| 실제 설정 확인 | 실행 인자, status flags, mount/export, unit 등의 적용 상태 |
| 계산 기반 추정 | 실측 스냅샷과 명시적 가정으로 산정. 부하 시험/수집 성공을 뜻하지 않음 |
| 미검증 | 인증·기간·접근 범위가 부족하거나 이번 금지 범위로 실행하지 않은 항목 |

문서만 작성했다. 운영 소스·설정 변경, Restart/Reload, 패키지/Exporter 설치, Kubernetes·RBAC·인증서·마운트·방화벽 변경, 데이터 복사·삭제·이동, WAL 복구, Snapshot 생성은 하지 않았다. 전체 NFS 재귀 탐색·대규모 du·장시간 부하 시험도 하지 않았다. 기존 HTTP·포트·배포 방식을 기준으로 분석했다.

## 02. 기존 ABLESTACK Wall 구성

기존 보고서 [중앙 수집 가능성](WALL_KUBERNETES_SCRAPE_FEASIBILITY.md)와 [상세 메트릭 3단계](WALL_KUBERNETES_METRICS_CAPABILITY.md)를 먼저 읽었으며 수정하지 않았다.

현재 확인한 제품 구성은 다음과 같다.

```text
CCVM Wall Prometheus → /nfs/prometheus → 로컬 XFS /dev/mapper/rl-nfs
                                            ├─ /nfs/secondary → NFS 제공 → Mold
                                            ├─ /nfs/primary
                                            └─ /nfs/loki
추가 WAL 70개 → 심볼릭 링크 → /var/lib/ablestack-space-preserved/... (로컬 root XFS)
```

Mold는 클라우드/Kubernetes 관리, Netdive는 토폴로지, Wall은 모니터링, Glue는 스토리지 역할이다. 클러스터별 Prometheus를 설치하지 않고 중앙 Wall을 재사용하는 목표는 유지한다. 실제 Kubernetes 중앙 scrape의 성공은 아직 입증되지 않았다.

이전 실측을 이번 검증과 구분한다.

| 항목 | 이전 단계 확인 결과 |
|---|---|
| 테스트 클러스터 | `k8-kernel-update-test`, v1.34.12, Node 3대/Pod 15개 |
| kubelet | Control Plane 안에서 Proxy 9개 경로, 9,764 samples, 2,101,558 byte 확인 |
| API 공개 주소 | CCVM→`10.10.31.142:6443` TCP 및 올바른 클러스터 CA 검증 성공 |
| Node 직접 경로 | CCVM→3개 Node `:10250` timeout |
| 남은 중앙 수집 조건 | CCVM 대상 클러스터 인증, 전용 최소 권한, kubelet TLS, 실제 scrape/적재 미검증 |
| 추가 구성 | node-exporter·kube-state-metrics·metrics-server 미설치. 성공 수집으로 계산하지 않음 |

metrics-server는 Kubernetes Metrics API/top/HPA 등의 별도 용도다. 중앙 상세 Prometheus 수집을 위해 반드시 선행 설치해야 하는 구성요소로 취급하지 않는다.

## 03. Prometheus 실제 실행 환경

API 기준 13:10 KST, CCVM 프로세스/마운트 기준 13:23–13:26 KST 확인했다.

| 항목 | 실제 확인 |
|---|---|
| 버전 | Prometheus 3.5.1, revision `7d42ddfaad88c3a1fd52236e5a7707315c58e84d` |
| 실행 | systemd `prometheus.service`, root, PID `2491742` |
| Unit | `/etc/systemd/system/prometheus.service`, Restart=on-failure |
| 시작 | systemd 2026-10-22 09:48:00 KST, API 동일 시각. NRestarts=0 |
| 바이너리 | `/usr/share/ablestack/ablestack-wall/prometheus/prometheus` |
| config | `/usr/share/ablestack/ablestack-wall/prometheus/prometheus.yml` |
| TSDB path | `/nfs/prometheus` |
| 보관 | 인자 90d/60GB, 실제 flags **90d/60GiB** |
| WAL | compression=true, snappy. wal-segment-size=0B는 기본값 선택이며 실제 0-byte 세그먼트라는 뜻이 아님 |
| Block 범위 | min 2h, max 9d |
| 수집 | 13 Job / 50 Target, 모두 15s. 기존 config global timeout 10s |
| 관리 | admin-api=true, lifecycle=false. 관리 API 쓰기 요청은 하지 않음 |
| 마지막 설정 적재 | 2026-10-22 09:48:02 KST, 성공 |
| CCVM 자원 | 8 vCPU, MemTotal **15.36GiB**, MemAvailable **7.68GiB** |
| Swap | 총 16GiB, 사용 **10.11GiB**. 현재 thrashing 여부는 미검증 |
| Prometheus RSS | 짧은 관측에서 약 **1.93–2.11GiB**, ps 조회 약 1.94GiB |
| CPU | 194.68초 구간 평균 **0.0451 core**. ps 누적 평균 3.8%의 1 CPU. 피크가 아님 |

운영 unit과 monitor 배포 소스의 경로·보관 인자는 일치한다. 60GB 인자가 binary 단위로 해석되는 것을 status flags로 교차 확인했다.

## 04. Mold Secondary Storage 구조

### 실제 마운트·Export

`findmnt -T /nfs/prometheus` 결과:

```text
TARGET /nfs
SOURCE /dev/mapper/rl-nfs
FSTYPE xfs
OPTIONS rw,relatime,seclabel,attr2,inode64,logbufs=8,logbsize=32k,noquota
```

`/nfs`의 Export는 다음 적용 상태였다.

```text
/nfs <world>(async,wdelay,hide,no_subtree_check,sec=sys,rw,secure,no_root_squash,no_all_squash)
```

NFS server는 active, 지원 버전은 3/4/4.1/4.2다. 실제 Mold 측 관리 경로에 해당하는 CCVM NFS 클라이언트 마운트도 확인했다.

```text
/var/cloudstack/mnt/156788076863.3c81e697
  → 10.10.31.10:/nfs/secondary
  → nfs4, vers=4.2, hard, proto=tcp, timeo=600, retrans=2,
     rsize=1048576, wsize=1048576, sec=sys
```

이는 Secondary 경로가 NFS로 사용된다는 실제 근거다. 해당 마운트의 NFS 옵션을 Prometheus의 마운트 옵션으로 해석하면 안 된다.

| 질문 | 답 |
|---|---|
| Q1 실제 NFS mount인가? | **아니다.** Prometheus 경로는 로컬 XFS다 |
| Q2 Secondary와 관계 | `/nfs/secondary`와 `/nfs/prometheus`가 같은 로컬 LV/파일시스템에 있음. Secondary는 NFS로 제공 |
| Q3 전용 공간인가? | 공유 공간. top-level에 `loki,primary,prometheus,secondary` 확인 |
| Q4 수집 증가 영향 | 용량·I/O·CCVM/하부 디스크 장애 영역을 공유하여 Mold 스토리지 운영에 영향을 줄 수 있음 |

`lsblk`는 CCVM `vda 800G → vda3 LVM → rl-root/rl-swap/rl-var_log/rl-nfs` 구성을 보여줬다. `rl-nfs`는 350GiB다. Mold의 템플릿·ISO·스냅샷 등 Secondary 업무와 실제 객체별 사용량은 이번에 전수 조회하지 않았다. Mold UI 세션은 만료되어 API 인벤토리와 교차 확인하지 못했다.

소스 근거:

- cockpit-plugin `shell/host/ccvm_bootstrap.sh:39–47`: NFS용 LV/XFS, `/nfs` export, primary/secondary 생성.
- `python/vm/create_ccvm_xml.py:133–160`: HCI에서 RBD `rbd/ccvm`, 다른 배포 모드의 이미지 경로 분기.
- `python/vm/ccvm_secondary_resize.py`: 공유 CCVM 디스크/rl-nfs 확장 및 HA 제어를 포함.

**현재 하부 디스크가 실제 RBD인지 미검증**이다. 접속한 `ablecube31-3`에서 `ccvm` 이름의 libvirt domain 조회는 없음을 반환했다. 제품 소스의 HCI 분기를 현재 실행 디스크로 단정하지 않는다.

## 05. WAL 51.5GiB 상세 분석

### 크기의 정확한 의미

메트릭 `prometheus_tsdb_wal_storage_size_bytes`는 WAL 디렉터리 크기다. TSDB 전체 크기나 일일 WAL 쓰기량이 아니다. 13:10에는 **55,495,827,499 byte = 51.68GiB**, 13:28에는 **55,537,027,031 byte = 51.72GiB**였다.

3.5.1의 [WAL 구현](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/tsdb/wlog/wlog.go)은 디렉터리 크기를 조회하며, [DirSize 구현](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/tsdb/fileutil/dir.go)은 심볼릭 링크의 목적 파일 내용을 따라 합산하지 않는다. 이번에는 다음 70개 링크 대상을 별도 stat하여 누락분을 확인했다.

| 13:24 KST 파일 메타데이터 실측 | 논리 byte | 의미 |
|---|---:|---|
| WAL 일반 파일 500개 | 55,508,630,456 | `00000680–00001179` |
| checkpoint.00000609 | 19,693,568 | 파일 1개, 마지막 변경 10/23 04:00:02 KST |
| WAL 링크 70개 자체 | 5,390 | `00000610–00000679`, 링크 대상 크기는 아래 별도 |
| WAL 디렉터리 합계 | **55,528,329,414 (51.715GiB)** | 비동시 조회 시각 차이를 고려하면 내부 지표와 정합 |
| 외부 링크 대상 70개 | **7,871,856,640 (7.331GiB)** | 일반 디렉터리 합계 지표에서 제외됨 |
| WAL 관련 전체 논리 파일 | **63,400,186,054 (59.046GiB)** | 위 WAL 디렉터리와 외부 대상 합계 |

총 **570개 segment 경로**와 checkpoint 1개다. 외부 대상은 모두 존재했다. 상위 보존 디렉터리는 다음 세 곳이며, 모두 `/dev/mapper/rl-root`의 로컬 XFS에 속한다.

- `/var/lib/ablestack-space-preserved/sp07-1501-20261027/prometheus-wal`
- `/var/lib/ablestack-space-preserved/sp11-1505-20261027/prometheus-wal`
- `/var/lib/ablestack-space-preserved/sp13-1507-20261028/prometheus-wal`

`00000611`의 링크 자체 mtime은 10/27 10:10:43, 대상 파일 mtime은 10/23 04:00:01이었다. **mtime만으로 손상 발생 시각·원인이나 작업자를 확정할 수 없다.** 이번에는 파일 내용과 WAL binary를 읽거나 검증 도구로 재생하지 않았다.

### 확인된 반복 실패

조회 범위는 최근 48시간·최대 300개 journal 항목이었다. 실제 반환은 46개, ERROR 6개로 **11/13 02·04·06·08·10·12시**에 같은 오류가 반복됐다.

```text
WAL truncation in Compact: create checkpoint: read segments:
corruption in segment /nfs/prometheus/wal/00000611
at 19988623: unexpected full record
```

최근 checkpoint 시도는 `from_segment=610`, `to_segment=987`이었으며 같은 손상 지점에서 중단됐다. [해당 버전 Head 구현](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/tsdb/head.go)은 checkpoint 오류를 반환하면 뒤의 WAL Truncate로 진행하지 않는다. **이 실행 오류가 오래된 WAL을 회수하지 못하고 누적시키는 직접 원인이라는 근거가 있다.**

반면 12시 신규 block 쓰기(약 0.833초), Head GC(약 0.042초), 08시 block 병합(최대 관측 14.65초)은 성공했다. 모든 block 생성·병합이 정지한 상태로 표현해서는 안 된다.

| 내부 누적 지표 | 13:10 값 | 해석 |
|---|---:|---|
| checkpoint_creations_total / failed_total | 266 / **256** | 대부분의 checkpoint 시도 실패 |
| compactions_total / failed_total | 398 / **256** | WAL truncation 단계 오류를 포함 |
| head_truncations_total / failed | 266 / 0 | 메모리 Head GC 성공이 WAL 회수 성공을 의미하지 않음 |
| wal_truncations_total / failed | 10 / 0 | checkpoint 전단에서 중단되어 Truncate 호출까지 가지 않을 수 있음 |
| wal_writes_failed_total | **1,350** | 누적 실패 원인/발생 시각은 미확정 |
| wal_corruptions_total / runtime corruptionCount | 0 / 0 | checkpoint 읽기 오류 로그를 부정하는 전역 무결성 보증이 아님 |

13:11:58–13:15:12에는 실패 counter 증가가 없었다. 2시간 주기의 실패를 포함하지 않은 194.68초 구간이므로 “문제가 해소됐다”는 의미가 아니다.

**손상의 최초 유발 원인은 미검증**이다. 과거 공간 부족, 파일 수정/이동, 비정상 종료, 하부 I/O 또는 기타 원인 중 무엇인지 확인되지 않았다. NFS가 손상을 일으켰다고 결론 내릴 근거도 없다. WAL 수동 삭제·링크 변경·강제 checkpoint·서비스 재시작은 실행하지 않았다.

## 06. TSDB 및 파일시스템 상태

### 파일시스템 실측

| 항목 | 값 |
|---|---:|
| `/nfs` 전체 | 375,626,137,600 byte = **349.83GiB** |
| 사용 / 여유 | **308.04 / 41.79GiB** (df 반올림 89% 사용) |
| inode 총 / 사용 | 87,649,056 / 11,712 (**0.0134%**) |
| 외부 WAL 대상의 `/` | XFS, df 약 383GiB 총 / 247GiB 사용 / 137GiB 여유 |
| 파일시스템 read-only 또는 inode 고갈 | 해당 마운트/메타데이터에서는 관측되지 않음 |
| 장치 I/O latency·오류/Glue health | 이번 검증에서 미확인 |

### TSDB 구성 실측

| 구성 | 논리 byte | 할당 byte |
|---|---:|---:|
| WAL 일반 파일 | 55,508,630,456 | 55,513,726,976 |
| checkpoint | 19,693,568 | 19,693,568 |
| 영구 block 5개 | **3,868,445,133** | 3,868,499,968 |
| chunks_head 2개 | **83,438,947** | 134,086,656 |
| queries.active / lock | 20,001 / 0 | 20,480 / 0 |
| 링크 자체 | 5,390 | 0 |
| `/nfs/prometheus` 파일 합계 | **59,480,233,495 = 55.395GiB** | **59,536,027,648 = 55.447GiB** |
| 외부 WAL 대상 포함 | **67,352,090,135 = 62.727GiB** | 별도 root에 7,871,856,640 추가 |

디렉터리 inode 자체·XFS 메타데이터 등은 위 파일 합계에서 제외된다. 메타데이터 조회는 TSDB 경로와 확인된 링크 70개에 한정했고, 일반 metadata 예산 6,000개/5초·제한 깊이로 수행했다. 초기 집계가 건너뛴 링크는 별도 stat으로 보완했으며 전체 NFS의 다른 데이터를 탐색하지 않았다.

5개 block의 `meta.json`만 읽어 합산한 sample 수는 **3,649,946,259**다.

- 전체 block byte/sample: **1.060 B/sample**
- 최근 level-1 2시간 block 4개: **1.624 B/sample**
- 현재 영구 block 시간 범위: **11/06 09:00 KST–11/13 11:00 KST, 약 7.08일**

현재 90일 데이터가 보관된 상태가 아니다. 실제 과거 block 삭제 이력이 없어 7.08일만 남은 원인을 전부 확정할 수는 없다. 다만 90d와 60GiB 중 먼저 적용되는 보관 제한, 대형 WAL이 block 보관 예산을 잠식하는 구조를 함께 고려해야 한다. size retention은 WAL/head도 산정하지만 삭제 대상은 영구 block이다. NFS 미지원·보관 동작·용량 산식은 [3.5.1 저장소 문서](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/storage.md)를 기준으로 확인했다.

현재 WAL 기록률이 계속 회수되지 않는다는 가정에서 **약 3.14GiB/일** 증가한다. `/nfs` 여유/이 값은 약 **13.3일**이다. 다른 업무 쓰기·block 삭제·관측 구간 변화·실제 회수 여부를 제외한 산술값이므로 “13일 안전”이나 실제 고갈 예정일로 사용할 수 없다. 약 60GiB 한도는 전체 파일시스템의 quota도 아니며, 외부 링크 대상 크기를 제대로 대표하지 못한다.

## 07. 현재 Prometheus 수집 부하

### 짧은 구간 실측

관측: **13:11:58.051–13:15:12.732 KST, 194.6817초**. 자연 운영 중 누적 counter 2점을 비교했으며 부하를 만들지 않았다.

| 항목 | 실측 또는 counter 차분 |
|---|---:|
| samples appended | **5,998.15 samples/s**, 약 5.18억/일 환산 |
| series created | **1.93 series/s** |
| series removed | 관측 구간 0/s (장기 0을 의미하지 않음) |
| Head series | 13:10 90,496 → 13:28 90,935 |
| Head chunks / label pairs | 449,441 / 7,113 (13:10) |
| CPU | 평균 0.0451 core = 1 CPU의 4.51% |
| WAL record 쓰기 | **38,995 byte/s**, 3.14GiB/일 환산 |
| WAL record/sample | **6.50 B/sample**, 현재 압축된 record mix의 유효값 |
| 동시 engine query | 13:10 순간값 0 |
| WAL fsync 누적 | 0.9256초/586회, 단순 평균 약 1.58ms. 구간/p99 아님 |

샘플 생성량과 입수량의 별도 전송 중복을 측정한 것은 아니다. appended가 이 표의 ingest 기준이다. WAL record byte는 디스크 I/O 증폭·checkpoint 재기록·block compaction 쓰기를 포함하는 물리 디스크 쓰기량이 아니다.

### 기존 50 Target의 기여

13:10 조회 `sum by(job)(scrape_samples_post_metric_relabeling)` 기준이다. 현재 scraped와 post-relabel 합계가 같았다.

| Job | Target | 1회 scrape sample 합계 |
|---|---:|---:|
| cube-process-exporter | 3 | **44,129** |
| cube | 3 | **24,996** |
| libvirt | 3 | 7,231 |
| scvm | 3 | 4,283 |
| scvm-process-exporter | 3 | 3,712 |
| ccvm-process-exporter | 1 | 2,639 |
| ccvm | 1 | 1,194 |
| ipmi | 3 | 1,077 |
| blackbox-tcp | 20 | 120 |
| cube/scvm/ccvm-blackbox | 3/3/1 | 27/27/9 |
| host-license | 3 | 30 |
| 합계 | **50** | **89,474** |

89,474/15 ≈ 5,965 samples/s다. 자체 scrape 메타 시계열·시점 변화 등이 있어 counter 차분 5,998과 완전히 같은 값은 아니다. 기존 process-exporter 계열 합계 50,480으로 큰 비중을 차지한다. 구체적 group label의 churn 원인은 조회하지 않았으며 기존 지표를 삭제하지 않았다.

각 Job의 최근 15분 `up` 평균으로 본 scrape 실패율은 0%였다. 최대 관측 scrape duration은 libvirt 1.212초, cube-process 0.776초, IPMI 0.679초, SCVM-process 0.541초로 현재 timeout보다 짧았다. `up` 정상은 Blackbox의 `probe_success`나 데이터 무결성 성공을 대신하지 않는다.

## 08. Kubernetes 메트릭 증가량 예측

### 입력과 모델의 한계

**이 절은 계산 기반 추정이다. 실제 Kubernetes Prometheus scrape/적재를 수행하지 않았다.**

1. 실측 kubelet 9경로 합계 **9,764 samples/scrape**를 출발점으로 사용한다. endpoint 안에서 metric name+정규화 label set 중복은 0이었다. Node/endpoint/job/cluster를 정확히 구분하고 label 충돌 없이 ingest하면 이 시점의 series 후보는 약 9,764개다. 장기 Active Series와 동일하다고 보장하지 않는다.
2. TYPE family의 endpoint별 합계는 **1,028**이다. 같은 family가 Node/endpoint마다 반복되므로 고유 family 1,028종이라는 뜻은 아니다.
3. cAdvisor/resource는 CPU·working set·start time 등 의미상 중복이 있다. raw label key가 달라도 같은 자원을 두 번 합산하지 않도록 job/endpoint 선택이 필요하다.
4. node-exporter는 **Node당 1,000–3,000**, KSM은 **클러스터당 2,000–6,000 samples/scrape**를 민감도 분석용 예산으로 가정한다. **미설치 구성의 실측 또는 공식 보장값이 아니다.**
5. 따라서 3-Node 클러스터당 N=**14,764–24,764 series 후보/scrape**다. 현재 소규모 테스트 클러스터와 같은 구성만 복제한 가정이며 운영 Pod 수가 늘면 재산정해야 한다.
6. 레이블 `pod/container/uid/id/image/name/device/interface`와 Pod 교체, KSM labels/annotations 허용 범위가 cardinality/churn을 바꾼다. cluster는 영속 Mold Cluster ID, 객체는 원본 UID를 유지하는 기존 식별 계약을 사용해야 한다.
7. WAL 예산은 **3.25–13 B/sample**: 현재 6.50의 0.5–2배 민감도. TSDB는 현재 block 1.060/1.624를 참고한 **1–2 B/sample** 범위다. 새로운 workload/high churn에서는 이 범위를 초과할 수 있다.

산식:

```text
R = 기존 5,998.154 + 클러스터 수 C × N / scrape 간격 I
하루 samples = R × 86,400
Head 후보 ≈ 기존 90,496 + C × N          (장기 churn/Head 잔존 추가 미포함)
block GiB(D일) = R × 86,400 × D × (1–2) / 2^30
WAL 기록 MiB/일 = R × 86,400 × (3.25–13) / 2^20
```

WAL “기록/일”은 retained WAL 크기가 아니다. 정상 회수 시 체류 구간으로 산정해야 하며 **현재 checkpoint 실패를 그대로 두면 정상 용량 모델이 성립하지 않는다.**

### 12개 조건의 수집량·네트워크·WAL

아래 **samples/day/WAL은 기존 50개 Target 포함 합계**다. 네트워크는 **K8s 추가분만**이다. 기존 Target의 응답 본문 byte는 측정하지 않아 총 네트워크는 미검증이며, `기존 네트워크 + 아래 추가분`으로 읽어야 한다.

K8s 네트워크는 실측 kubelet 본문 2,101,558 byte에 Exporter 예산 5,000–15,000 × 100–400 byte/sample을 더한 **2.60–8.10MB/클러스터/회**의 비압축 본문 기준이다. HTTP/TLS 오버헤드·gzip·SD API 트래픽·전송 재시도는 제외한다.

| 클러스터 | 간격 | 합계 samples/s | 합계 백만 samples/일 | Head 후보(천) | K8s 추가 본문 MiB/s | WAL 기록 MiB/일(합계) |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 15s | 6982–7649 | 603.3–660.9 | 105.3–115.3 | 0.17–0.52 | 1870–8193 |
| 1 | 30s | 6490–6824 | 560.8–589.6 | 105.3–115.3 | 0.08–0.26 | 1738–7309 |
| 1 | 60s | 6244–6411 | 539.5–553.9 | 105.3–115.3 | 0.04–0.13 | 1672–6867 |
| 3 | 15s | 8951–10951 | 773.4–946.2 | 134.8–164.8 | 0.5–1.55 | 2397–11730 |
| 3 | 30s | 7475–8475 | 645.8–732.2 | 134.8–164.8 | 0.25–0.77 | 2002–9078 |
| 3 | 60s | 6736–7236 | 582–625.2 | 134.8–164.8 | 0.12–0.39 | 1804–7751 |
| 8 | 15s | 13872–19206 | 1198.6–1659.4 | 208.6–288.6 | 1.32–4.12 | 3715–20572 |
| 8 | 30s | 9935–12602 | 858.4–1088.8 | 208.6–288.6 | 0.66–2.06 | 2661–13499 |
| 8 | 60s | 7967–9300 | 688.3–803.5 | 208.6–288.6 | 0.33–1.03 | 2133–9962 |
| 16 | 15s | 21746–32413 | 1878.9–2800.5 | 326.7–486.7 | 2.65–8.24 | 5824–34720 |
| 16 | 30s | 13872–19206 | 1198.6–1659.4 | 326.7–486.7 | 1.32–4.12 | 3715–20572 |
| 16 | 60s | 9935–12602 | 858.4–1088.8 | 326.7–486.7 | 0.66–2.06 | 2661–13499 |

### 영구 block 30/60/90일과 CPU 참고값

**모든 저장량은 기존 50 Target 포함**이다. WAL·Head·compaction 임시 공간·파일시스템 여유·Mold/Loki 데이터는 별도다. 마지막 열은 `현재 0.0451 × R/5,998`의 단순 비례 참고치로, compaction/조회 피크가 없는 구간을 확대한 것이다. **필요 vCPU나 향후 실제 부하의 검증값으로 사용하면 안 된다.**

| 클러스터 | 간격 | 30일 GiB | 60일 GiB | 90일 GiB | CPU 단순 비례 참고(core) |
|---:|---:|---:|---:|---:|---:|
| 1 | 15s | 16.9–36.9 | 33.7–73.9 | 50.6–110.8 | 0.052–0.058 |
| 1 | 30s | 15.7–32.9 | 31.3–65.9 | 47–98.8 | 0.049–0.051 |
| 1 | 60s | 15.1–31 | 30.1–61.9 | 45.2–92.9 | 0.047–0.048 |
| 3 | 15s | 21.6–52.9 | 43.2–105.7 | 64.8–158.6 | 0.067–0.082 |
| 3 | 30s | 18–40.9 | 36.1–81.8 | 54.1–122.7 | 0.056–0.064 |
| 3 | 60s | 16.3–34.9 | 32.5–69.9 | 48.8–104.8 | 0.051–0.054 |
| 8 | 15s | 33.5–92.7 | 67–185.4 | 100.5–278.2 | 0.104–0.144 |
| 8 | 30s | 24–60.8 | 48–121.7 | 72–182.5 | 0.075–0.095 |
| 8 | 60s | 19.2–44.9 | 38.5–89.8 | 57.7–134.7 | 0.06–0.07 |
| 16 | 15s | 52.5–156.5 | 105–313 | 157.5–469.5 | 0.164–0.244 |
| 16 | 30s | 33.5–92.7 | 67–185.4 | 100.5–278.2 | 0.104–0.144 |
| 16 | 60s | 24–60.8 | 48–121.7 | 72–182.5 | 0.075–0.095 |

### 메모리 증가 예산

RSS는 sample 간격보다 series/chunk/churn·query 동시성에 크게 좌우된다. 아래는 현재 약 2.0GiB를 Head 수 비율로만 확대한 민감도 예산이다. 같은 C의 15/30/60s에 공통 적용한 거친 참고값이며 chunk 차이를 반영한 정밀 예측이 아니다.

| 클러스터 | Head 후보(천) | RSS 단순 비례 총 GiB | 현재 대비 증가 GiB |
|---:|---:|---:|---:|
| 1 | 105.3–115.3 | 2.33–2.55 | **0.33–0.55** |
| 3 | 134.8–164.8 | 2.98–3.64 | **0.98–1.64** |
| 8 | 208.6–288.6 | 4.61–6.38 | **2.61–4.38** |
| 16 | 326.7–486.7 | 7.22–10.76 | **5.22–8.76** |

이미 약 10.11GiB swap이 사용 중이다. 낮은 현재 Prometheus CPU만으로 CCVM에 자원 증설이 불필요하다고 판단할 수 없다. compaction·동시 Wall 조회·Mold 업무 피크·active swapping은 격리 실증 후 확인해야 한다.

### Control Plane 전체 수집은 별도 대형 프로파일

위 12행은 kubelet+계획 Exporter 범위다. 이전 실측 API server **33,552**와 etcd **1,484**를 전량 추가하면 클러스터당 **35,036 series 후보/scrape**, 본문 **5,142,424 byte/회**가 더해진다. scheduler/controller는 TLS 등 미검증으로 포함하지 않았다.

예를 들어 **8개/15s**에서는 추가 **18,685.9 samples/s**로 합계 약 **32,558–37,891 samples/s**, Head 후보 약 **488.9–568.9천**, 90일 block 약 **235.8–548.8GiB**가 된다. 본문은 앞 표에 약 **2.62MiB/s**가 추가된다. API 요청 histogram 전량 수집을 작은 부가 비용으로 취급하면 안 된다. 실제 중앙 접근 경로·인증은 별도 미해결이다.

## 09. NFS 기반 TSDB 위험 분석

**공식 지원 여부:** Prometheus 3.5.1은 NFS 기반 local TSDB를 지원하지 않는다. [공식 저장소 안내](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/storage.md)

**실제 적용성:** 현재 Prometheus 쓰기 경로는 로컬 XFS다. NFS 클라이언트 TSDB의 네트워크 파일 의미론 위험을 그대로 현재 장애 원인으로 적용하지 않는다. 제품 아키텍처상 NFS 공유 디스크와 용량·장애 영역을 함께 쓰는 위험은 남는다.

| 구분 | 평가 |
|---|---|
| A 공식 지원 밖의 구조적 위험 | 향후 TSDB를 실제 NFS mount로 옮기면 지원 밖. 원격 단절, 파일 일관성·sync·lock·rename 동작과 복구 위험을 검증해야 함 |
| B 현재 확인된 이상 | 로컬 XFS 위 WAL 읽기 손상, checkpoint/truncation 반복 실패, 공유 공간 89% 사용, 외부 WAL 링크로 크기 산정·백업 복잡화 |
| C K8s 증가로 악화 가능 | 회수 실패 중 WAL 증가, compaction 임시 공간/I/O, Mold 템플릿·Secondary 작업/Loki와 자원 경합 |
| D 아직 확인하지 못한 위험 | 실제 Glue health, fsync tail/p99, 디스크 오류 이력, 정전 시 cache/flush 보장, CCVM HA 복구 시험, 백업 복원 성공 여부 |

Export의 `async`·`no_root_squash`·world 범위는 **NFS 클라이언트의 노출·내구성 측면 검토 대상**이다. 이 옵션이 Prometheus의 로컬 fsync를 비동기로 바꾸는 것은 아니다. 공유 export 아래 TSDB 경로가 있어 의도치 않은 원격 접근·수정 가능성을 권한/접근 정책 측면에서 추후 확인해야 한다. 이번에는 변경하거나 원격 쓰기를 시험하지 않았다.

현재 NFS I/O latency를 측정하지 않았다. Prometheus WAL fsync 누적 평균 1.58ms를 NFS 지연 측정값으로 사용하지 않는다. CCVM NFS server 장애는 Mold client에 영향을 주며, Prometheus는 같은 CCVM/디스크 고장과 재부팅 영향을 공유한다. 원격 NFS 세션 단절만으로 현재 로컬 TSDB 쓰기가 직접 timeout한다고 단정하지 않는다.

## 10. 저장 구조 개선안 비교

A는 이번에 확인된 실제 구조에 맞춰 “공유 NFS 제공 영역의 로컬 XFS 유지”로 평가한다.

| 기준 | A 현재 공유 영역 유지 | B 전용 Glue 블록 + XFS/EXT4 | C 중앙 K8s 저장/Prometheus 분리 |
|---|---|---|---|
| 지원 적합성 | 실제 로컬 XFS는 NFS mount TSDB와 구분 | guest 로컬 POSIX FS 조건에 적합. cache/flush·HA 별도 검증 | 분리 instance도 적합한 로컬 FS 필요 |
| 안정성 | 공유 용량·I/O·CCVM 장애 영역, WAL 문제 우선 복구 | 용량/쓰기 경로 격리 개선. 같은 Glue면 하부 장애는 공유 | 기존 Wall의 TSDB 장애 영역 일부 분리. 관리 요소 증가 |
| 성능 | 현재 baseline 있음. NFS 때문이라는 결론 없음 | 전용 volume만으로 속도 향상 보장 없음. 실제 IOPS/latency 검증 | query/compaction 분리 여지, 병합 조회/운영 비용 |
| 용량 | 41.79GiB 공유 여유, quota=60GiB도 WAL 회수 보장 못함 | 전용 예산과 증설 정책 수립 가능 | K8s 별도 retention/용량 책정 |
| 복구/백업 | 현재 외부 WAL 링크와 공유 경로 포함 계획 필요 | 독립 데이터셋으로 보존/복원 범위 명확 | 두 시스템 백업·경보·복원 필요 |
| 구축/유지보수 | 변경 적지만 경합/용량 감시 지속 | 디스크 연결, HA·패키징·mount 순서 검증 필요 | 가장 큰 운영 복잡도와 리소스 증가 |
| 기존 서비스 영향 | 복구 조치 승인 필요 | 데이터 이전/설정 적용 시 영향 계획 필요 | 기존 Wall 유지 가능하나 datasource/query 연동 설계 필요 |
| 8개 이상 | 현 60GiB·90d 보장 어려움 | 저장량 실측 후 전용 용량 계획에 유리 | 대형 Control Plane 수집·query 분리 필요 시 검토 |
| 제품 아키텍처 | 현재 구조 보존 | CCVM/Glue 설계에 맞춘 확장 필요 | 중앙형 목표는 유지하나 별도 서비스 운영 부담 |

**조건부 권장안은 B**다. 근거는 NFS 자체가 아니라 **Mold와의 용량·I/O 경합 분리, 명확한 데이터/백업 경계**다. 먼저 A에서 WAL 안정화와 실증 측정을 수행하고 그 결과로 분리 여부/용량을 확정한다. C는 B와 수집 정책 최적화만으로 부족하거나 장애/조회 분리가 필요한 경우에 비교한다.

### 전용 디스크의 Mold·Glue·CCVM 관점

소스에서 HCI CCVM은 libvirt/HA 관리와 RBD root image 경로를 사용한다. 일반 Mold tenant VM의 볼륨 attach 절차로 이 CCVM을 바로 다룰 수 있다고 확인하지 않았다. 가능한 설계는 별도 Glue RBD를 CCVM virtio disk로 제공하고 guest XFS/EXT4로 마운트하는 방식이지만 **미구현·미검증 제안**이다.

모든 HA 대상 host의 접근, fencing/단일 writer, 영구 domain 정의, boot/mount와 Prometheus 시작 순서, 백업/restore, Ceph auth 범위, package 업그레이드 시 설정 보존을 확인해야 한다. 기존 Secondary resize 도구는 CCVM HA 중지·디스크/LV 확장을 포함하므로 이 작업의 조회 도구로 실행하지 않았다.

## 11. 기존 데이터 마이그레이션 고려사항

**절차 제안만 작성했다. Snapshot 생성도 데이터 쓰기이므로 이번에는 실행하지 않았다.**

1. **선행 복구 계획:** WAL `00000611` 손상 범위, 모든 외부 링크 대상, 현재 block/Head 보존 가치와 복구 목표(RPO/RTO)를 확정한다. 현재 원본에 진단/수리 도구를 적용하지 않는다. 변경 승인을 받은 후 격리 복제본에서 재생/복원 가능성을 검증한다.
2. **백업 기준:** 성공적인 backup/restore 증거를 먼저 확보한다. 실행 중 전체 디렉터리 단순 복사는 여러 시점의 WAL/Head/block이 섞일 수 있다. 링크 자체만 복사하면 외부 대상 7.33GiB가 빠질 수 있다.
3. **Snapshot 검토:** [3.5.1 API](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/querying/api.md)의 snapshot은 POST/PUT 관리 API이며 데이터 경로에 snapshot을 생성한다. 현재 admin API가 켜져 있어도 사용 승인을 뜻하지 않는다. 손상 상태의 성공 여부·추가 공간·Head 포함 범위는 사전 검증이 필요하다.
4. **이전 승인/일정:** 쓰기 일관성을 보장하는 최종 전환 구간, 서비스 정지 필요 시간, 수집 공백 및 Wall 과거 조회 영향을 산정한다. 중단 필요 여부/시간은 이번에 확정하지 않았다.
5. **목적지 검증:** 전용 볼륨·권한·가용 용량·동일 Prometheus 버전·mount ordering·단일 writer·HA 재시작 경로를 검증한다.
6. **이전 후 검증:** block 시간 범위/메타와 대표 시계열 전후 값, 50 Target, WAL replay, 최소 2회 checkpoint/회수 주기, 디스크 증가율, Grafana 조회·경보를 확인한다. 살아 있는 같은 TSDB를 두 프로세스가 공유하지 않는다.
7. **롤백:** 원본 보존 및 이전/이후 데이터 차이의 취급 기준을 확정한 뒤, 승인된 중단 구간에 원래 경로·unit·mount/HA 정의로 복구한다. 새 저장소에서 발생한 데이터의 자동 병합을 전제하지 않는다.
8. **Mold 보호:** shared `/nfs` 전체 변경/중단은 Secondary·Primary·Loki에도 영향을 줄 수 있다. Prometheus 전용 작업과 CCVM 전체 HA/디스크 작업의 영향 범위를 구분한다.

monitor `python/config_wall.py:616`의 초기 설정 경로에는 **기존 TSDB 경로 삭제 동작**이 있다. update 경로도 Prometheus/관련 서비스 재시작을 수행한다. 저장소 점검·시험용으로 초기화/일괄 업데이트 스크립트를 실행하면 안 된다. 이번에는 파일만 읽었다.

## 12. Kubernetes 1/3/8/16개 확장성 평가

현재 WAL 장애가 미해결이므로 **운영 Prometheus에 신규 Target을 넣는 판단은 모두 보류**한다. 아래는 복구·수집 경로 검증 후의 조건부 평가다.

| 규모 | 기술·자원 평가 | 선행 조건 |
|---|---|---|
| 1개 | kubelet+Exporter 계획 기준 +246–1,651 samples/s(간격/예산에 따라), RSS 증가 예산 0.33–0.55GiB. 제한 실증 후보 | WAL 복구 검증, 별도 데이터 경로, TLS·인증·RBAC, baseline 비교 |
| 3개 | series 13.5–16.5만 후보. shared CCVM에서 피크/IO 경합 측정 필요 | 1개 실증 성공과 exporter 실제 cardinality 확인 |
| 8개 | 15s 합계 13,872–19,206 samples/s, RSS 참고 4.61–6.38GiB. 90d block 100.5–278.2GiB | 현 60GiB로 90d 보장 불가. 전용 용량/정책, HA와 동시 조회 검증 |
| 16개 | 15s 21,746–32,413 samples/s, RSS 참고 7.22–10.76GiB, 90d block 157.5–469.5GiB | 현재 available memory에 비해 증가 상단이 큼. 전용 자원·정책·B/C 재평가 |

위 메모리/CPU는 용량 예약 보장값이 아니다. 특히 전 Control Plane 수집은 절08의 별도 큰 프로파일로 다시 계산해야 한다.

기존 50 Target만 현재 속도로 90일 보관해도 block 단순 예산은 **43.4–86.9GiB**다. 90일 전체 보관 여부는 sample 특성·size retention에 달려 있다. 8개/30s에서도 block 90일 **72.0–182.5GiB**, 8개/60s는 **57.7–134.7GiB**로 현재 60GiB 보관 한도와 충돌할 수 있다.

실제 디스크 필요량은 `목표 block + 정상 WAL/Head 피크 + compaction/backup 여유 + FS 예비 공간`이다. 20–30%의 여유 예산을 초기 계획에 추가하되, 현재 WAL 59GiB를 정상 steady-state값으로 간주하지 않는다. shared 공간에서는 Mold/Loki가 요구하는 여유를 별도 확보해야 한다.

## 13. 권장 수집 및 저장 정책

**설정 변경 없이 정책만 제안한다.** 상세 장애 분석의 품질과 실제 쿼리 사용을 확인한 뒤 적용해야 한다.

| 대상 | 초기 시험 간격 제안 | 보존/필터 원칙 |
|---|---|---|
| Container CPU/working set·throttling·Pod 네트워크 | 30s로 시작, 중요 workload만 15s 비교 | 실제 quota/limit 유무, 부모/자식 cgroup, hostNetwork 중복 고려 |
| Node CPU/memory/disk I/O·filesystem | 30s, 일부 저변동 inventory 60s | per-core/디스크·mount 식별 유지. 중복 mount/device 정리는 화면 요구 확인 후 |
| KSM Pod restart/Node condition/Deployment replica | 30–60s | 상태 변동 포착 목적 고려. 필수 UID/owner 관계 유지 |
| kubelet 내부 운영 histogram | 30–60s 또는 필요 subset | 품질 지표와 bucket 사용을 검토. 전량 무조건 제외하지 않음 |
| API server·etcd | 작은 검증된 목록부터 30–60s | API histogram만 이전 실측 7,618 samples 등. 전량 수집은 별도 예산 |
| resource vs cAdvisor | dashboard/rule별 지표 출처 지정 | 같은 CPU/memory를 무조건 더하지 않음 |
| 기존 Wall 50 Target | 현행 유지 | process-exporter cardinality/churn 원인 파악을 개선 후보로 기록 |

추가 원칙:

- `cluster_id`를 모든 신규 Target의 실제 scrape label로 넣고 node/namespace/UID/job/endpoint 경계를 보존한다. `external_labels`만으로 로컬 TSDB의 서로 다른 클러스터가 분리된다고 가정하지 않는다.
- KSM labels/annotations allowlist를 필요한 키로 제한하고 무제한 URL·요청ID·임시 이름 등은 수집 근거를 확인한다. 객체 식별에 필요한 UID를 용량만을 위해 제거하지 않는다.
- CPU throttling은 실제 quota가 있는 대상에서 검증한다. 기존 Worker의 관련 미출현을 정상 0으로 생성하지 않는다.
- Pod network는 `container=""` 샘플에 실제 데이터가 있다. `container!=""` 일괄 필터는 사용하지 않는다. hostNetwork Pod 10개 관측과 root/Pod 중복 집계를 고려한다.
- 기존 cluster에는 PVC/PV가 없어 PVC 사용량은 미검증이다. 설치 후 CSI·PVC 대표 사례로 확장한다.
- sample/body/label limit는 기준치를 관측한 후 여유와 경보를 함께 설계한다. **sample_limit 초과 시 일부만 잘리는 것이 아니라 scrape 전체가 실패**할 수 있다. [3.5.1 설정 계약](https://raw.githubusercontent.com/prometheus/prometheus/v3.5.1/docs/configuration/configuration.md)
- cluster별 series/sample/응답 byte/churn/실패율 budget과 Target 자동 추가·제거를 실증한다. 9,764 스냅샷을 모든 운영 클러스터에 고정 적용하지 않는다.
- 필요한 장애 분석 메트릭을 유지하고 query/recording rule로 사용 의도를 명확히 한다. recording rule은 원본 ingest 자체를 줄여주지 않는다.
- 보관 기간은 90일 요구/현 60GiB와 합의해 정하고 경보·추세 용도에 따라 원본/집계 장기 보관을 추후 비교한다.

## 14. 운영 위험 및 사전 조치

| 우선순위 | 확인된 사실 / 미검증 | 다음 조치 제안 |
|---|---|---|
| **P0** | 손상된 WAL 읽기로 checkpoint·회수 반복 실패 | 운영 원본 보존, 외부 링크 포함 복구 계획, 격리 복원 검증. 별도 승인 전 수정 금지 |
| **P0** | 공유 `/nfs` 89%, free 41.79GiB | 사용량·WAL 증가율·Mold 업무 여유 경보. WAL 수동 삭제로 공간만 확보하지 않음 |
| **P0** | 중앙 인증·kubelet TLS·10250 경로 미해결 | 실제 CA/SAN·최소 권한·접근 경로 검증, 관리자 권한을 상시 scrape에 재사용하지 않음 |
| P1 | WAL 링크 70개가 다른 FS에 있음 | 원본/링크 이력과 backup·retention 산정 범위 확인 |
| P1 | CCVM swap 10.11GiB 사용 | active swap/메모리 압력·Mold/Wall 동시 피크 측정 후 자원 예약 |
| P1 | block 기간 약 7.08일, 설정 90d와 차이 | 보관 요구·size policy·삭제 이력 확인. 과거 90일 조회 지원으로 표시하지 않음 |
| P1 | 새 Job/인증파일의 package upgrade 보존 미검증 | 설치·업데이트 계약과 소유권 확인. 초기 설정 스크립트 실행 금지 |
| P2 | 전용 디스크/HA/하부 Glue health 미검증 | B 설계 검증. 저장소 변경은 별도 승인·시험 일정 |
| P2 | NFS export 보안 범위 넓음 | 별도 정책 검토. 이번 작업에서 변경하지 않음 |

기존 Target 50개 정상과 현재 WAL 손상은 동시에 성립한다. 현재 지표 수집을 중단해야 한다는 권고가 아니라 **신규 Kubernetes 운영 부하를 추가하기 전 저장 건전성을 확보해야 한다는 판정**이다.

13:28:23 KST 최종 조회에서도 50/50 up, 시작/설정 적재 시각 동일, checkpoint/compaction 실패 256, WAL write 실패 1,350이었다. 조사 과정에서 Restart/Reload/Target 추가를 하지 않았음을 실행 상태와 교차 확인했다.

## 15. 다음 단계 실제 수집 실증 계획

이 계획은 미실행이며, 설치·새 서비스·운영 설정/데이터 작업은 별도 승인이 필요하다.

1. **WAL 안정화 과제부터 분리:** 현재 원본의 보존/복원/데이터 손실 범위를 확인하고 승인된 복구를 검증한다. 최소 2회의 2시간 checkpoint 주기를 포함해 오류 재발 없음·WAL 회수·50 Target·과거 조회를 확인한다.
2. **별도 테스트 환경:** 운영 서비스/TSDB와 분리된 프로세스·데이터 경로·전용 자원으로 1개 테스트 클러스터부터 scrape한다. 운영 `/nfs/prometheus`를 마운트하거나 공유 writer로 사용하지 않는다.
3. **수집 경로:** CCVM→API 또는 승인된 직접 kubelet 경로, 양 구간 CA/SAN, 최소 권한과 credential rotation을 검증한다. `nodes/proxy`의 광범위한 권한 위험을 일반 메트릭 GET과 구분한다. TLS 검증 우회는 선택지로 두지 않는다.
4. **작은 범위부터:** 우선 kubelet의 검증된 메트릭으로 30s 비교, node-exporter/KSM은 별도 설치 승인과 실제 cardinality 확인 후 포함한다. metrics-server는 별도 Metrics API 요구로 판단한다.
5. **핵심 검증:** Target discovery와 scrape HTTP 성공, ingest label 유일성, cluster 분리·Pod UID·owner 관계, 두 번 집계되는 CPU/network 여부, Target 자동 추가/제거를 나누어 확인한다.
6. **관측 항목:** samples/s·series/churn·본문/실제 전송 byte·CPU/RSS/swap·query latency·block bytes/sample·WAL 쓰기/회수·checkpoint/compaction·가용 공간·Mold 작업 영향. 최소 두 checkpoint 주기의 자연 관측을 계획하고 무제한 부하 시험은 피한다.
7. **확장 게이트:** 1→3→8→16개 순서로 실측 예산을 갱신한다. 예산 초과/수집 실패/저장 오류/기존 Wall 퇴행 시 확대를 멈춘다. 8개 전에는 보관 기간·전용 공간·HA를 확정한다.
8. **정리/롤백 계획:** 테스트 자원과 credential을 식별해 별도 승인된 절차로 회수한다. 운영 설정을 변경한 향후 시험은 원래 config/인증경로/데이터 경로로 복귀하고, 기존 50 Target 및 Wall 조회/경보를 확인한다.

### 최종 8개 질문의 답

| 질문 | 답 |
|---|---|
| 1. 실제 WAL이 51.5GiB인가? | **디렉터리 지표는 약 51.7GiB로 맞다.** 외부 링크 대상 7.33GiB가 추가로 있어 WAL 관련 실제 논리 파일 총량은 **약 59.05GiB**. TSDB 전체와 구분 |
| 2. 현재 NFS 저장소에 장애/비정상 징후가 있는가? | Prometheus는 로컬 XFS를 사용한다. **WAL 손상으로 checkpoint/정리 반복 실패**와 공유 공간 89% 사용 확인. NFS 프로토콜이 원인이라는 근거는 없음. 하부 I/O 장애 원인은 미확정 |
| 3. 기존 자원 사용량은? | 약 6,000 samples/s, Head 약 9.1만, RSS 1.93–2.11GiB, 짧은 구간 CPU 0.045 core. CCVM 8 vCPU/15.36GiB, swap 10.11GiB 사용. 피크는 미검증 |
| 4. 1개 클러스터를 추가해도 되는가? | **운영 추가는 현재 BLOCKED.** WAL 안정화와 TLS/인증 해결 후 격리된 1개 실증을 조건부 진행 |
| 5. 8개 예상 자원은? | kubelet+계획 Exporter 15s 기준 합계 **13.9–19.2k samples/s**, Head **208.6–288.6k**, RSS 단순 예산 **4.61–6.38GiB**, 90일 block **100.5–278.2GiB**. CPU/피크·전송 총량은 실증 필요. 전 Control Plane 추가 시 별도 큰 증가 |
| 6. NFS 유지와 블록 중 장기 방향은? | 현재도 로컬 XFS다. **전용 Glue 블록/XFS 분리(B)를 조건부 권장**하며 목적은 공유 용량/I/O·백업 경계 분리. 실제 NFS mount TSDB로의 전환은 공식 지원 밖 |
| 7. 최소 개선은? | 현 Wall 구조를 유지하면서 WAL 복구 계획·외부 링크 포함 보존 범위, 공간/회수 오류 경보, cluster별 수집 예산·30/60s 정책을 먼저 검증 |
| 8. 실증 전 필수 해결은? | WAL 정합성과 회수/복원 검증, 공유 공간 여유, kubelet TLS·최소 권한·CCVM 경로, 인증정보 보존/회전, 실제 exporter cardinality·cluster label 계약 |

**시험 준비의 권장안:** 현재 구조에서 WAL 안정화 증거를 먼저 확보하고 격리된 1-cluster 실증으로 예산을 보정한다. 장기 B안 적용 여부와 용량은 그 결과 및 HA/Glue 검증으로 확정한다. 현재 운영 환경은 변경하지 않았다.

