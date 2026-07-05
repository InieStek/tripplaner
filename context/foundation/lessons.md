# Lessons Learned

> Append-only register of recurring rules and patterns. Re-read at start by /10x-frame, /10x-research, /10x-plan, /10x-plan-review, /10x-implement, /10x-impl-review.

## Submit component contracts must match real call sites

- Context: `src/components/trips/TripStartForm.tsx:225`, `src/components/auth/SubmitButton.tsx:5`
- Problem: A shared submit component started requiring an `icon` prop, but a new call site rendered it without that prop. TypeScript then failed on the form even though the runtime intent was just a text submit button.
- Rule: Shared UI component props must stay aligned with all intended call sites; make props optional unless every real usage truly requires them.
- Applies to: Shared form controls and reusable UI primitives
