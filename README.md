# FlowForge

**[▶ FlowForge 바로 실행하기](https://seabears.github.io/FlowForge/)**

설치 없이 장바구니 배송비 예제를 편집하고 실행해 보세요. **HTML 저장** 또는 **Ctrl+S**로 오프라인 뷰어와 차트 데이터가 들어 있는 파일을 다운로드합니다. 저장 버튼 옆 **▾ → JSON 저장**은 데이터만 담긴 `.flow.json` 파일을 만듭니다.

저장한 HTML을 더블클릭하면 인터넷 없이 차트를 확대하거나 이동할 수 있습니다. **편집하기 ↗**를 누르면 최신 웹 FlowForge가 새 탭에서 열립니다. 이때 인터넷 연결이 필요하며 차트는 두 탭 사이에서 직접 전달됩니다. 팝업이 차단되면 웹 편집기의 **열기**에서 해당 HTML을 선택하세요. 다시 저장하면 새 파일을 다운로드합니다. VS Code 확장의 **FlowForge: Open Diagram**은 HTML에서 편집용 JSON 사본을 만듭니다.

두 형식 모두 차트의 메모와 연결 경로 등 원본 데이터를 담으므로 공유 전에 내용을 확인하세요. 외부 소스 파일은 포함되지 않습니다.

## 개발과 웹 배포

개발은 `develop`에서 진행합니다. `develop`에 푸시하면 공개 사이트는 그대로 유지됩니다.
`main`에 머지하면 [GitHub Actions](https://github.com/seabears/FlowForge/actions/workflows/pages.yml)가 테스트를 실행하고 웹 편집기를 빌드합니다. 성공한 빌드의 `index.html`만 GitHub Pages에 게시합니다. `main`에 직접 푸시해도 같은 작업이 실행됩니다.

로컬에서는 Node.js 22로 `node build-browser.js`를 실행한 뒤 생성된 `FlowForge.html`을 브라우저에서 엽니다.

## 소개

**FlowForge**는 VS Code에서 프로그램의 로직을 플로우차트 형태로 설계하고 편집하는 시각적 로직 도구입니다.

조건, 처리 과정, 데이터 흐름을 블록과 연결선으로 표현하여 복잡한 로직을 한눈에 이해하고, 사람과 AI가 같은 구조를 바탕으로 설계 내용을 논의할 수 있도록 돕습니다. AI 채팅을 내장하기보다는 **AI와 함께 읽고 수정할 수 있는 명확한 로직 표현 형식**을 지향합니다.

### 주요 특징

- **시각적 로직 설계:** 처리, 조건, 반복 등의 흐름을 블록과 연결선으로 표현합니다.
- **정밀한 편집:** 격자 기반 배치, 직각 연결선, 경로 조정, 잠금 기능으로 구조를 정리합니다.
- **데이터 흐름 표현:** Flow/Data 포트를 구분하고 연결 방향과 자료형의 호환성을 확인합니다.
- **구조화된 저장:** 로직과 레이아웃을 `.flow.json` 형식으로 저장해 사람이 검토하고 도구가 분석하기 쉽게 합니다.
- **검증과 시뮬레이션:** 로직 검증과 변수 기반 실행 흐름 확인을 지원하는 방향으로 개발합니다.
- **VS Code 통합:** 코드 작업과 시각적 로직 설계를 하나의 개발 환경에서 연결하는 것을 목표로 합니다.

FlowForge는 **직관적인 사용성, 일관된 디자인, 명확한 데이터 구조**를 중심으로 개발 중인 프로젝트입니다.

---

## Overview

**[▶ Open FlowForge in your browser](https://seabears.github.io/FlowForge/)**

**FlowForge** is a visual logic design tool for VS Code that lets developers create and edit program logic as flowcharts.

It represents conditions, operations, and data flow through blocks and connections, making complex logic easier to understand and discuss. Rather than embedding an AI chat interface, FlowForge aims to provide **a clear, structured representation of logic that both people and AI tools can read and edit**.

### Key Features

- **Visual logic design:** Represent processes, conditions, loops, and execution paths with blocks and connections.
- **Precise editing:** Organize diagrams using a grid-aligned canvas, orthogonal connections, adjustable routes, and locking.
- **Data-flow modeling:** Distinguish Flow and Data ports, with direction and type compatibility checks.
- **Structured storage:** Save logic and layout in editable `.flow.json` files that are easy to inspect and process.
- **Validation and simulation:** Develop tools for checking logic and exploring variable-based execution paths.
- **VS Code integration:** Bring visual logic design into the same environment as source-code development.

FlowForge is an ongoing project focused on **intuitive interaction, consistent visual design, and a clear data model**.

## v0.9.0

- 출력 포트를 빈 곳으로 끌어 다음 블록을 연결하세요. 연결선 위의 `+`로 중간에 삽입하고 Ctrl+Z 한 번으로 되돌릴 수 있습니다.
- 더블클릭 또는 F2로 블록 이름을 바꾸세요. 검증 결과를 누르면 문제 블록과 관련 선이 강조됩니다.
- JavaScript만으로 동작합니다. 기존 확장 ID와 설정은 유지합니다.

Drag a flow output onto empty space to create a connected block. Use `+` to insert a step, F2 to rename, and the validation list to locate problems. The JavaScript-only extension retains its existing ID and settings.
