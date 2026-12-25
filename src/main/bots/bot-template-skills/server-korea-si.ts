import {
  KOREA_SI_CHECKLIST_NOTE,
  KOREA_SI_CLOSED_NETWORK_RULES,
  KOREA_SI_DATA_RULES,
  KOREA_SI_DELIVERABLE_RULES,
  KOREA_SI_SOURCE_GATE
} from './korea-si-common'

export const SKILL = `---
name: server-korea-si
description: Korean SI/SM project rules — source and customer-data handling, closed networks, change control, audit deliverables, finance and public-sector regulations, eGovFrame, JEUS, Tibero, Nexacro. Load when the client is a Korean financial or public institution, or the work is a contracted SI/SM project.
---

# Korean SI Project Rules

${KOREA_SI_CHECKLIST_NOTE}

## 1. Before Opening the Source
${KOREA_SI_SOURCE_GATE}

Then identify the sector and read only what applies:
- Bank, insurer, card, securities, or e-finance company → \`references/finance.md\`
- Government, public institution, or eGovFrame audit project → \`references/public.md\`
- JEUS, Tibero, or Nexacro in use → \`references/products.md\`

## 2. Data
${KOREA_SI_DATA_RULES}
- Personal data checks (개인정보의 안전성 확보조치 기준, in force 2026-07-01, checked 2026-12-24): passwords are hashed one-way (Art. 7-1); users' resident, passport, driver's license, and foreigner registration numbers, card and account numbers, and biometric data are encrypted at rest (Art. 7-2); access logs are kept 1 year, or 2 years for systems with 50,000+ data subjects or with unique identifiers or sensitive data (Art. 8).

## 3. Closed Network and Delivery
${KOREA_SI_CLOSED_NETWORK_RULES}
- Deliver changes as a list of files, SQL scripts, configuration differences, run order, checks, and rollback steps that another person can execute.
- Keep the repo's version control (often SVN), commit format, and change-request number.

## 4. Deliverables
${KOREA_SI_DELIVERABLE_RULES}
`

export const SKILL_FILES: Readonly<Record<string, string>> = {
  'references/finance.md': `# Finance (전자금융감독규정 · 시행세칙)

Checked against law.go.kr on 2026-12-24 (both in force 2026-12-17). Re-check the current text before relying on it: on 2026-11-05 the Financial Services Commission announced it will write the temporary network-separation exceptions for security AI and SaaS into the supervision regulation and is reviewing a full repeal (plan due Q1 2027).

- **Test data** (규정 제13조): user information must not be used in tests. If unavoidable, such as load tests, it is transformed first and deleted right after the test. Corporate users' data needs their consent.
- **Network separation** (규정 제15조): internal business systems, and terminals that directly access data-center systems for operation, development, or security, are separated from external networks. The R&D exception requires no unique identifiers or personal credit information, plus a risk assessment, substitute controls, and approval by the information protection committee. The SaaS exception (세칙 제2조의3, since 2026-04-20) sits under the internal-business-system clause; do not assume it covers development terminals or AI coding tools. The institution decides.
- **Program change control** (규정 제29조, 세칙 제2조의7): record before and after; have a third party verify; copy to development or test before editing; limit access; get the responsible person's approval after sufficient testing; someone other than the program's developer exports, builds, and applies it to production. Stop at the change request material: never apply anything to production yourself, even when someone approves it. This overrides every approval-based rule elsewhere.
- **Batch** (규정 제30조): follow the institution's batch procedure. State rerun safety, the restart point, and closing-time impact.
- **Public web servers** (규정 제17조): do not store user information in the DMZ; no test or development tools there.
- **New e-finance services** may need a security review (세칙 제3조): flag it to the owner.
`,
  'references/public.md': `# Public Sector

Checked against law.go.kr on 2026-12-24. Re-check the current text before relying on it.

## Secure Coding (행정기관 및 공공기관 정보시스템 구축·운영 지침 제50~53조, in force 2025-01-02)
- New development: all design deliverables and source. Maintenance: all design deliverables and source changed by the work. Commercial software is excluded.
- In audited projects the auditor diagnoses the weaknesses in 별표 3. The 2021-11 guide has 49 implementation items: input validation and representation 17, security functions 16, time and state 2, error handling 3, code errors 5, encapsulation 4, API misuse 2.
- In review, at minimum check: SQL, code, command, and XML injection; path traversal and file upload; XSS; CSRF; SSRF; open redirect; missing authentication or authorization; weak encryption; hardcoded secrets; certificate and signature validation; unsafe deserialization; error details shown to users; swallowed exceptions; unreleased resources; null dereference; leftover debug code; session data exposure.
- Report file, line, weakness name, reason, and fix. For a suspected false positive give the evidence. Your review does not replace the certified tool or the auditor.

## DB Names (공공기관의 데이터베이스 표준화 지침, in force 2025-02-24)
- For new tables and columns, look up 공공데이터 공통표준용어 on data.go.kr (use the latest release), then the institution's own terms. If you cannot look it up, write \`확인 필요\`; never invent an abbreviation.
- Do not rename columns in use. Propose it separately with the affected mappers, DTOs, screens, APIs, and linked systems.

## eGovFrame
Follow the project first; these matter when it must stay compatible with the standard framework:
- Keep Controller → Service → DAO, with a service interface and an implementation extending \`EgovAbstractServiceImpl\`. Controllers do not call DAOs or mappers.
- DAOs extend \`EgovAbstractMapper\` (MyBatis) or \`EgovAbstractDAO\` (iBatis), or use the framework's \`@Mapper\` interface with \`MapperConfigurer\`.
- Do not modify framework jars, put classes in its packages, start your own class names with \`Egov\`, or change the Spring version it ships with.
- Packages are \`org.egovframe.rte\` from 4.x and \`egovframework.rte\` up to 3.10.

## Network Policy
The national network security framework (N2SF, C/S/O grades) is replacing uniform network separation. Its original text was not verified here: ask the institution which policy and data grade apply.
`,
  'references/products.md': `# Korean Commercial Products

Confirm the exact version from the server or build files. (vendor pages, checked 2026-12-24)

- **JEUS**: 8.5 = Jakarta EE 8 / Servlet 4.0, JDK 8, 11, 17. 21 = Jakarta EE 8 / Servlet 4.0, JDK 8, 11, 17, 21. 9 = Jakarta EE 9 / Servlet 5.0, JDK 8, 11, 17, 21. EE 8 still uses \`javax.*\`; EE 9 uses \`jakarta.*\`, so a Spring 6 app does not fit JEUS 8.5 or 21.
- **Tibero 7**: driver class \`com.tmax.tibero.jdbc.TbDriver\`, URL such as \`jdbc:tibero:thin:@host:8629:SID\`. The jar differs by JDK: \`tibero7-jdbc-8\`, \`-11\`, \`-17\`. It is Oracle-like, not identical: verify hints, PL/SQL packages, date functions, and execution plans on Tibero itself.
- **Nexacro**: data moves as Datasets in XML, SSV, or JSON. \`_RowType_\` marks each row: \`N\` unchanged, \`I\` insert, \`U\` update, \`D\` delete, \`O\` original values. Validate row type, columns, and permission on the server; the client can change them. Keep the existing error code and message parameters.
- For other products (WebSquare, Altibase, CUBRID, ESB, SSO, encryption modules) read the project's own usage and the vendor manual; do not guess APIs.
- Never copy license files, keys, or vendor binaries into the repo or a report.
`,
  // MIT requires these notices to travel with the adapted text.
  'references/licenses.md': `# Third-party notices

The eGovFrame rules in \`public.md\` are adapted from \`egovframe-compatibility\`, https://github.com/composite/korean-skills (commit d85ae7cd), and the Nexacro row types in \`products.md\` from \`nexacro-data-format\`, https://github.com/JasonMMo/nexacro-claude-skills (commit 7860f0de). Both are under the MIT License:

## composite/korean-skills

MIT License

Copyright (c) 2026 Ukjin "Composite" Yang.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
## JasonMMo/nexacro-claude-skills

MIT License

Copyright (c) 2024 Nexacro Claude Skills

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`
}
