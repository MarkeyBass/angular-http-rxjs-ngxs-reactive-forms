import { AlertsStateModel } from './alerts-state.model';

export class LoadAlerts {
  static readonly type = '[Alerts] Load';
}

export class ChangeStatusFilter {
  static readonly type = '[Alerts] Change Status Filter';

  constructor(public readonly status: AlertsStateModel['statusFilter']) {}
}

export class ChangeSearchText {
  static readonly type = '[Alerts] Change Search Text';

  constructor(public readonly searchText: string) {}
}
