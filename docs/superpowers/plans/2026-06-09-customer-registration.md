# Customer Registration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use
> superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use
> checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace customer-selected usernames with email login, require phone,
provide immediate password confirmation feedback, and retain non-sensitive
registration values after errors.

**Architecture:** Keep the database username contract for staff compatibility
and generate opaque usernames for customer records. Move the registration form
into a Preact island for client validation while keeping all authoritative
validation in the Fresh route handler.

**Tech Stack:** Deno, Fresh 2.x, Preact islands, PostgreSQL, Playwright

---

### Task 1: Describe registration behavior in E2E tests

**Files:**

- Modify: `tests/pages/RegisterPage.ts`
- Modify: `tests/pages/LoginPage.ts`
- Modify: `tests/e2e/auth/register.spec.ts`
- Modify: `tests/e2e/portal/sanger-order.spec.ts`

- [ ] Remove the registration username locator and add the phone and password
      match message locators.
- [ ] Change the registration helper to accept email and fill every required
      customer field.
- [ ] Add assertions for no username field, required phone, immediate mismatch
      feedback, retained values after duplicate email, and successful email
      login.
- [ ] Run `deno task e2e -- tests/e2e/auth/register.spec.ts` and confirm the new
      tests fail against the current form.

### Task 2: Implement the interactive registration form

**Files:**

- Create: `islands/RegistrationForm.tsx`
- Modify: `routes/(auth)/register.tsx`

- [ ] Define typed non-sensitive form values shared between the route and
      island.
- [ ] Render account and company fields in the island without a username input.
- [ ] Track both password values with Preact state, show an inline match or
      mismatch message once confirmation begins, and disable submission on
      mismatch.
- [ ] Mark phone required in HTML and keep password fields empty on every
      render.

### Task 3: Update server-side registration and login

**Files:**

- Modify: `routes/(auth)/register.tsx`
- Modify: `routes/(auth)/login.tsx`

- [ ] Require phone and return submitted non-sensitive values with every
      validation or duplicate-email error.
- [ ] Generate an opaque internal username within the existing 64-character
      database limit.
- [ ] Check duplicate registration by email and update audit details
      accordingly.
- [ ] Accept either email or username in the login identifier field and update
      labels and errors without changing staff username login.

### Task 4: Verify the complete change

**Files:**

- Verify all modified files.

- [ ] Run `deno fmt`.
- [ ] Run `deno task check`.
- [ ] Run `deno task e2e -- tests/e2e/auth/register.spec.ts`.
- [ ] Run `deno task e2e -- tests/e2e/portal/sanger-order.spec.ts`.
- [ ] Inspect `git diff --check` and the final diff for accidental changes.
