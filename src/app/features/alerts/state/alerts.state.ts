import { inject, Injectable } from '@angular/core';
import { Action, Selector, State, StateContext } from '@ngxs/store';
import { catchError, tap, throwError } from 'rxjs';
import { AlertsApiService } from '../data-access/alerts-api.service';
import { AlertListItem } from '../models/alert.model';
import { LoadAlerts } from './alerts.actions';
import { AlertsStateModel } from './alerts-state.model';

@State<AlertsStateModel>({
  name: 'alerts',
  defaults: {
    alerts: [],
    selectedAlertId: null,
    statusFilter: 'all',
    loading: false,
    error: null,
  },
})
@Injectable()
export class AlertsState {
  private alertsApi = inject(AlertsApiService);

  @Selector()
  static alerts(state: AlertsStateModel): AlertListItem[] {
    return state.alerts;
  }

  @Selector()
  static filteredAlerts(state: AlertsStateModel): AlertListItem[] {
    if (state.statusFilter === 'all') {
      return state.alerts;
    }
    return state.alerts.filter((alert) => alert.status === state.statusFilter);
  }

  @Selector()
  static loading(state: AlertsStateModel): boolean {
    return state.loading;
  }

  @Selector()
  static error(state: AlertsStateModel): string | null {
    return state.error;
  }

  @Action(LoadAlerts)
  loadAlerts(ctx: StateContext<AlertsStateModel>) {
    ctx.patchState({ loading: true, error: null });

    return this.alertsApi.getAlerts().pipe(
      tap((alerts) => {
        ctx.patchState({ alerts, loading: false });
      }),
      catchError((error: unknown) => {
        ctx.patchState({
          loading: false,
          error: 'Failed to load alerts',
        });
        return throwError(() => error);
      })
    );
  }
}
