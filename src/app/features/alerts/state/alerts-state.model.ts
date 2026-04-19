import { AlertListItem } from '../models/alert.model';

export interface AlertsStateModel {
  alerts: AlertListItem[];
  selectedAlertId: string | null;
  statusFilter: 'all' | 'new' | 'acknowledged' | 'resolved';
  loading: boolean;
  error: string | null;
}
