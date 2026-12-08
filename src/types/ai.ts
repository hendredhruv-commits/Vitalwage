import type { ForecastScenarioAssumptions } from './domain';

export type AiEndpointTask =
  | 'recovery_plan'
  | 'forecast_consultant'
  | 'parse_simulation'
  | 'production_advice'
  | 'risk_explain'
  | 'employee_assistant'
  | 'report_summary';

export interface ParsedSimulationPayload {
  isResetCommand?: boolean;
  presetOverride?: 'optimistic' | 'realistic' | 'pessimistic' | null;
  mergeWithCurrent?: boolean;
  scenarioLabel?: string;
  patch?: Partial<ForecastScenarioAssumptions>;
  interpretationSummary?: string;
}

export interface AiResponsePayload {
  configured: boolean;
  model?: string;
  text: string;
  structured?: {
    directAnswer?: string;
    calculatedFigures?: string[];
    assumptions?: string[];
    riskAssessment?: string;
    nextSteps?: string[];
  };
  simulationDirective?: ParsedSimulationPayload;
  recommendations?: Array<{
    problem: string;
    action: string;
    reason: string;
    priority: 'Critical' | 'High' | 'Medium';
    estimatedImpactInr: number;
    suggestedTimeline: string;
    departmentId: string;
  }>;
  error?: string;
}
