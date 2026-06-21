# Claude Task: Commercial Sequencing Service Catalog And Order Model

You are working in `/home/djch/projects/sams-ai`.

Goal:

Design the next-stage commercial sequencing service catalog and order model for
SAMS, a Fresh 2.x + Deno + PostgreSQL LIMS.

Strategic target:

- SAMS should support a commercial sequencing lab with multiple sequencing
  generations and service types.
- Customers should submit sequencing requirements through the portal and
  download results.
- The model must be extensible toward automated lab execution and unmanned
  laboratory workflows.

Read first:

- `.agents/skills/sams-ai/SKILL.md`
- `.agents/skills/sams-ai/references/data-dictionary.md`
- `.agents/skills/sams-ai/references/domain-types.md`
- `.agents/skills/sams-ai/references/route-map.md`
- `docs/developer-guide.md`
- `docs/project-conventions.md`
- `docs/audits/full-codebase-audit.md`
- `docs/audits/customer-isolation-security-audit.md`
- `docs/api-reference.md`
- `lib/domain/order.ts`
- `lib/domain/sample.ts`
- `lib/domain/types.ts`
- `routes/portal/my-orders/new.tsx`
- `islands/SangerReactionTable.tsx`

Scope:

Create a product and technical design document for:

- Service catalog
- Multi-generation sequencing order model
- Service-specific order forms
- Sample requirements per service
- Pricing and turnaround-time metadata
- Result package expectations per service
- API and DB evolution path

Sequencing services to cover:

1. Sanger sequencing
2. Plasmid sequencing
3. PCR product sequencing
4. Amplicon sequencing
5. Whole genome sequencing
6. Whole exome sequencing
7. RNA-seq
8. Metagenomics
9. 16S/ITS sequencing
10. Long-read sequencing (Nanopore/PacBio)
11. Custom sequencing projects

Output:

- Write `docs/specs/commercial-service-catalog-design.md`.
- Write `docs/agent-reports/commercial-service-catalog-r1.md`.

The design must include:

1. Current SAMS capabilities and gaps.
2. Proposed service catalog data model.
3. Proposed order/request data model.
4. Service-specific required fields.
5. Sample intake requirements.
6. Pricing/quote model.
7. Turnaround-time and SLA model.
8. Result package model.
9. Portal UX structure.
10. Staff dashboard structure.
11. API endpoint plan.
12. Migration plan split into MVP, V2, V3.
13. Risks and open questions.

Constraints:

- Do not edit source code.
- Do not edit tests.
- Do not commit.
- Keep all output in Simplified Chinese.
- Preserve code/path/identifier names in English.

Verification:

Run:

```bash
deno fmt docs/specs/commercial-service-catalog-design.md docs/agent-reports/commercial-service-catalog-r1.md
deno task check
```
