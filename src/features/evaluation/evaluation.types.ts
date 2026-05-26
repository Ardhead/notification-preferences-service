export interface EvaluateRequest {
  userId: string;
  notificationType: string;
  channel: string;
  region?: string;
  datetime: string;
}

export interface EvaluateResponse {
  decision: 'allow' | 'deny';
  reason: string | null;
  explanation: string;
}
