import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideStore } from '@ngxs/store';

import { routes } from './app.routes';
import { traceInterceptor } from './core/http/trace.interceptor';
import { AlertsState } from './features/alerts/state/alerts.state';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([traceInterceptor])),
    provideStore([AlertsState]),
  ],
};
