# 오더 QA40 재개

**MSG0585 · 연구/유지보수용 IA 저장소.** 일반 채팅의 첫 메시지는 “오더 QA40 잔여 배포를 이 문서에서 재개”와 이 파일 링크면 충분하다. 운영 사용자 댓글을 쓰거나 해결된 원문을 다시 읽을 필요가 없다.

- **선행 확인** — [QA39 PR](https://github.com/ydh1121/order-ia-portal/pull/39)의 실제 병합 SHA·tree 및 `order-ia-portal` Pages의 동일 SHA 배포 상태를 확인한다. QA39 PR head와 main merge SHA는 별개다.
- **소스** — `prep/qa40-on-final-qa39-20261203@6d634046`은 QA39 최종 게시 후보 `9b911479`(tree `4a7837d5`)에 고객 피드백과 메모·Figma 로딩 복구를 통합한 소스다. 최종 QA39 main을 부모로 이 둘 사이의 변경만 3-way 적용한다. 최종 QA39의 상품 코드·두 보존 archive·늦은 메모/Figma 복구·테스트를 유지한다. 최종 pack·두 catalog와 이전/현재 shell hash는 실제 자산으로 확인한다. `work/qa-feedback-integration-20261203@0792fc77`에 독립 피드백 소스가 있다.
- **재현 완료** — [이전 후보에서 실제 Chrome 포함 1,034/1,034](https://github.com/ydh1121/order-ia-portal/actions/runs/47095028205), [최종 호스트와 승인본 12쌍 일치](https://github.com/ydh1121/order-ia-portal/actions/runs/47099137066), [계산기 54캡처·복구·Worker 크기](https://github.com/ydh1121/order-ia-portal/actions/runs/47092043696), [초안·메모·핀·HTML 다운로드](https://github.com/ydh1121/order-ia-portal/actions/runs/47097283913). 마지막 검사에는 QA39의 후속 소스 `773b71ae`가 포함된다. 새 최종 부모에서 검증을 다시 수행한다.
- **후보와 원본** — `prep/qa40-stage-source-template@a61e83e7`의 stage-source와 `prep/qa40-original-selection-capture@2d57f8f0`의 scope/select/capture 템플릿을 사용한다. 실제 baseline SHA/tree와 생성된 `work/qa40` SHA를 고정한다. scope-only 결과의 count·SHA를 사용해 12개 shard와 두 개의 QA39 원본 cohort를 확인한다. [원본 선택 검증](https://github.com/ydh1121/order-ia-portal/actions/runs/47093725390)
- **양수 캡처** — `prep/qa40-positive-capture-reader@81c92604`의 `scripts/r3/prepare-qa40-captured-reader.mjs`에 archive head·실제 receipt 경로·정확한 SHA256를 제공한다. 검증 후 `--apply`로 기존 응답 조회기에 연결하고 private delivery를 생성한다. 캡처 0건이면 연결 절차를 건너뛴다. [Node/Worker 원본 바이트 검증](https://github.com/ydh1121/order-ia-portal/actions/runs/47097587881)
- **최종** — [stage → 전용 후보 ref → 정식 검사 7개 → verified/save](https://github.com/ydh1121/order-ia-portal/blob/56c09b03d1173f15f918c5b4f05ce0a244a966b2/.github/qa40-templates/FINAL.md). QA40 PR의 실제 후보와 검사 SHA를 맞춘 뒤 QA main 병합 및 Pages 동일 SHA 성공을 확인한다. D1 접근/운영 영수증은 별도로 기록한다. QA40 D1 main 영수증 키는 `MSG0585-R3-20261203-CUSTOMER-FEEDBACK-01:main`이다.

- **배포와 별도인 실제 복구 조건** — 허가된 QA 저장소에서 마이그레이션 0023~0025의 `order_recovery_attempt`, `order_recovery_challenge`, `order_recovery_credential`, `order_recovery_document` 테이블·인덱스와 역할을 확인한다. 고객 계정/문서 내용을 읽을 필요가 없다. D1 한도 시 Pages 배포 영수증과 스키마 확인 대기를 구분한다. OAuth의 허용 audience/계정, 웹 인증 RP/신뢰 origin 및 가입자 본인의 실제 등록, 문서 검토용 비공개 저장소·승인 심사자·서버 전용 모델 설정/비용 한도는 별도 운영 조건이다. 외부 키·실문서·유료 호출 없이 구성 확인 가능 범위만 기록한다.

**실제 진행 위치** — QA39 병합 `d69ea08a707f45fe2310cf6ca52714477dcd78be`, Pages `dcdc120b-5b24-4507-bf04-d8034e90193d` 배포 성공. QA40 source `95cd61bf` → 검증된 `work/qa40@69556f2e`. [75,304개 원본 scope](https://github.com/ydh1121/order-ia-portal/actions/runs/47102533561)·[후보 빌드](https://github.com/ydh1121/order-ia-portal/actions/runs/47102542259) 완료. 실제 12분할 selection의 verification SHA는 `d4f170e0`이다.

현재 이 기록은 QA40 정식 배포 전이다. 실제 사람의 패스키·사업자등록증이나 유료 모델 호출·실기기 푸시 수신은 위 CI에서 확인하지 않았다.
