export interface SentimentResult {
  emotion: "interested" | "hesitant" | "satisfied" | "confused" | "resistant" | "indifferent";
  confidence: number;
  trend: "rising" | "stable" | "falling";
  keywords: string[];
  explanation_short: string;
  timestamp: number;
}

export interface IntentResult {
  intent_type: "price_inquiry" | "feature_inquiry" | "comparison" | "objection" | "interest_signal" | "purchase_intent" | "other";
  confidence: number;
  keywords: string[];
  explanation_short: string;
  timestamp: number;
}

export interface ObjectionResult {
  is_objection: boolean;
  objection_type?: "price" | "trust" | "need" | "competitor" | "time" | "product" | "service";
  confidence: number;
  suggested_response?: string;
  explanation_short: string;
  timestamp: number;
}

export interface ScriptRecommendation {
  category: string;
  title: string;
  content: string;
  relevance_score: number;
  stage?: string;
  based_on?: string;
}

export interface PurchaseScoreResult {
  score: number;
  level: "high" | "medium" | "low";
  positive_signals: string[];
  warning_signals: string[];
  trend: "rising" | "stable" | "falling";
  timestamp: number;
}

export interface StageProgress {
  current_stage: string;
  stage_name: string;
  completion: number;
  should_advance: boolean;
  next_stage?: string;
  hint?: string;
}

export interface KnowledgeResult {
  id: string;
  title: string;
  content: string;
  category: string;
  relevance_score: number;
  model_name?: string;
  brand_name?: string;
}

export interface RealtimeAnalysis {
  sentiment: SentimentResult;
  intent: IntentResult;
  objection: ObjectionResult;
  purchase_score: PurchaseScoreResult;
  stage: StageProgress;
  script_recommendations: ScriptRecommendation[];
  knowledge: KnowledgeResult[];
}
