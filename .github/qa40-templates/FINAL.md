# QA40 최종 후보 검증 인계

#39가 IA main에 병합된 뒤 selection과 capture가 확정한 run을 사용한다. 원본 두 워크플로의 승인본은 `prep/qa40-original-selection-capture` 커밋 `2d57f8f0`이다. 실제 scope에는 정규·추가 화면과 이전 판의 편집 원본이 모두 들어간다.

실행을 승인할 때 이 디렉터리의 `final-gates.mjs`를 같은 경로에 유지하고, `final-publish.yml`을 전용 `verify/qa40-final-publish` 브랜치의 `.github/workflows/qa40-final-publish.yml`에 둔다. 이 브랜치에 올릴 `.github/qa40-final-input.json`에는 다음 값이 필요하다.

| 필드 | 값 |
| --- | --- |
| `mode` | `stage`, `verified`, `save` 중 하나 |
| `sourceSha` | 실제 `work/qa40` 현재 전체 커밋 SHA. 보존한 capture가 있으면 그 커밋의 후손이어야 한다. |
| `selectionRunId`, `captureRunId` | 승인된 두 워크플로에서 성공한 실제 Actions run ID를 문자열로 입력 |
| `sealedSha`, `officialRunId` | `verified`와 `save`에서 필요. 생성물이 반영된 후보의 전체 SHA와 후보에서 통과한 공식 `IA private QA` run ID |

`stage`는 실제 #39 병합·보존 SHA, 직접 열리던 과거 화면의 원문 바이트, 합쳐진 대상 목록, Worker 원 multipart 및 네 비공개 바이너리를 검증한다. `qa40-final-generated`에 patch, 전체 생성 트리 SHA와 검토 대상 식별자를 담는다. `verified`는 같은 전체 트리가 `sealedSha`와 일치하고 그 커밋의 정식 7개 검사가 모두 성공해야 통과한다. 생성물이 바뀔 때 `sealedSha`는 `sourceSha`의 직계 자식이다.

`save`는 위 조건에 현재 work 브랜치 SHA 확인을 더해 검증된 커밋으로만 fast-forward한다. IA main 병합, 제품 반영, Cloudflare 실제 배포 상태 확인은 릴리스 담당자가 관리한다. 스크립트의 SQLite와 Chrome 검사는 기존 운영 고객 데이터에 접근하지 않는다.

## stage에서 공식 7개 검사로 넘기기

`stage`가 완료되면 생성 작업 로그의 `qa40-tree.json` SHA-256과 artifact의 `sealedTree`를 기록한다. 승인 시 `verify/qa40-export-candidate`에 이 디렉터리의 두 .mjs와 `export-candidate.yml`을 올린다. 실행용 YAML 경로는 `.github/workflows/qa40-export-candidate.yml`이다. `.github/qa40-export-input.json`에는 문자열 `stageRunId`, `stageRunAttempt`, `stageWorkflowSha`, `sourceSha`, `sealedTree`, `receiptSha256`가 필요하다. 작업은 성공한 stage의 출처·12개 이력 검사·패치와 원본 커밋을 대조하고 전용 `candidate/qa40-<소스 앞 12자리>-<트리 앞 12자리>` ref를 한 번 생성한다. 같은 이름이 있으면 실제 Git 부모와 전체 트리를 검사한다.

Actions 요약에 기록된 `candidateRef`로 공식 검사를 실행한다. 예를 들어 `gh workflow run ia-r3-checks.yml --ref "$candidateRef" --repo ydh1121/order-ia-portal`을 사용한다. 후보를 main 대상 PR로 열어 같은 검사를 받을 수도 있다. 해당 run의 `head_sha`가 요약의 전체 `candidateSha`와 일치하고 7개가 모두 성공하면, 기존 `sourceSha`를 유지하며 `sealedSha=candidateSha`, `officialRunId=<성공한 run ID>`로 `verified` 또는 명시 승인된 `save`를 실행한다. 후보 ref만 만들어진 상태는 인계 기록에 ‘공식 검사 대기’로 남긴다.
