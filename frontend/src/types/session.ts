export interface SalesSession {
  id: string;
  sales_id: string;
  customer_id: string;
  status: "created" | "active" | "completed" | "cancelled";
  session_type: "video" | "voice" | "text";
  livekit_room_name?: string;
  customer_join_url?: string;
  customer_link_sent: boolean;
  started_at?: string;
  ended_at?: string;
  duration_seconds: number;
  recording_path?: string;
  report_json?: Record<string, unknown>;
  report_generated_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SessionReport {
  session_id: string;
  duration_seconds: number;
  transcript_segment_count: number;
  analysis_event_count: number;
  report: Record<string, unknown> | null;
  generated_at: string | null;
}

export interface TranscriptSegment {
  id: string;
  session_id: string;
  speaker: "sales" | "customer";
  text: string;
  start_time_seconds?: number;
  end_time_seconds?: number;
  confidence: number;
  created_at: string;
}

export interface SessionDetail extends SalesSession {
  transcript_segments: TranscriptSegment[];
  analysis_events: AnalysisEvent[];
}

export interface AnalysisEvent {
  id: string;
  session_id: string;
  event_type: "sentiment" | "intent" | "objection" | "purchase_score" | "stage" | "script";
  payload: Record<string, unknown>;
  created_at: string;
}

export interface SessionStats {
  total_sessions: number;
  active_sessions: number;
  completed_sessions: number;
  avg_duration_seconds: number;
  avg_purchase_score: number;
  conversion_rate: number;
}
