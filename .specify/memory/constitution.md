<!--
## Sync Impact Report

**Version Change**: unversioned → 1.0.0

**Modified Principles**:
- Developer Productivity → Code Quality (scope expanded; test-specific rules extracted into Testing Standards)

**Added Principles**:
- Code Quality (II)
- Testing Standards (III) — NON-NEGOTIABLE
- User Experience Consistency (IV)
- Performance Requirements (V)

**Removed Principles**: None

**Added Sections**:
- Quality Standards (measurable gate table)

**Templates Requiring Updates**:
- `.specify/templates/plan-template.md` ✅ Constitution Check gates are derived from constitution at plan-time; no static update needed
- `.specify/templates/spec-template.md` ✅ Success Criteria and measurable outcomes align with Performance Requirements (V) and UX Consistency (IV)
- `.specify/templates/tasks-template.md` ✅ Test task phases align with Testing Standards (III); UX and performance task types covered in Phase N
- `.specify/templates/agent-file-template.md` ✅ Generic template; no direct principle references; no update needed
- `.specify/templates/checklist-template.md` ✅ Generic template; no update needed

**Deferred TODOs**: None
-->

# FitnessPlatform Constitution

## Core Principles

### I. Security First

All user health and fitness data MUST be treated as sensitive. Implementations MUST enforce:

- Encryption at rest and in transit for all personal and health data.
- Role-based access control with least-privilege enforcement.
- Full auditability of data access and mutations.
- No secrets, credentials, or PII in source code, logs, or error messages.

**Rationale**: Health data is among the most sensitive personal information. A breach erodes user
trust irreversibly and may trigger regulatory consequences.

### II. Code Quality

All production code MUST meet a consistent quality bar before merging:

- Functions and modules MUST have a single, clearly defined responsibility (SRP).
- Cyclomatic complexity MUST NOT exceed 10 per function; refactor if exceeded.
- Code MUST pass all configured linter and formatter checks with zero warnings.
- No commented-out code or dead code blocks are permitted in merged branches.
- Code reviews MUST be completed by at least one peer before merge.

**Rationale**: Consistent code quality reduces defect rates, lowers onboarding friction, and keeps
the codebase maintainable as the platform scales.

### III. Testing Standards (NON-NEGOTIABLE)

Automated testing is mandatory, not optional:

- Unit tests MUST accompany every new function or class that contains business logic.
- Minimum 80% line coverage is required across all service modules; 90% for core health-data pipelines.
- Integration tests MUST cover all API contract endpoints and inter-service boundaries.
- Tests MUST be written before or alongside implementation — merging untested features is not permitted.
- Flaky tests MUST be fixed or explicitly quarantined with a tracked issue within one sprint.
- CI pipelines MUST block merges on test failures, coverage regressions, or flaky test re-runs.

**Rationale**: A fitness platform handles personal health decisions. Regressions in core logic
(calorie tracking, workout records, coaching recommendations) have direct user harm potential.

### IV. User Experience Consistency

All user-facing surfaces MUST adhere to a shared design language:

- UI components MUST be drawn from the established design system; custom one-offs require design review.
- Interaction patterns (navigation, error states, loading indicators, empty states) MUST be consistent
  across web and mobile clients.
- Error messages presented to users MUST be actionable and human-readable; raw stack traces MUST
  never reach the UI.
- All user flows MUST be accessible: WCAG 2.1 AA compliance is required for web surfaces.
- Copy and terminology MUST be consistent; a shared glossary of fitness-domain terms MUST be maintained.

**Rationale**: Users interact with the platform during moments tied to personal health goals.
Inconsistency and confusing UX directly reduce engagement and erode trust.

### V. Performance Requirements

System performance MUST meet defined thresholds under expected load:

- API p95 response time MUST be ≤ 200 ms for read endpoints; ≤ 500 ms for write endpoints.
- Client-side pages MUST achieve a Largest Contentful Paint (LCP) ≤ 2.5 s on a mid-range device.
- Background data processing jobs MUST complete within their defined SLA windows.
- Performance budgets MUST be defined per feature; exceeding a budget requires explicit sign-off.
- Load tests MUST be run before any release that changes data-layer access patterns.

**Rationale**: Fitness tracking is often performed immediately before, during, or after physical
activity. Slow or unresponsive interfaces cause users to abandon sessions and lose recorded data.

### VI. API-Driven Architecture

All functionality MUST be exposed via well-defined, versioned APIs:

- Internal services MUST communicate through documented contracts (OpenAPI, gRPC, or equivalent).
- APIs MUST be backward-compatible within a major version; breaking changes require a version increment.
- Mobile, web, and third-party integrations MUST consume the same API surface — no client-specific
  shortcuts bypassing the contract layer.

**Rationale**: A consistent API layer enables independent evolution of clients and services, and
supports future integration partners without architectural rework.

### VII. Modular & Extensible

System components (data ingestion, analytics, coaching, notifications) MUST be independently
deployable and replaceable:

- No circular dependencies between modules are permitted.
- Shared infrastructure (auth, storage) MUST be accessed via well-defined interfaces, not direct coupling.
- New features MUST be additive; modifications to shared modules require an impact assessment.

**Rationale**: The fitness platform will grow over time. Tight coupling makes it impossible to
evolve individual capabilities without cascading risk.

### VIII. Observability by Default

Every service MUST emit structured telemetry from day one:

- Structured logs (JSON) MUST include correlation IDs, anonymized user context, and timestamps.
- Metrics MUST cover request rates, error rates, and latency histograms (RED method) per endpoint.
- Distributed traces MUST be emitted for all cross-service calls.
- Dashboards and alerts MUST be created alongside feature delivery, not as follow-up work.

**Rationale**: Observability is a prerequisite for meeting Performance Requirements (Principle V)
and for diagnosing production incidents safely without accessing raw user data.

### IX. AI-Assisted, Human-Validated

AI tooling (Copilot, LLMs, generative tools) MAY accelerate development but MUST NOT bypass
quality gates:

- All AI-generated code MUST be reviewed, understood, and tested by the authoring engineer.
- AI suggestions MUST NOT be merged without passing Code Quality (II) and Testing Standards (III).
- AI-generated health recommendations surfaced to users MUST be reviewed by a domain expert before
  release.

**Rationale**: AI acceleration is valuable, but health platforms carry liability for the advice and
data they present. Human oversight is non-negotiable.

### X. Compliance-Ready Design

The system MUST be designed with HIPAA-adjacent requirements in mind from the outset:

- Data minimization: collect only what is necessary for the stated feature purpose.
- User data deletion MUST be implementable end-to-end within 30 days of a verified request.
- Data residency constraints MUST be documented and respected in deployment decisions.

**Rationale**: Retrofitting compliance is costly and risky. Designing for it early preserves
options and reduces future rework.

## Quality Standards

The following measurable gates apply to all feature delivery and are enforced in CI:

| Gate | Requirement | Enforcement |
|------|-------------|-------------|
| Test coverage | ≥ 80% lines (≥ 90% health pipelines) | CI block |
| Linter / formatter | Zero warnings | CI block |
| API p95 latency (read) | ≤ 200 ms | Load test gate |
| API p95 latency (write) | ≤ 500 ms | Load test gate |
| Largest Contentful Paint | ≤ 2.5 s on mid-range device | Perf budget check |
| Cyclomatic complexity | ≤ 10 per function | Lint rule |
| Accessibility | WCAG 2.1 AA for all web surfaces | Automated + manual audit |
| Code review | ≥ 1 peer approval | PR policy |

## Governance

This constitution supersedes all other documented practices. Amendments require:

1. **Proposal**: Author opens a PR with the proposed constitution change and a Sync Impact Report
   describing affected templates, principles, and downstream artifacts.
2. **Approval**: At minimum two senior engineers (or the tech lead) MUST approve before merge.
3. **Migration Plan**: Any amendment that removes or redefines a principle MUST include a migration
   plan for in-flight features that relied on the prior wording.
4. **Version Bump**: Increment according to semantic versioning:
   - MAJOR: Backward-incompatible principle removal or redefinition.
   - MINOR: New principle or section added, or materially expanded guidance.
   - PATCH: Clarifications, wording corrections, or non-semantic refinements.
5. **Compliance Review**: All open specs and plans MUST be reviewed against the amended constitution
   within 14 days of merge; assign a Constitution Review task in the active sprint.
6. **Runtime Guidance**: Engineers SHOULD consult `.specify/templates/plan-template.md` for
   Constitution Check gates when starting any new feature plan.

**Version**: 1.0.0 | **Ratified**: 2026-04-06 | **Last Amended**: 2026-04-06
