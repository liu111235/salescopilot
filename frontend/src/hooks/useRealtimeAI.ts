"use client";

import { useState, useCallback, useRef } from "react";
import type { SentimentResult, IntentResult, ObjectionResult, PurchaseScoreResult, StageProgress, ScriptRecommendation } from "@/types";

interface AIState {
  sentiment: SentimentResult | null;
  intent: IntentResult | null;
  objection: ObjectionResult | null;
  purchaseScore: PurchaseScoreResult | null;
  stage: StageProgress | null;
  scriptRecommendations: ScriptRecommendation[];
  history: {
    sentiments: SentimentResult[];
    scores: { timestamp: number; score: number }[];
  };
}

export function useRealtimeAI() {
  const [aiState, setAiState] = useState<AIState>({
    sentiment: null,
    intent: null,
    objection: null,
    purchaseScore: null,
    stage: null,
    scriptRecommendations: [],
    history: {
      sentiments: [],
      scores: [],
    },
  });

  const historyRef = useRef(aiState.history);
  historyRef.current = aiState.history;

  const handleAnalysisEvent = useCallback((type: string, data: Record<string, unknown>) => {
    setAiState((prev) => {
      const next = { ...prev };

      switch (type) {
        case "sentiment":
          next.sentiment = data as unknown as SentimentResult;
          next.history = {
            ...prev.history,
            sentiments: [...prev.history.sentiments.slice(-49), data as unknown as SentimentResult],
          };
          break;
        case "intent":
          next.intent = data as unknown as IntentResult;
          break;
        case "objection":
          next.objection = data as unknown as ObjectionResult;
          break;
        case "purchase_score":
          next.purchaseScore = data as unknown as PurchaseScoreResult;
          next.history = {
            ...prev.history,
            scores: [...prev.history.scores.slice(-99), {
              timestamp: Date.now() / 1000,
              score: (data as unknown as PurchaseScoreResult).score,
            }],
          };
          break;
        case "stage":
          next.stage = data as unknown as StageProgress;
          break;
        case "script_recommendations":
          next.scriptRecommendations = data as unknown as ScriptRecommendation[];
          break;
      }

      return next;
    });
  }, []);

  const clearState = useCallback(() => {
    setAiState({
      sentiment: null,
      intent: null,
      objection: null,
      purchaseScore: null,
      stage: null,
      scriptRecommendations: [],
      history: { sentiments: [], scores: [] },
    });
  }, []);

  return { aiState, handleAnalysisEvent, clearState };
}
