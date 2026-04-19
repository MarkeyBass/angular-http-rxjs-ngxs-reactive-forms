# HttpClient And Service Layer

## Goal

Learn the clean Angular shape for API access:

`component -> service/facade -> HttpClient -> REST API`

## Why This Matters

If you put raw HTTP calls in components, the UI becomes hard to test, hard to reuse, and hard to move into state management later.

The service layer gives you:

- one place for API URLs
- one place for mapping DTOs
- easier testing
- easier integration with `NGXS`

## Best Practice Shape

Angular's current guidance is to provide HTTP through DI with `provideHttpClient()`.

File: `src/app/app.config.ts`

```ts
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([authInterceptor, traceInterceptor])
    ),
  ],
};
```

What this snippet is doing:

- `provideHttpClient()` tells Angular to register `HttpClient` in the app
- that means services can later inject `HttpClient`
- `withInterceptors(...)` says "before requests leave the app, and when responses come back, run these shared functions too"

Important idea:

- app config sets up the HTTP system
- services use `HttpClient`
- components do not know transport details

## Suggested Folder Shape

To keep things readable, put files in folders by responsibility:

```text
src/app/
  core/
    http/
      trace.interceptor.ts
  features/
    alerts/
      data-access/
        alerts-api.service.ts
      models/
        alert.model.ts
      ui/
        alerts-page.component.ts
```

Why this is useful:

- `core/` is for app-wide infrastructure
- `features/alerts/` keeps alert-related code together
- `data-access/` is a natural place for API services
- `models/` keeps shared types easy to find

## Example Domain Model

File: `src/app/features/alerts/models/alert.model.ts`

```ts
export interface AlertDto {
  id: string;
  patientName: string;
  severity: 'low' | 'medium' | 'high';
  status: 'new' | 'acknowledged' | 'resolved';
  createdAtUtc: string;
  summary: string;
}

export interface AlertListItem {
  id: string;
  patientName: string;
  severity: 'low' | 'medium' | 'high';
  status: 'new' | 'acknowledged' | 'resolved';
  createdAtLabel: string;
  summary: string;
}
```

## Minimal Service Example

File: `src/app/features/alerts/data-access/alerts-api.service.ts`

```ts
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AlertsApiService {
  private http = inject(HttpClient);
  private baseUrl = '/api/alerts';

  getAlerts(): Observable<AlertListItem[]> {
    return this.http.get<AlertDto[]>(this.baseUrl).pipe(
      map((alerts) =>
        alerts.map((alert) => ({
          id: alert.id,
          patientName: alert.patientName,
          severity: alert.severity,
          status: alert.status,
          createdAtLabel: new Date(alert.createdAtUtc).toLocaleString(),
          summary: alert.summary,
        }))
      )
    );
  }

  acknowledgeAlert(id: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/acknowledge`, {});
  }
}
```

Read this snippet in order:

1. `inject(HttpClient)` gives the service access to Angular's HTTP client
2. `this.http.get<AlertDto[]>(this.baseUrl)` makes a GET request and expects an array of `AlertDto`
3. the result is an `Observable`, not the final array yet
4. `.pipe(...)` lets us transform the observable result
5. `map(...)` changes the API response shape into the shape the UI wants

## What Are `pipe()` And `map()`?

These come from `RxJS`, which Angular uses heavily for async work.

### `pipe()`

`pipe()` is how you attach RxJS operators to an observable.

Think of it like:

> "Take this async stream, then run these steps on it."

Example:

```ts
this.http.get<AlertDto[]>('/api/alerts').pipe(
  map((alerts) => alerts.slice(0, 5))
);
```

That means:

- start with the HTTP observable
- when it emits data, run `map(...)`
- return a new observable with the transformed result

### `map()`

`map()` transforms each emitted value into a new value.

In this file, the backend returns `AlertDto[]`, but the UI wants `AlertListItem[]`.

So this:

```ts
map((alerts) =>
  alerts.map((alert) => ({
    id: alert.id,
    patientName: alert.patientName,
    severity: alert.severity,
    status: alert.status,
    createdAtLabel: new Date(alert.createdAtUtc).toLocaleString(),
    summary: alert.summary,
  }))
)
```

means:

- take the emitted `AlertDto[]`
- convert each item into a UI-friendly object
- emit the new `AlertListItem[]`

There are two different `map`s here:

- outer RxJS `map(...)`: transforms the emitted value from the observable
- inner array `.map(...)`: transforms each item in the array

That can look confusing at first, but they are different tools with the same name.

## Why This Example Is Good

- `HttpClient` stays inside the service
- DTOs are separate from UI models
- mapping happens once, in one place
- the return type is strongly typed

This is much easier to plug into `NGXS` later.

## React Comparison

In React, people often write fetch logic inside:

- `useEffect`
- custom hooks
- query libraries

In Angular, a common first step is simpler:

- put transport code in a service
- inject the service where needed
- let components focus on display and events

Think of an Angular service as a reusable data access object with DI built in.

## Interceptors

Interceptors are for cross-cutting concerns, not feature logic.

## What Is An Interceptor?

An interceptor is a shared function that can see every HTTP request before it leaves the app, and every response before the rest of your app receives it.

Think of it like a checkpoint around HTTP.

Request flow:

`service -> HttpClient -> interceptor(s) -> backend`

Response flow:

`backend -> interceptor(s) -> service/component/store`

This is useful when the same rule should apply to many requests.

Examples:

- attach an auth token
- attach a trace ID
- log request timing
- normalize common error handling

It is **not** for feature-specific logic like "format alert timestamp for this screen".

Good uses:

- auth header
- correlation or trace ID
- global logging
- common error transformation

Bad uses:

- feature-specific data mapping
- local component decisions
- form validation logic

Minimal interceptor example:

File: `src/app/core/http/trace.interceptor.ts`

```ts
import { HttpInterceptorFn } from '@angular/common/http';

export const traceInterceptor: HttpInterceptorFn = (req, next) => {
  const tracedReq = req.clone({
    setHeaders: {
      'X-Trace-Id': crypto.randomUUID(),
    },
  });

  return next(tracedReq);
};
```

What this interceptor does:

- it receives the outgoing request as `req`
- it clones the request and adds an `X-Trace-Id` header
- it passes the updated request forward with `next(tracedReq)`

Why clone?

Angular HTTP requests are immutable, so you do not edit the original request directly. You create a modified copy.

### A Plainer Mental Model

If every request must include the same header, you have two choices:

1. add that header manually in every service method
2. add one interceptor and let it happen automatically

Interceptors exist so you can choose option 2.

### What `next()` Means

`next()` means:

> "Continue the HTTP pipeline with this request."

If you do not call `next(...)`, the request will not continue.

## A More Realistic Interceptor Example

File: `src/app/core/http/auth.interceptor.ts`

```ts
import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('auth_token');

  if (!token) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    })
  );
};
```

This means:

- if no token exists, send the request unchanged
- if a token exists, add the auth header to the request
- then continue the request pipeline

## Service vs Interceptor

Use a service when the logic is specific to one feature or endpoint.

Use an interceptor when the logic should apply to many requests automatically.

Examples:

- "Call `/api/alerts` and map the response" -> service
- "Add `Authorization` header to all secure requests" -> interceptor

## Keep Components Lean

Good:

File: `src/app/features/alerts/ui/alerts-page.component.ts`

```ts
alerts$ = this.alertsApi.getAlerts();
```

Avoid:

File: `src/app/features/alerts/ui/alerts-page.component.ts`

```ts
this.http.get('/api/alerts').pipe(
  map(...),
  catchError(...),
  switchMap(...)
);
```

If a component starts knowing URLs, headers, DTO shapes, or backend quirks, it is already doing too much.

## Common Mistakes

- calling `HttpClient` directly from a component
- using `any` for API responses
- mixing DTO mapping with template logic
- putting every possible concern in an interceptor
- returning untyped `Observable<object>`

## Memory Hook

Remember this phrase:

> Services know the API. Components know the screen.

## Interview Notes

Be ready to say:

- "I configure `HttpClient` once at the app level with `provideHttpClient()`."
- "I keep API access in services and return typed observables."
- "I map transport DTOs into view models before the UI consumes them."
- "I use interceptors only for cross-cutting concerns."

## Small Exercise

Write down, without looking:

1. What belongs in an interceptor?
2. What belongs in a service?
3. Why is DTO-to-view-model mapping useful?

## Render Flow In This App

The current app now has a small routed shell with two pages:

- `Home`
- `Posts`

That makes the service-layer example easier to see in a real application shape.

## Actual Files Involved

- `src/main.ts`
- `src/app/app.config.ts`
- `src/app/app.ts`
- `src/app/app.html`
- `src/app/app.routes.ts`
- `src/app/features/home/ui/home-page.component.ts`
- `src/app/features/posts/ui/posts-page.component.ts`
- `src/app/features/posts/data-access/posts-api.service.ts`

## Concrete Render Flow

Here is the actual flow for how the posts page appears:

`main.ts`
-> bootstraps `App`
-> `App` renders the app shell and `<router-outlet />`
-> the router reads `app.routes.ts`
-> `/posts` maps to `PostsPageComponent`
-> `PostsPageComponent` calls `PostsApiService`
-> `PostsApiService` uses `HttpClient`
-> the posts template renders `posts$ | async`

## What Each File Does

### `src/main.ts`

Starts the Angular application by bootstrapping the root `App` component.

### `src/app/app.config.ts`

Registers the router and `HttpClient` once for the whole app.

This is where Angular DI learns:

- what routes exist
- that `HttpClient` is available
- which interceptors should run

### `src/app/app.ts`

Defines the root shell component.

It does **not** fetch posts itself.

Its job is to provide the top-level layout and import routing directives like:

- `RouterOutlet`
- `RouterLink`
- `RouterLinkActive`

### `src/app/app.html`

Contains the shared app layout:

- header
- navigation
- main content area
- `<router-outlet />`

The router outlet is the placeholder where the active page component is inserted.

### `src/app/app.routes.ts`

Maps URLs to page components:

- `/` -> home page
- `/posts` -> posts page

Because there is no redirect now, Angular shows a real home page at `/`.

### `src/app/features/home/ui/home-page.component.ts`

Defines the home page component.

Important standalone note:

Because its template uses `routerLink`, the component must import `RouterLink`.

That is a good Angular standalone rule to remember:

> If a standalone component template uses a directive, that component must import it.

### `src/app/features/posts/ui/posts-page.component.ts`

Creates `posts$` by calling the service:

```ts
posts$ = this.postsApi.getPosts();
```

This keeps the component thin.

### `src/app/features/posts/data-access/posts-api.service.ts`

Uses `HttpClient` to fetch posts and map the backend DTO into a UI-friendly shape.

That is the service-layer pattern in practice:

- service owns transport details
- component owns rendering

## Mental Model

The root component does not directly render posts.

It renders the app shell.

The router inserts the active page into the outlet.

Then the active page loads its own feature data through a service.

## Best-Practice Notes From This Implementation

- Keep `App` as a shell, not a feature page.
- Keep routes in `app.routes.ts`, not scattered across components.
- Keep page components small and focused.
- Keep HTTP calls in `data-access` services.
- Use `RouterLink` and `RouterLinkActive` in the shell for accessible navigation.
- In standalone Angular, always import the directives a template uses.
