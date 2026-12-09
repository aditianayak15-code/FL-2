import type { DecisionId } from "./decisions";
import type { Label } from "./labels";
import type { QuoteHit } from "./quotes";

export interface Point {
  id: DecisionId;
  name: string;
  label: Label;
  quotes: QuoteHit[];
  readings: string[];
  vagueWords: string[];
  question: string;
  cost: number;
}

export interface OpenQuestion {
  id: DecisionId;
  name: string;
  text: string;
  why: string;
  priority: number;
}

export interface AnalyzeStats {
  chars: number;
  confirmed: number;
  unclear: number;
  missing: number;
}

export interface AnalyzeResponse {
  ok: true;
  source: "gemini" | "backup";
  message: string;
  points: Point[];
  questions: OpenQuestion[];
  stats: AnalyzeStats;
  notice?: string;
}

export interface CompareResponse {
  ok: true;
  verdict: "Match" | "Partial" | "Conflict" | "No clear answer";
  reason: string;
  source: "gemini" | "local";
}

export interface ApiError {
  ok: false;
  error: string;
}
