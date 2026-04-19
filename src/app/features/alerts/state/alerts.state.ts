import { inject, Injectable } from '@angular/core';
import { Action, Selector, State, StateContext } from '@ngxs/store';
import { catchError, EMPTY, tap, throwError } from 'rxjs';
import { AlertsApiService } from '../data-access/alerts-api.service';
import { AlertListItem } from '../models/alert.model';
import {
  AcknowledgeAlert,
  ChangeSearchText,
  ChangeStatusFilter,
  LoadAlerts,
  SelectAlert,
} from './alerts.actions';
import { AlertsStateModel } from './alerts-state.model';

@State<AlertsStateModel>({
  name: 'alerts',
  defaults: {
    alerts: [],
    selectedAlertId: null,
    statusFilter: 'all',
    searchText: '',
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
    const byStatus =
      state.statusFilter === 'all'
        ? state.alerts
        : state.alerts.filter((alert) => alert.status === state.statusFilter);

    const q = state.searchText.trim().toLowerCase();
    if (!q) {
      return byStatus;
    }

    return byStatus.filter(
      (alert) =>
        alert.patientName.toLowerCase().includes(q) ||
        alert.summary.toLowerCase().includes(q)
    );
  }

  @Selector()
  static loading(state: AlertsStateModel): boolean {
    return state.loading;
  }

  @Selector()
  static error(state: AlertsStateModel): string | null {
    return state.error;
  }

  @Selector()
  static selectedAlertId(state: AlertsStateModel): string | null {
    return state.selectedAlertId;
  }

  @Selector()
  static selectedAlert(state: AlertsStateModel): AlertListItem | null {
    const id = state.selectedAlertId;
    if (!id) {
      return null;
    }
    return state.alerts.find((a) => a.id === id) ?? null;
  }

  @Action(SelectAlert)
  selectAlert(ctx: StateContext<AlertsStateModel>, action: SelectAlert) {
    ctx.patchState({ selectedAlertId: action.alertId });
  }

  @Action(ChangeStatusFilter)
  changeStatusFilter(
    ctx: StateContext<AlertsStateModel>,
    action: ChangeStatusFilter
  ) {
    ctx.patchState({ statusFilter: action.status });
  }

  @Action(ChangeSearchText)
  changeSearchText(
    ctx: StateContext<AlertsStateModel>,
    action: ChangeSearchText
  ) {
    ctx.patchState({ searchText: action.searchText });
  }

  @Action(AcknowledgeAlert)
  acknowledgeAlert(
    ctx: StateContext<AlertsStateModel>,
    action: AcknowledgeAlert
  ) {
    ctx.patchState({ error: null });

    return this.alertsApi.acknowledgeAlert(action.id, action.note).pipe(
      tap(() => {
        const state = ctx.getState();
        const alerts = state.alerts.map((alert) =>
          alert.id === action.id
            ? { ...alert, status: 'acknowledged' as const }
            : alert
        );
        ctx.patchState({
          alerts,
          selectedAlertId: null,
        });
      }),
      catchError(() => {
        ctx.patchState({ error: 'Failed to acknowledge alert' });
        return EMPTY;
      })
    );
  }

  @Action(LoadAlerts)
  loadAlerts(ctx: StateContext<AlertsStateModel>) {
    // Step 5 (session cache): reuse in-memory list for this SPA tab when already loaded.
    if (ctx.getState().alerts.length > 0) {
      ctx.patchState({ loading: false, error: null });
      return EMPTY;
    }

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
