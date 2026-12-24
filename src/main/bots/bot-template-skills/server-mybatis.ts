import { eccLicenseFiles } from './ecc-license'

export const SKILL = `---
name: server-mybatis
description: MyBatis/iBatis mapper XML, dynamic SQL safety, result maps, stored procedures, batch writes, transactions, and version compatibility. Load before writing or reviewing any mapper, SQL map, or DAO that uses them.
---

# MyBatis & iBatis Patterns

Stay with the mapper style the repository already uses (XML or annotations, mapper interface or \`SqlSession\`/DAO). Never convert MyBatis to JPA, or XML to annotations, unless the task asks for it.

## SQL Safety
- Bind values with \`#{}\`. \`\${}\` is raw text: allow it only for identifiers (sort column, table suffix) chosen from a server-side allowlist, never for request input. In iBatis 2 the same pair is \`#value#\` (bound) and \`$value$\` (raw).
- For \`LIKE\`, bind the whole pattern or concatenate in SQL (\`'%' || #{q} || '%'\`); never \`'%\${q}%'\`.
- An \`<if>\` that drops a predicate widens the query. For \`UPDATE\`/\`DELETE\` and for tenant, customer, or account filters, reject missing values before the mapper runs; \`<where>\` with every condition empty means the whole table.
- Decide empty-list behavior in the service (return early); an empty \`<foreach>\` either breaks the SQL or silently removes the filter.

## Mapper Pitfalls
- \`namespace\` equals the mapper's full name and each statement \`id\` matches its method. Check that XML files are packaged and covered by \`mapperLocations\`.
- In XML write \`<\` as \`&lt;\` or use \`CDATA\`, but keep dynamic tags outside \`CDATA\`.
- \`test="flag == 'Y'"\` compares a char, not a String: write \`test='flag == "Y"'\`.
- Set \`jdbcType\` on nullable parameters (Oracle rejects an untyped null).
- Use explicit columns and a \`resultMap\` with \`<id>\` for joins. A nested \`select\` per row is N+1.
- \`RowBounds\` does not add paging to the SQL; page in SQL with a unique tie-breaker in \`ORDER BY\`.
- Before enabling or relying on \`<cache>\`, check multi-instance deployment and tables changed by other mappers, batches, or procedures: they leave it stale.

## Transactions, Batch, Procedures
- Put the transaction boundary on the service, in the form the project uses (\`@Transactional\` or XML \`tx:advice\`). Never call \`commit\`/\`rollback\`/\`close\` on a Spring-managed \`SqlSession\`. A mapper call outside a transaction commits by itself.
- Check affected-row counts on state changes. With \`ExecutorType.BATCH\` the returned value is not the row count: flush and read the batch results.
- Large writes: bounded chunks, defined restart point, idempotent rerun. Large reads: cursor or \`fetchSize\`, not an unbounded \`List\`.
- Procedures: \`statementType="CALLABLE"\`, with \`mode\` and \`jdbcType\` on \`OUT\` parameters; \`jdbcType=CURSOR\` needs a \`resultMap\`. Read the procedure source first and check whether it commits internally.

## Version Compatibility
Read versions from the build files; do not mix rows. (mybatis.org, checked 2026-12-24)

| mybatis-spring | Spring | Java | Boot starter → Spring Boot |
|---|---|---|---|
| 1.3 | 3.2.2+ | 6+ | 1.3 → 1.5 |
| 2.0 / 2.1 | 5.x | 8+ | 2.3 → 2.7 |
| 3.0 | 6.x | 17+ | 3.0 → 3.2–3.5 |
| 4.0 | 7.0+ | 17+ | 4.0 → 4.0+ |

## iBatis → MyBatis (only when requested)
Move one SQL map at a time. Convert parameters (\`#x#\` → \`#{x}\`; review every \`$x$\`), \`parameterClass\`/\`resultClass\`, \`<dynamic>\`/\`<isNotEmpty>\`/\`<iterate>\` tags, and \`SqlMapClient\` calls. Prove each statement by comparing the final SQL, bound values, and results before and after, including null and empty inputs.

## Tests
Cover each dynamic branch, null and empty input, mapping, and rollback against the same DB family as production. H2 does not prove Oracle, Tibero, or DB2 SQL; if no such DB is available, report it \`SKIPPED\`.
`

export const SKILL_FILES = eccLicenseFiles('the `mybatis-patterns` skill of ECC (commit 88e768f5)')
