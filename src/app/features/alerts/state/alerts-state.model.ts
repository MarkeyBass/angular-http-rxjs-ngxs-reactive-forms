import { AlertListItem } from '../models/alert.model';

export interface AlertsStateModel {
  alerts: AlertListItem[];
  selectedAlertId: string | null;
  statusFilter: 'all' | 'new' | 'acknowledged' | 'resolved';
  /** Client-side search across patient name and summary (Phase 3). */
  searchText: string;
  loading: boolean;
  error: string | null;
}
