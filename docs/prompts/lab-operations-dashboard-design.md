# Claude Task: Commercial Lab Operations Dashboard Design

You are working in `/home/djch/projects/sams-ai`.

Goal:

Design the production operations layer for a commercial sequencing laboratory
LIMS.

Strategic target:

- SAMS should evolve from CRUD pages into a lab execution and scheduling system.
- Staff should see what must be received, QC'd, prepared, sequenced, analyzed,
  released, delayed, or escalated.
- The design should support future automation and unattended execution.

Read first:

- `.agents/skills/sams-ai/SKILL.md`
- `.agents/skills/sams-ai/references/data-dictionary.md`
- `.agents/skills/sams-ai/references/route-map.md`
- `docs/audits/full-codebase-audit.md`
- `docs/audits/lab-workflow-gap-analysis.md` if it exists
- `docs/audits/customer-isolation-security-audit.md`
- `docs/e2e-matrix.md`
- `lib/domain/order.ts`
- `lib/domain/sample.ts`
- `routes/(dashboard)/samples/index.tsx`
- `routes/(dashboard)/orders/index.tsx`
- `routes/(dashboard)/equipment/index.tsx`
- `routes/(dashboard)/reagents/index.tsx`
- `routes/(dashboard)/reports/index.tsx`

Scope:

Create an operations design for:

- Lab production dashboard
- Work queues
- Sample receiving and exceptions
- QC queues
- Library prep queues
- Sequencing run planning
- Analysis queues
- Result release queues
- SLA/delay tracking
- Equipment/reagent constraints
- Staff workload

Output:

- Write `docs/specs/lab-operations-dashboard-design.md`.
- Write `docs/agent-reports/lab-operations-dashboard-r1.md`.

The design must include:

1. Current operational capabilities and gaps.
2. Core dashboards and widgets.
3. Work queue definitions.
4. Required DB/query model.
5. Status and exception taxonomy.
6. Role-specific views for technician, lab manager, analyst, sales, admin.
7. SLA and priority model.
8. Equipment/reagent capacity model.
9. Notification/escalation rules.
10. API endpoint plan.
11. MVP/V2/V3 implementation roadmap.
12. Test plan.

Constraints:

- Do not edit source code.
- Do not edit tests.
- Do not commit.
- Keep all output in Simplified Chinese.
- Preserve code/path/identifier names in English.

Verification:

Run:

```bash
deno fmt docs/specs/lab-operations-dashboard-design.md docs/agent-reports/lab-operations-dashboard-r1.md
deno task check
```
