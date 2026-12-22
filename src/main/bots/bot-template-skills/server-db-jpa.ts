import { ECC_LICENSE_FILES } from './ecc-license'

export const SKILL = `---
name: server-db-jpa
description: JPA query performance (N+1, indexing), transaction hygiene, and zero-downtime DB migrations.
---

# JPA & Database Migration Patterns

## JPA Query Performance
- Watch for **N+1 queries** when traversing lazy associations inside loops or DTO mapping. Fix with \`JOIN FETCH\`, \`@EntityGraph\`, batch size (\`default_batch_fetch_size\`), or projection/QueryDSL queries.
- Avoid unbounded \`findAll()\` on large tables; always paginate or filter.
- Match indexes to real \`WHERE\`, \`JOIN\`, and \`ORDER BY\` predicates.
- Keep transactions short; never call external HTTP APIs or slow IO inside an open DB transaction.

## Zero-Downtime Schema Migrations
For renaming, narrowing, or dropping columns/tables in use, use **expand-and-contract**:
1. **Expand**: Add the new nullable column/table (keep the old one untouched).
2. **Dual-write**: Deploy app code writing to both old and new columns while reading from old.
3. **Backfill**: Copy historical rows in safe batches with throttled writes.
4. **Switch read**: Deploy app code reading from the new column (fallback to old during rollout).
5. **Contract** (separate release): Stop writing old column, then drop it after confirming no readers remain.

Always include an explicit **rollback plan** for each step and never run production DB writes or migrations without owner approval.
`

export const SKILL_FILES = ECC_LICENSE_FILES
