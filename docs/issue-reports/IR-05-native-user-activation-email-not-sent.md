# IR-05: New native users get no activation or password reset email

| | |
| --- | --- |
| **Status** | Open |
| **Component** | OpenText Core SDP SaaS sign-in (native users) |
| **First seen** | 2026-12-17 |
| **Last updated** | 2026-12-17 |
| **SDP defect** | #19031 |
| **Workaround** | None for signing in. The E2E pipeline skips the signed-in tests until the test user's secrets exist. |

## Summary

SDP sends no activation email to a newly created native user, and "Forgot password" on the SaaS sign-in
page sends no reset email either. An admin cannot set a native user's password, so the user can never
sign in. This blocks the dedicated test user for our real-tenant Playwright tests.

## What happened

We created two native users in the shared space for automated end-to-end tests. Both show as active.
Neither received an activation email. Requesting a password reset from the sign-in page for either user
also produced no email.

## What we expected

An activation email when the user is created, and a reset email when "Forgot password" is used, so the
user can set a password and sign in.

## Steps to reproduce

1. As a space admin, create a native user whose email address can receive external mail.
2. Wait for the activation email.
3. On the SaaS sign-in page, enter the user's email, choose "Forgot password" and wait for the reset email.

## Evidence

- The mailbox receives external mail normally (tested from a mailbox outside our organization).
- The second user was created after its address already existed, ruling out a timing issue.
- A Microsoft 365 message trace for both addresses shows no message from the SaaS sign-in service, so
  the mail was not rejected or quarantined on our side.

## Root cause (our analysis)

Unknown. The message trace shows the email is never delivered to our mail system, so the cause appears
to be on the sending side. We have not yet ruled out the license type assigned to the users.

## Workaround

None for signing in. The private E2E pipeline was built to run the tenant smoke test and skip the
sign-in setup and signed-in plugin tests, with a notice, while the test user's secrets are absent.
Everything that does not need a signed-in session continues.

## Suggested fix

Send activation and reset emails for native users, or let a space admin set or reset a native user's
password directly.

## Notes

Dated updates, newest first.

- **2026-12-17**: Report created.
