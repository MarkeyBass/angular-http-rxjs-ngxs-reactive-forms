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

export class SelectAlert {
  static readonly type = '[Alerts] Select';

  constructor(public readonly alertId: string | null) {}
}

export class AcknowledgeAlert {
  static readonly type = '[Alerts] Acknowledge';

  constructor(
    public readonly id: string,
    public readonly note: string
  ) {}
}
