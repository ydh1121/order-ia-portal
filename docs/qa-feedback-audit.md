# QA 미해결 피드백 이어보기

유지보수 QA의 작업 기준은 `MSG0585-R3`이다. 2026년 12월 2일에 확인한 QA 이벤트 커서는 **724**다. 이때 활성 제품 피드백은 137건이었다. 로그인한 프로젝트 담당자의 세션 쿠키를 `ORDER_QA_SESSION_COOKIE` 환경 변수로 전달한다. 출력에는 프로젝트 피드백 원문이 포함되므로 비공개 작업 위치에서 실행한다.

```sh
node scripts/r3/read-open-feedback.mjs --state /private/order/qa-handoff.db --from 724
node scripts/r3/read-open-feedback.mjs --state /private/order/qa-handoff.db
```

현재 미해결 전체를 처음 작성해야 하는 새 프로젝트 인수에만 `--initial`을 사용한다. 평소에는 마지막 커서 이후 바뀐 사용자 의견·재개·후속 지시만 읽는다. 해결·삭제·퇴역 항목은 상태 전환만 전달한다. 변경이 없으면 빈 배열을 반환한다. 기존 QA의 전체 기록, 과거 보존본, 승인과 메모는 QA 화면에서 계속 볼 수 있다.

서버의 `GET /api/ia/r3-qa/feedback-audit`는 읽기 전용이다. 클라이언트는 모든 페이지를 같은 상한 커서로 받으면 배치와 다음 커서를 한 SQLite 트랜잭션에 기록한다. `--report-only`는 커서를 올리지 않는다. 동시에 시작한 두 작업 중 나중 것이 앞선 커서를 덮어쓸 수 없다. 장애 뒤에는 같은 명령을 다시 실행한다. 새 방에는 DB 파일이나 마지막 성공 커서를 비공개 인계한다. QA 커서·Figma 스레드의 변경 시각/ID·Git 커밋은 각자의 기준점을 유지한다.
