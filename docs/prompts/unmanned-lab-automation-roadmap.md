# Claude Task: Unmanned Sequencing Lab Automation Roadmap

You are working in `/home/djch/projects/sams-ai`.

Goal:

Design the long-term automation architecture for evolving SAMS into an unmanned
commercial sequencing laboratory platform.

Strategic target:

- Customers submit sequencing requirements.
- Samples are received, identified, routed, processed, sequenced, analyzed,
  QC'd, released, and archived with minimal human intervention.
- Human staff handle exceptions, approvals, maintenance, and compliance.

Read first:

- `.agents/skills/sams-ai/SKILL.md`
- `.agents/skills/sams-ai/references/data-dictionary.md`
- `.agents/skills/sams-ai/references/domain-types.md`
- `docs/audits/full-codebase-audit.md`
- `docs/audits/security-audit.md`
- `docs/audits/customer-isolation-security-audit.md`
- `docs/project-conventions.md`
- `docs/api-reference.md`
- `routes/(dashboard)/equipment/index.tsx`
- `routes/(dashboard)/reagents/index.tsx`
- `routes/(dashboard)/samples/receive.tsx`
- `islands/BarcodeScanner.tsx`
- `lib/domain/sample.ts`
- `lib/domain/order.ts`
- `lib/domain/result.ts`

Scope:

Create a long-term architecture roadmap for:

- Instrument integration
- Barcode/RFID sample identity
- Robotic sample handling
- LIMS-to-instrument worklist generation
- Instrument result ingestion
- Bioinformatics pipeline orchestration
- QC rule engine
- Exception handling
- Chain of custody
- Human approval gates
- Compliance/auditability
- Observability and alerts

Automation stages to cover:

1. Human-operated digital LIMS
2. Semi-automated worklists and barcode scanning
3. Instrument integration and automatic result ingestion
4. Pipeline orchestration and automatic QC
5. Robotic sample routing
6. Closed-loop unmanned lab with human exception review

Output:

- Write `docs/roadmaps/unmanned-lab-automation-roadmap.md`.
- Write `docs/specs/instrument-integration-architecture.md`.
- Write `docs/agent-reports/unmanned-lab-roadmap-r1.md`.

The design must include:

1. Current SAMS baseline.
2. Target architecture.
3. Component map.
4. Event/state machine model.
5. Instrument adapter interface.
6. Worklist and result-ingestion formats.
7. QC rule engine design.
8. Bioinformatics pipeline orchestration design.
9. Exception taxonomy and human intervention workflow.
10. Security, audit, and traceability requirements.
11. Database tables to add over time.
12. API endpoints to add over time.
13. MVP/V2/V3/V4 roadmap.
14. Top 20 risks.

Constraints:

- Do not edit source code.
- Do not edit tests.
- Do not commit.
- Keep all output in Simplified Chinese.
- Preserve code/path/identifier names in English.

Verification:

Run:

```bash
deno fmt docs/roadmaps/unmanned-lab-automation-roadmap.md docs/specs/instrument-integration-architecture.md docs/agent-reports/unmanned-lab-roadmap-r1.md
deno task check
```
