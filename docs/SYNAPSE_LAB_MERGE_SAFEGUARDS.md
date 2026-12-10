# 업스트림 병합 안전 장치

`orca` → `merge` 병합과 `merge` → `develop` 자동 병합에서 Synapse Lab 기능(화면 A, 브랜딩 B, 봇 규칙 C)이 사라지지 않게 하는 장치입니다. 이슈 #240.

| 장치                  | 위치                                                                                                        | 하는 일                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 기능 장부             | [`SYNAPSE_LAB_FEATURE_LEDGER.md`](./SYNAPSE_LAB_FEATURE_LEDGER.md), `config/synapse-lab-ledger/ledger.json` | 지킬 기능, 이슈/PR, 확인 방법                |
| 장부 검사             | `check-synapse-lab-ledger-ratchet.mjs`                                                                      | 파일·문구·값이 남아 있는지 확인              |
| 신규 Orca 문자열 검사 | `check-synapse-lab-new-orca-strings-ratchet.mjs`                                                            | PR이 추가한 화면 문구의 `Orca`를 차단        |
| 겹침 목록             | `.github/workflows/merge-overlap-report.yml`                                                                | 업스트림이 바꾼 장부 파일을 PR 코멘트로 게시 |

두 검사는 `pnpm check:ratchets`(PR의 `ratchets` 잡)에서 돌고, 결과는 `PR checks passed`에 포함됩니다. `weekly-merge-to-develop.yml`은 `PR checks passed`가 성공해야 병합하므로 같은 검사가 완료 조건입니다.

## 신규 Orca 문자열 검사의 범위

- 검사: 로케일 JSON 값(`src/renderer/src/i18n`, `mobile/src/i18n`), 렌더러·모바일 `.tsx`의 화면 문구, `src/main/menu`·`src/main/tray`.
- 제외: CLI 명령(`orca`, `orca-dev`), `ORCA_*` 환경변수, `orca://`, `~/.orca`, IPC 채널·소켓, 패키지·모듈·i18n 키 이름, 코드 식별자, 주석, 테스트.
- 비교 기준: PR 병합 기준 브랜치(PR 체크아웃의 첫 부모). 로컬에서는 `origin/merge`와의 분기점이며, `SYNAPSE_LAB_ORCA_CHECK_BASE=<ref>`로 바꿀 수 있습니다. 기존에 남은 Orca는 건드리지 않고 늘어난 것만 잡습니다.
- 허용 목록(`config/synapse-lab-ledger/orca-string-allowlist.json`)은 비어 있습니다. 항목은 `file`, `contains`, `reason`이 모두 있어야 합니다.
- 알려진 한계: 정규식 기반이라 여러 줄에 걸친 문구나 변수로 조립한 문구는 놓칠 수 있고, 추적되지 않는 새 파일은 로컬에서 보이지 않습니다(CI는 PR 체크아웃이라 포함).

## 소유자 작업: `merge` 브랜치에 필수 체크 걸기 (아직 적용하지 않음)

지금 `merge`와 `develop`에는 보호 규칙이 없어서, 체크가 실패해도 병합 버튼이 막히지 않습니다. 저장소 admin이 아래 중 하나로 `PR checks passed`를 필수로 지정합니다.

**주의**: `synapse-lab-version-bump-on-merge.yml`이 앱 토큰으로 `merge`에 직접 푸시합니다. 필수 체크를 걸면 그 푸시가 막히므로, 앱(`HOURLY_RELEASE_APP`)을 우회 대상(bypass)에 넣어야 합니다. 앱 ID는 저장소 Settings → GitHub Apps의 앱 설정 또는 시크릿 `HOURLY_RELEASE_APP_ID`에서 확인합니다.

### Settings 화면

1. 저장소 Settings → Rules → Rulesets → New ruleset → New branch ruleset.
2. 이름 `merge-required-checks`, Enforcement `Active`.
3. Bypass list에 위 GitHub App을 `Always`로 추가.
4. Target branches → Add target → Include by pattern → `merge`.
5. Rules에서 `Require status checks to pass`를 켜고 `PR checks passed`를 추가.
6. Create.

### gh 명령

`APP_ID`를 채운 뒤 실행합니다(관리자 계정으로 로그인한 `gh` 필요).

```sh
APP_ID=<GitHub App ID>
gh api -X POST repos/hanwha-cheoldong/synapse-lab/rulesets --input - <<JSON
{
  "name": "merge-required-checks",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["refs/heads/merge"], "exclude": [] } },
  "bypass_actors": [{ "actor_id": $APP_ID, "actor_type": "Integration", "bypass_mode": "always" }],
  "rules": [
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": false,
        "required_status_checks": [{ "context": "PR checks passed" }]
      }
    }
  ]
}
JSON
```

되돌리기: `gh api -X DELETE repos/hanwha-cheoldong/synapse-lab/rulesets/<ruleset id>`. 적용 뒤에는 `orca` → `merge` PR에서 `PR checks passed`가 실패하면 병합 버튼이 막히는지 확인합니다.

`develop`에도 같은 규칙을 걸 수 있습니다. 그 경우 위와 같은 우회 설정이 필요합니다(버전 범프가 `develop`에도 직접 푸시).

## 겹침 목록 코멘트

- 대상: `merge`를 향한 PR 중 브랜치 이름에 `orca` 또는 `upstream`이 있거나 `upstream-merge` 라벨이 있는 PR. 다른 이름이면 라벨을 붙이거나 Actions에서 `Merge overlap report`를 PR 번호로 직접 실행합니다.
- 내용: PR이 바꾼 파일 중 장부 `files`에 있는 파일을 기능별로 표시합니다. 같은 코멘트를 갱신하므로 푸시마다 새 코멘트가 쌓이지 않습니다.
- 로컬 확인: `node config/scripts/release/merge-overlap/merge-overlap-report.mjs <base> <head>`.
