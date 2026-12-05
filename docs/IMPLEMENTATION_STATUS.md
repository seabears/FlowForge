> **v0.8.3 변경** — 검증은 JavaScript 단독으로 실행합니다. 아래 Rust 관련 내용은 이전 버전 기록입니다.

# FlowForge v0.6.0 — 구현 현황과 확인 사항

이 파일은 **전체 확정 요구사항**(`FlowForge_FULL_REQUIREMENTS.md`)과 달리 실제 이번 배포의 상태를 보고한다. 완료라고 표시한 항목도 실제 VSCode Extension Host에서 검증된 것은 아니다.

## 구현한 기능 (코드 및 Node 기반 확인)

- **Phase 0:** 레거시 v1 → v2 데이터 메모리 변환, 승인 후 원본 백업·v2 저장, `nodes/edges/layout` 분리, 자료형·포트·참조 검증.
- **Phase 1:** 22px 정수 격자, 노드 이동·크기 조절, 겹침 거부, 팔레트/빠른 생성/연결선 + 삽입, 스마트 Flow/Data 포트, 직각 경로 탐색, 수동 경유점 추가 및 드래그.
- **Phase 2:** 사각형 영역 선택, Ctrl+A/C/V/D, 다중 이동, 내부 연결만 복사, 그룹 생성·접기/펼치기 표시 및 그룹 멤버 이동, 하위 파일 생성·열기, 영속 Undo JSON 저장/복구.
- **Phase 3:** 외부 파일 감시, 저장 상태 자동 새로고침, 편집 중 Diff 안내, 노드/연결/배치 기준 3-way 병합 선택, 저장 전 충돌 확인, 임시 파일 교체.
- **Phase 4:** 수동 구조·참조·자료형 검사, Problems 진단 출력, 안전한 표현식 평가기와 단계/되돌리기/연속 실행, 브레이크포인트/Step Over, Data 값 전달, 하위 차트 진입·복귀 시뮬레이션. Rust CLI 기본 검증 소스 및 선택적 호출 연동.
- **Phase 5:** 코드 범위 연결 명령, 속성 패널에서 소스 연결/옆 편집기 열기, 함수 심볼 우선 탐색과 범위 fallback, 저장된 소스의 변경/누락 상태 표시.
- 다크 테마, 접기 가능한 패널, 작은 편집기에서 자동 숨김, 포트 호버 표시.

## 알려진 미완성/제한 (출시 전 후속 구현/검증 필요)

- 하위 차트의 기본 진입/복귀, Data 간선 값 전파와 미초기화 상태는 구현했지만, **모든 하위 파일 상대경로·재귀/범위 변수 격리·복잡한 데이터 흐름**에 대한 테스트는 부족하다.
- 그룹 접기/펼치기와 그룹 단위 이동을 구현했지만, **그룹 복사/붙여넣기·연결선 시각화의 모든 예외·그룹 속성 편집**은 미완성.
- Visual Diff는 노드/간선 변경 목록과 충돌별 선택을 지원하지만, **그룹/변수/소스 binding 등 모든 필드에 대한 완전 3-way merge는 미구현**.
- 연결선 자동 경로가 복잡한 차트에서 제한 횟수 내에 실패할 경우 직각 fallback이 **다른 블록을 통과할 수 있음**.
- JavaScript 검증을 기본 사용하고, Rust 바이너리가 있으면 별도로 호출해 검사 결과를 추가한다. 다만 Rust는 **기본 검증 일부만 구현되어 있고 경로·시뮬레이터의 주 계산은 JavaScript에서 수행**한다.
- 브레이크포인트와 Step Into/Over 기초 기능은 구현. **Watch 입력/변수 편집 UI, 미니맵, 포트 위치 수동 재배치, Ghost 미리보기, 복잡한 경로 조절 UI**는 미완성.
- VSCode 설치·UI 조작 통합 테스트, Windows에서 VSIX 설치/업데이트 테스트, Rust `cargo` 빌드 확인은 이 환경에서 수행하지 못했다.
- 웹뷰 키 조작과 호스트 운영체제/VSCode 단축키 충돌 등 현장 사용성 확인 필요.

## 확인한 테스트

- `node --check` : `extension.js`, `media/model.js`, `media/editor.js`, `core/model.js` 문법 검사
- `node test/model.test.js`: 스키마/참조, 기본 시뮬레이터, v1 변환, 독립적 변경 병합/충돌, 경고 검사.
- `node test/simulation.test.js`: 하위 차트 진입/복귀 및 Data 포트 값 전파.
- `python test/ui_smoke.py`: Chromium에서 노드/연결선 렌더링, 수동 검증 요청, 시뮬레이터 패널, 선택 및 블록 복제. (VSCode Webview의 실제 호스트 통신은 별도 검증 필요)
- VSIX 구조 ZIP 파일 검증.

## 배포 주의

- Rust 바이너리는 포함하지 않았으며, `rust/`는 Rust 코어 소스이다. Rust가 설치된 컴퓨터에서는 `cd rust && cargo build --release`로 컴파일할 수 있다.
- VSCode 확장은 Node 기반 UI/검증을 사용할 수 있지만, Rust 코어 자동 호출은 후속 작업이다.
- 실제 중요 설계 파일에 사용하기 전에 예제 파일을 별도로 백업하고 새 작업폴더에서 먼저 시험하기.


## v0.7.3 — Connection port interaction
- Output ports are the only valid drag origins.
- Starting a connection exposes all block ports, including ports on non-hovered blocks.
- Compatible input ports are highlighted green; incompatible targets are muted.
- Compatibility checks enforce direction, Flow/Data kind, and Data type.
- Port hit targets are larger than the visible dots to make connecting easier.
- Existing block-hover/selection port visibility remains unchanged outside connection mode.

## v0.7.4 — Connection diagnostics
- Connection validation now returns a human-readable failure reason instead of a boolean only.
- Reasons cover missing source/target port, same-node connection, invalid input/output direction, Flow/Data mismatch, Data type mismatch, and duplicate connections.
- Invalid hovered targets show the reason while dragging; dropping on a non-port explains that an input port is required.
- Successful connection creation confirms completion.
- Automated syntax, model, simulator, feature, port UX, and diagnostics tests pass.

## v0.8.2 — Unified settings storage
- All FlowForge user preferences are stored in one `settings.json` under VSCode extension `globalStorageUri`.
- Theme, grid mode/style, panel open/closed states, editor preferences, shortcut preferences, and recent files share one versioned JSON structure.
- Writes use a temporary file followed by rename.
- Existing VSCode theme/grid settings and GlobalState recent-file list are migrated on first run.
- Existing Webview panel localStorage values are migrated to the unified settings file when the editor initializes; new panel changes are written centrally.
- Removed contributed VSCode theme/grid settings as active sources of truth; rustBinary remains an extension runtime configuration.
- Node syntax and 10 automated test files passed. Real Windows VSCode migration/extension-host validation remains required.

## v0.9.0 · 2026-12-03

| 요구사항 | 변경 위치 | 확인 방법과 결과 |
|---|---|---|
| ARC-01, EDGE-06 | extension.js, core/model.js, package.json | Node 검증 및 회귀 테스트 11개 통과. JavaScript 단독 실행. 기존 설정 호환을 위해 확장 ID 유지 |
| UI-01, UI-04, UI-10 | media/editor.js, media/editor.css | test/editor_browser.js에서 Chrome 600·760·1024px 툴바와 좁은 창 패널 전환 통과. 다크·라이트 화면 확인 |
| NODE-03, NODE-04, NODE-07, NODE-12 | quick, placeBlock, rename | 삽입, 빈 공간 생성, 출력 드래그와 취소, 이름 편집, 한 번에 실행 취소 및 다시 실행 통과 |
| UX-06, LOCK-05, EDGE-12 | moveSegmentPath, edgesHtml | 선분 이동 뒤 정수 격자·직각 경로 유지, 잠금 명령과 잠긴 선의 편집 제한 통과 |
| DATA-05 | problems, showIssues | 다중 출력의 블록 및 관련 선 선택 통과 |
| ARC-05 | VS Code 확장 호스트 | Windows VSCode 실환경 미검증. 브라우저 검사는 VS Code 메시지 경계를 모의하며 실제 디스크 저장과 단축키 전달은 별도 확인 필요 |

Chrome과 Playwright가 준비된 개발 환경에서 저장소 루트의 `node test/editor_browser.js`로 편집기 상호작용을 검사한다. 런타임에 Playwright는 필요하지 않다.

## v0.9.1 · 블록 색상

UI-01, UI-02, UI-10 — media/editor.js의 shape와 symbol, media/editor.css의 테마별 변수로 9종 블록 제목과 라이브러리 아이콘 색을 통일했다. 선택 테두리와 잠금 선 모양은 유지한다.

test/editor_browser.js에서 다크, 미드나이트, 라이트, VS Code 연동 다크·라이트 5개 설정의 45개 조합을 검사했다. 각 설정의 제목 배경 9색이 모두 다르며 브라우저 계산 색상 기준 글자 명암비는 최소 4.97:1이다. Windows VSCode 실환경 미검증.
## WEB-01 · GitHub Pages

개발 브랜치는 `develop`이다. `.github/workflows/pages.yml`은 `main` 푸시에서만 실행하며, `build-browser.js`로 생성한 HTML 하나만 배포한다. 로컬 Node 테스트 12개가 통과했다. `test/shipping.test.js`에서 배송비 기준 금액 미만·동일·초과를 확인했고 최초 생성물은 이전 공개 HTML과 동일했다. 실제 배포 결과는 GitHub Actions의 해당 커밋 실행 기록에서 확인한다.

## UI-04 · UI-05 패널 조작

media/editor.js의 panelState와 media/editor.css의 panel-rail이 캔버스에 맞닿는 양쪽 패널 가장자리에서 접기와 펼치기를 담당한다. test/editor_browser.js에서 데스크톱 위치 및 화살표 반전, 600px·760px 오버레이 전환을 확인했다. Windows VSCode 실환경 미검증.

## v0.9.2 · WEB-02, ARC-04, NODE-01, NODE-02

- build-browser.js와 core/portable.js에서 기본 HTML 저장과 선택 JSON 저장을 지원한다. media/viewer.js는 SVG 기반 오프라인 뷰어와 원본 데이터만 내보낸다. 편집하기를 누르면 새 탭과 출처를 확인하고 MessageChannel로 최신 웹 편집기에 차트를 전달한다. extension.js의 importPortable은 HTML을 실행하지 않고 새 JSON 사본을 만든다.
- media/editor.js의 updateGrid에서 타일 중심과 SVG 원점을 일치시켰다. 차트 좌표는 유지한다.
- test/portable.test.js와 test/portable_browser.js에서 오프라인으로 열기, 수정 후 재저장, 원본 데이터 왕복, 스크립트 문자열 처리 및 확대·이동 전후 격자 정렬을 검사했다. 27개 위치의 계산 오차는 0.001px 미만이었다.
- Windows VSCode 실환경 미검증. VS Code의 기존 자동 저장은 JSON을 유지한다.
