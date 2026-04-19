# Cheatsheet And Review

## The Fast Mental Model

Use this as your quick Angular reset:

- component = UI and events
- service = API access and mapping
- RxJS = async flow and composition
- `NGXS` = shared feature state
- Reactive Forms = input state and validation

## If You See X, Reach For Y

- load data from REST API -> `HttpClient` inside a service
- add auth or trace headers -> interceptor
- cancel stale search requests -> `switchMap`
- combine filters and data -> `combineLatest`
- avoid repeated request spam from typing -> `debounceTime` + `distinctUntilChanged`
- render observable data in template -> `async` pipe
- manual subscription cleanup -> `takeUntilDestroyed()`
- shared alerts state across components -> `NGXS`
- input validation -> `Reactive Forms`
- field depends on another field -> group validator or dynamic validators

## The Four Most Important Angular Sentences

1. Services know the API. Components know the screen.
2. RxJS describes async behavior better than nested subscriptions.
3. `NGXS` stores shared feature state, not every temporary UI detail.
4. Reactive Forms keep form state in the application model, not only in the template.

## HTTP And Service Layer Review

Remember:

- configure HTTP once with `provideHttpClient()`
- prefer functional interceptors with `withInterceptors()`
- inject `HttpClient` into services, not directly into every component
- return typed observables
- map DTOs before the UI consumes them

Good question to answer:

> Why not call `HttpClient` directly from a component?

Expected answer:

Because it mixes rendering with transport logic and makes reuse, testing, and state integration harder.

## RxJS Review

Most important operator meanings:

- `map` = transform value
- `switchMap` = cancel previous request, keep latest
- `combineLatest` = derive from multiple streams
- `debounceTime` = wait before emitting
- `distinctUntilChanged` = skip duplicate consecutive values
- `catchError` = recover or provide fallback
- `shareReplay(1)` = reuse latest emitted result

Golden rule:

Prefer one readable stream over many nested `subscribe()` calls.

## NGXS Review

Remember this loop:

`dispatch action -> state handler runs -> state updates -> selector emits -> UI updates`

Core pieces:

- action = event
- state model = stored shape
- state class = update logic
- selector = read model for UI
- service = async boundary to API

Good interview point:

`NGXS` often feels approachable because the action handlers, selectors, and state definition stay close together.

## Reactive Forms Review

Remember:

- define controls in code
- bind them in the template
- add validators in code
- show errors after `dirty` or `touched`
- use `valueChanges` for search/filter flows

Common improvement:

If validation depends on another field, move that rule to the `FormGroup`.

## Common Mistakes To Avoid

- direct HTTP calls inside presentation components
- using `subscribe()` everywhere instead of `async` pipe
- storing local-only UI noise in global state
- showing validation errors too early
- using vague types like `any`
- making selectors or templates do heavy business logic

## Angular Vs React Quick Mapping

- React `useEffect` for data fetch -> Angular service + observable + `async` pipe
- React Redux store -> Angular `NGXS` store
- React controlled inputs -> Angular `Reactive Forms`
- React custom hooks for async reuse -> Angular services
- React derived selectors -> Angular selectors / mapped streams

## 10 Interview Questions To Practice

1. Why do Angular apps often put API logic in services?
2. What problem does `switchMap` solve?
3. When would you use `takeUntilDestroyed()`?
4. Why use `async` pipe instead of manual subscription in a template-driven view?
5. What belongs in an interceptor?
6. When should state go into `NGXS`?
7. What is the difference between `patchState()` and `setState()`?
8. Why use Reactive Forms for complex forms?
9. How do you show validation errors without hurting UX?
10. How would you connect a filter form to API-backed data?

## Practice Drills

Repeat these until they feel easy:

1. Write a typed `AlertsApiService` from memory.
2. Write a search stream using `debounceTime`, `distinctUntilChanged`, and `switchMap`.
3. Write one `NGXS` state with one action and one selector.
4. Write one reactive form with one required field and one minlength validator.
5. Explain the end-to-end flow from form input to rendered list without looking at notes.

## Final Memory Hook

If the interview gets stressful, fall back to this:

> Angular is easier when you keep the layers clean: forms for input, RxJS for async flow, services for APIs, and NGXS for shared state.
