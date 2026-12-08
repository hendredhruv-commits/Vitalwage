import type { AiEndpointTask, AiResponsePayload } from '../types/ai';

export async function requestAiAnalysis(params: {
  task: AiEndpointTask;
  question?: string;
  contextData: Record<string, unknown>;
}): Promise<AiResponsePayload> {
  try {
    const res = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = (await res.json()) as AiResponsePayload;
    if (!res.ok) {
      return {
        configured: data.configured ?? false,
        text: data.text || 'AI service encountered an error.',
        error: data.error || `HTTP ${res.status}`,
      };
    }
    return data;
  } catch (err) {
    return {
      configured: false,
      text: 'Could not reach the VITALWAGE AI endpoint. Deterministic calculations remain fully operational.',
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export async function checkAiHealth(): Promise<{ geminiConfigured: boolean; model?: string }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { geminiConfigured: false };
    const data = (await res.json()) as { geminiConfigured?: boolean; model?: string };
    return { geminiConfigured: Boolean(data.geminiConfigured), model: data.model };
  } catch {
    return { geminiConfigured: false };
  }
}
