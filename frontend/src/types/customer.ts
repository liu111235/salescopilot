export interface Customer {
  id: string;
  name: string;
  phone: string;
  wechat_id?: string;
  source: string;
  status: string;
  intent_vehicle?: string;
  budget_range?: string;
  purchase_timeframe?: string;
  decision_stage?: string;
  customer_type?: string;
  tags: string[];
  notes?: string;
  assigned_to?: string;
  created_at: string;
  updated_at: string;
}

export interface CustomerProfile {
  id: string;
  customer_id: string;
  session_id?: string;
  decision_stage?: string;
  core_need?: string;
  customer_type?: string;
  purchase_probability?: string;
  purchase_score: number;
  score_reason: {
    positive_signals: string[];
    warning_signals: string[];
  };
  interests: string[];
  concerns: string[];
  objections: { type: string; handled: boolean }[];
  sentiment_timeline: { timestamp: number; emotion: string; confidence: number }[];
  next_contact_time?: string;
  follow_suggestions?: string;
  generated_at: string;
}
