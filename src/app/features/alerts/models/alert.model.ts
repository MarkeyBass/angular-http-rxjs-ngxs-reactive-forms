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
