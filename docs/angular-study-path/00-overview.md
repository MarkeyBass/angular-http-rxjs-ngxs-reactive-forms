# Angular Study Path

## Goal

Study Angular in a focused way that matches your interview target:

- `HttpClient` + service layer
- `RxJS` streams and operators
- `NGXS` state architecture
- `Reactive Forms`

This path assumes:

- you already finished Angular's first-app tutorial
- you are strong in React
- you want concise, memorable examples instead of a giant reference

## The Example App

All chapters use one small domain: `Clinical Alerts`.

Think of it as a dashboard where a care team can:

- load alerts from a REST API
- filter alerts by status and text
- select one alert
- edit or acknowledge an alert

This is helpful because the same data shape appears everywhere:

- HTTP requests
- RxJS streams
- NGXS state
- Reactive forms

## Angular Mental Model For React Developers

Use this translation table as your quick reset:

- React component state -> Angular component fields, observables, or form state
- React context/global store -> Angular DI services or NGXS store
- `useEffect` -> RxJS pipelines, Angular lifecycle, or action handlers
- controlled form inputs -> Reactive Forms controls
- memoized derived data -> selectors, pure mapping functions, or view-model streams
- JSX conditionals/lists -> Angular templates with `@if` and `@for`

The biggest mindset shift is this:

Angular encourages you to separate responsibilities very clearly.

- components render and handle UI events
- services talk to APIs and hide transport details
- store manages shared application state
- forms manage input state and validation
- RxJS connects async flows across all of them

## What We Will Not Focus On

To stay aligned with your interview target, this tutorial does **not** focus on:

- signals as a main state pattern
- signal forms
- SSR
- advanced routing patterns

Small note: modern Angular talks a lot about signals. They matter, but if the company mostly uses classic observable-based Angular plus `NGXS`, you should master that first.

## Angular Version Note

This workspace uses Angular `21`, while your interview context mentions Angular `18`.

That is okay for study because the main patterns here are still transferable:

- standalone app setup
- `provideHttpClient()`
- RxJS-driven services
- reactive forms
- store-based state management

Where Angular `21` introduces newer options, this guide keeps them secondary.

## Official Guidance Behind This Study Path

This tutorial is based on current Angular guidance:

- use standalone-first app structure
- configure HTTP through `provideHttpClient()`
- prefer functional interceptors with `withInterceptors()`
- keep components lean
- use Reactive Forms for stable, production-ready form work
- use `async` pipe and RxJS operators for async UI
- use `takeUntilDestroyed()` when you must subscribe manually

## Suggested Reading Order

1. `01-http-client-and-service-layer.md`
2. `02-rxjs-streams-and-operators.md`
3. `03-ngxs-state-architecture.md`
4. `04-reactive-forms.md`
5. `05-putting-it-together.md`
6. `06-cheatsheet-and-review.md`

## What To Remember

If you remember only one sentence from this file, make it this:

> In Angular, UI, API access, shared state, and form state are usually modeled as separate layers, and RxJS is the glue between them.

## Small Exercise

Before moving on, answer these from memory:

1. What is the difference between a component and a service in Angular?
2. Why would shared alert data belong in `NGXS` instead of only inside one component?
3. Why are Reactive Forms better suited than hand-written input state for this tutorial?
