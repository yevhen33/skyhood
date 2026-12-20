---
name: supabase-postgres-best-practices
description: "Postgres rules for this app's Supabase database. Use before writing or changing SQL: tables, column types, constraints, indexes, RLS policies and their tests, triggers, functions, migrations; and when diagnosing slow queries, locks, or rows visible to the wrong user. For Auth, Realtime, Storage, keys and the CLI use supabase."
license: MIT
metadata:
  author: supabase
  version: "1.1.1"
  organization: Supabase
  date: January 2026
---

# Supabase Postgres Best Practices

> **In this project:** the stack, checks and choice of skills are in the root `CLAUDE.md`. Where this skill differs, `CLAUDE.md` wins.
>
> The database is in `supabase/` (#73). The app will reach it through the Data API, so connection pooling and server tuning rules were removed, as was partitioning. Security comes before speed here: start with the `security-` rules.
>
> Conventions: lowercase `snake_case` names, `timestamptz`, `text` with a `check` for length, RLS on every table, `profiles.id` is the `uuid` from `auth.users` with `on delete cascade`, so that deleting an account removes its data. Never create a table or log for chat messages.

Postgres rules by Supabase, in 7 categories.

## When to Apply

Reference these guidelines when:
- Writing SQL queries or designing schemas
- Implementing indexes or query optimization
- Reviewing database performance issues
- Optimizing for Postgres-specific features
- Working with Row-Level Security (RLS)

## Rule Categories by Priority

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | Security & RLS | CRITICAL | `security-` |
| 2 | Schema Design | HIGH | `schema-` |
| 3 | Query Performance | HIGH | `query-` |
| 4 | Concurrency & Locking | MEDIUM-HIGH | `lock-` |
| 5 | Data Access Patterns | MEDIUM | `data-` |
| 6 | Monitoring & Diagnostics | LOW-MEDIUM | `monitor-` |
| 7 | Advanced Features | LOW | `advanced-` |

## How to Use

Read individual rule files for detailed explanations and SQL examples:

```
references/security-rls-basics.md
references/query-missing-indexes.md
references/_sections.md
```

Each rule file contains:
- Brief explanation of why it matters
- Incorrect SQL example with explanation
- Correct SQL example with explanation
- Optional EXPLAIN output or metrics
- Additional context and references
- Supabase-specific notes (when applicable)

## References

- https://www.postgresql.org/docs/current/
- https://supabase.com/docs
- https://wiki.postgresql.org/wiki/Performance_Optimization
- https://supabase.com/docs/guides/database/overview
- https://supabase.com/docs/guides/auth/row-level-security
