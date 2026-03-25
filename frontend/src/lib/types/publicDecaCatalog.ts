import type { DecaDrillCluster, DecaEvent, GeneratedDecaScenario } from "./drills";

export interface PublicDecaCatalogScenarioSummary {
  id: string;
  title: string;
  topic: string;
  summary: string;
  createdAt: string;
  batchId: string;
}

export interface PublicDecaCatalogResponse {
  eventCode: DecaEvent;
  eventName: string;
  cluster: DecaDrillCluster;
  total: number;
  scenarios: PublicDecaCatalogScenarioSummary[];
}

export interface PublicDecaCatalogSummaryResponse {
  total: number;
}

export type PublicDecaCatalogScenario = GeneratedDecaScenario;
