# Synapse Lab 리브랜딩 및 빌드/배포 가이드

> [!NOTE]
> 현재 제품 브랜드는 **Synapse Lab**입니다. CLI/설정 파일은 `synapse-lab`, `synapse-lab-dev`, `synapse-lab.yaml`을 기본으로 사용하며, 기존 호환이 필요한 영역만 `orca` / `orca.yaml`을 유지합니다.

본 문서는 Orca 프로젝트를 **Synapse Lab**으로 리브랜딩하고, 개발 실행 및 macOS 배포 패키지(`.dmg`/`.app`)를 빌드할 때의 구성과 트러블슈팅 노하우를 정리한 가이드입니다.

---

## 1. 주요 구성 파일 및 정책

### 1.1 설정 및 패키징 메타데이터

- [`package.json`](../package.json)
  - `name: "synapse-lab"`, `productName: "Synapse Lab"`
  - `bin`: `synapse-lab`, `synapse-lab-dev`, `orca`, `orca-dev`
- [`config/electron-builder.config.cjs`](../config/electron-builder.config.cjs)
  - `productName: 'Synapse Lab'`, `appId: 'com.hanwha.synapselab'`
  - macOS `executableName: 'Synapse Lab'`, Linux `executableName: 'synapse-lab'`
  - 로컬 빌드 시 키체인 인증서 자동 검색 및 `afterPack` 서명 봉인 보장

### 1.2 저장소 설정 파일(`synapse-lab.yaml` / `orca.yaml`)

- [`src/shared/workspace-setup/repo-config-file.ts`](../src/shared/workspace-setup/repo-config-file.ts)
  - `synapse-lab.yaml`을 1순위로 읽고, 없을 경우에만 `orca.yaml`을 읽습니다.
  - 기본 워크스페이스 경로는 `~/synapse-lab/workspaces`입니다([`src/shared/orca-profiles/constants.ts`](../src/shared/orca-profiles/constants.ts)).

---

## 2. 주의사항 (변경하지 말아야 할 항목)

리브랜딩 시 모든 문자열을 무조건 치환하면 빌드 및 런타임이 깨질 수 있으므로 다음 항목들은 `orca`로 유지합니다:

1. **딥링크 프로토콜**: `orca://` 스킴
2. **IPC 채널명 및 통신 소켓 파일**: 시스템 내부 프로세스 간 통신 네임스페이스
3. **사용자 설정 저장 경로**: `~/.orca/` 디렉터리 구조 및 키체인 내부 저장소 키
4. **리눅스/WSL 데몬 바이너리 및 서비스 명칭**: `orcad` (Orca Daemon)

---

## 3. 개발 환경 빌드 & 실행 방법

### 3.1 사전 필수 구성

1. **의존성 설치**:
   ```bash
   pnpm install --frozen-lockfile
   pnpm -C mobile install --frozen-lockfile
   ```
2. **Swift 컴파일러 확인**:
   macOS 네이티브 모듈 빌드를 위해 Xcode 기본 Swift가 사용되도록 설정합니다.

### 3.2 개발 모드 실행

```bash
pnpm dev
```

### 3.3 CLI 빌드

```bash
pnpm run build:cli
```

- `synapse-lab` / `orca` 명령어가 생성됩니다.

---

## 4. macOS 배포 패키지 (.dmg / .app) 빌드

### 4.1 빌드 명령어

```bash
node config/scripts/desktop-distribution/macos/build-mac-local.mjs
```

### 4.2 Gatekeeper 격리 속성 해제

인터넷에서 다운로드한 비공증 빌드의 경우 터미널에서 격리 속성을 제거할 수 있습니다:

```bash
xattr -cr "/Applications/Synapse Lab.app"
```
