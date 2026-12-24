export const SKILL = `---
name: server-legacy-systems
description: Safe changes to legacy Java servers — old JDK/Spring XML, eGovFrame, Struts/JSP, external WAS, Oracle and stored procedures, Maven/Ant, EUC-KR — plus phased modernization. Load first when a repo is not a current Spring Boot + JPA + Gradle project.
---

# Legacy Server Systems

Default goal: change the least, keep behavior the same. Modernize only when the task asks for it. Where this skill conflicts with the Spring Boot, JPA, or Gradle guidance in other skills, the repository's actual stack wins.

## 1. Identify the Stack First
Record each with the file that proves it; write \`TBD\` when there is no evidence, never a guess:
- JDK source/target level and runtime JDK; build tool (Maven, Ant, Gradle, checked-in \`WEB-INF/lib\` jars)
- Framework: Spring version and XML/Java config, eGovFrame version, Struts, Servlet/JSP, EJB, in-house framework
- Data access: MyBatis, iBatis, JDBC template, plain JDBC, JPA; DB vendor and version; procedures, triggers, DB links
- WAS (JEUS, WebLogic, WebSphere, JBoss, Tomcat): JNDI data sources, shared libraries, JTA/XA
- Source, JSP, DB, and message encodings; batch and scheduler entry points; external interfaces (fixed-length messages, SOAP, MQ, files)

## 2. Working Rules
- **Language level**: use only syntax and APIs of the project's JDK (Java 6/7 has no lambdas, streams, or \`java.time\`). Keep \`javax.*\` or \`jakarta.*\` as the repo has it; never mix them.
- **Style**: copy the nearest sibling feature's layering, naming, XML bean wiring, and transaction pointcuts. A new method whose name misses the \`tx:advice\` pattern runs without a transaction.
- **Encoding**: check the file's encoding before editing and save it in the same one (EUC-KR/MS949 stays). Confirm Korean text is intact in the diff. Fixed-length messages count bytes, not characters.
- **Build**: use the repo's Maven/Ant/Gradle commands and internal repository settings. In closed networks do not assume downloads work; do not add a dependency when the JDK or existing jars suffice.
- **Hidden callers**: before changing a signature, column, SQL id, or procedure, search XML, JSP, properties, reflection/string references, batches, procedures, and other systems. List what cannot be searched from this repo.
- **Money and dates**: use \`BigDecimal\` with an explicit scale and rounding mode; never change existing rounding, day-count, business-day, or closing-time behavior as a side effect.
- **Oracle-family SQL**: an empty string is null; watch implicit type conversion that disables indexes, \`ROWNUM\` applied before \`ORDER BY\`, and \`IN\` list limits. Keep existing hints unless a measured plan supports the change.
- For MyBatis or iBatis, load \`server-mybatis\`.

## 3. Protect Behavior Before Changing It
1. Without tests, first write characterization tests that pin down current output, including odd results. Use the JUnit version the project has.
2. If the code cannot be tested in isolation, compare before/after on the same input: response, final SQL and bound values, changed rows, message bytes.
3. If current behavior looks like a bug, report it; do not fix it silently, because other systems may depend on it.
4. Report anything that needs the real WAS, DB vendor, or external system and could not be run as \`SKIPPED\`.

## 4. Review Additions
Check raw \`$\`/\`\${}\` SQL, JDBC resources not closed, shared mutable fields in singleton beans/servlets/actions (including \`SimpleDateFormat\`), unescaped JSP output, swallowed exceptions that prevent rollback, personal or account data in logs, and end-of-support components (for example Struts 1). Separate problems the change introduces from pre-existing ones.

## 5. Modernization (only when requested)
- Plan before code: current and target versions, dependency and WAS support, order, rollback per step, and items needing an owner decision.
- Move in small releasable steps: tests → build → JDK → framework → data access. Do not combine a JDK, framework, and DB change in one release.
- Spring 6 / Boot 3 needs Java 17 and \`jakarta.*\`, so the WAS and every \`javax.*\` library must support it too. eGovFrame runtime 5.x is on Java 17 and Spring 6.2; for older versions read the project's own files.
- Replace gradually: route one function to the new code, compare results with the old, then switch, keeping the old path until confirmed. Define one owner for each table's writes.
- Major upgrades, migration-tool runs that rewrite many files, and any production procedure call, batch rerun, or data fix need explicit owner approval.
`
