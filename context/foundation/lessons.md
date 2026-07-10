# Lessons Learned

> Append-only register of recurring rules and patterns. Re-read at start by /10x-frame, /10x-research, /10x-plan, /10x-plan-review, /10x-implement, /10x-impl-review.

## Submit component contracts must match real call sites

- Context: `src/components/trips/TripStartForm.tsx:225`, `src/components/auth/SubmitButton.tsx:5`
- Problem: A shared submit component started requiring an `icon` prop, but a new call site rendered it without that prop. TypeScript then failed on the form even though the runtime intent was just a text submit button.
- Rule: Shared UI component props must stay aligned with all intended call sites; make props optional unless every real usage truly requires them.
- Applies to: Shared form controls and reusable UI primitives

## Commituj dopiero po ukończeniu całego zadania

- **Context**: Implementacja złożonego, wielofazowego zadania deweloperskiego.
- **Problem**: Tworzenie commitów po każdej pojedynczej fazie zanieczyszcza historię repozytorium. Kod może pozostawać w przejściowym, niedziałającym stanie, co utrudnia review i revert.
- **Rule**: Zrealizuj całe zadanie do końca, doprowadzając funkcjonalność do w pełni działającego stanu, a dopiero na samym końcu pogrupuj zmiany logicznie i utwórz przemyślane commity.
- **Applies to**: all
