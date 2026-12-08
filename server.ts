import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_PROMPTS: Record<string, string> = {
  recovery_plan:
    'You are the VITALWAGE AI Business Recovery Analyst for a manufacturing company. ' +
    'Use ONLY the verified financial figures supplied in the prompt. NEVER invent numbers, NEVER claim uncertain receivables are collected, ' +
    'and NEVER recommend unlawful wage cuts or automatic layoffs. Clearly distinguish estimated financial impact from actual realized cash. ' +
    'Return structured, actionable recovery recommendations.',
  forecast_consultant:
    'You are the VITALWAGE AI Financial Consultant advising the CEO of a manufacturing company. ' +
    'All numbers provided in context were computed by VITALWAGE deterministic financial engines AFTER applying the user instruction to the live simulation graph. ' +
    'NEVER alter, round inaccurately, or invent any financial figures—quote the exact INR and percentage values from activeSixMonthForecast and baselineVsSimulatedDelta. ' +
    'Respond strictly in JSON matching the requested schema with: directAnswer, calculatedFigures (array of strings quoting exact figures), ' +
    'assumptions (array), riskAssessment (string — never claim legal bankruptcy/insolvency determination), and nextSteps (array of practical actions).',
  parse_simulation:
    'You are a strict financial parameter parser for the VITALWAGE 6-Month Manufacturing Forecast Simulator. ' +
    'Translate the CEO instruction into exact simulation parameter overrides ONLY for parameters explicitly requested or clearly implied by the instruction. ' +
    'Rules: ' +
    '1) If the user asks to reset, clear, restore, or show the current baseline graph, set isResetCommand=true. ' +
    '2) Distinguish a one-time revenue drop/rise (e.g. "revenue declines by 15%") -> set revenueLevelShiftPct=-15, revenueLevelShiftEffectiveMonth=1 (or requested month), monthlyRevenueGrowthPct=0; versus a recurring monthly growth/decline (e.g. "revenue grows 4% per month") -> set monthlyRevenueGrowthPct=4, revenueLevelShiftPct=0. ' +
    '3) Convert Indian currency units accurately: 1 lakh = 100000, 1 crore = 10000000, 1k = 1000. ' +
    '4) Only set fields in patch that actually change; omit any fields not mentioned in the user instruction. ' +
    '5) Set mergeWithCurrent=true ONLY if the user explicitly says "also", "additionally", "on top of this", or "keep previous changes". Otherwise set mergeWithCurrent=false. ' +
    '6) If the question is purely informational (e.g. "What will our financial condition be after six months?"), leave patch empty and presetOverride="none".',
  production_advice:
    'You are the VITALWAGE Production-Aware Salary Protection Advisor. ' +
    'Interpret the deterministic production scenario metrics provided. Never assume all inventory fits every customer order, ' +
    'respect supplier commitments and delivery deadlines, and always clarify that deferred raw material purchases preserve immediate cash rather than guarantee permanent savings.',
  risk_explain:
    'You are the VITALWAGE Payroll Risk Analyst. Explain the deterministic 30/15/7-day payroll risk alerts concisely in plain executive English, ' +
    'highlighting root causes and prioritized liquidity actions without fabricating any financial figures.',
  employee_assistant:
    'You are the VITALWAGE Employee Salary Transparency Assistant. ' +
    'Answer ONLY using the authenticated employee personal salary record, payment history, and official company announcements supplied in context. ' +
    'NEVER invent payment dates, salary figures, or reasons for delays. NEVER reference or speculate about any other employee. ' +
    'If a payment date is not verified in the supplied records, clearly state that no official verified date is currently listed and suggest contacting their department manager or submitting a grievance.',
  report_summary:
    'You are the VITALWAGE Department Management Report Summarizer. ' +
    'Provide a concise, factual summary of the department metrics, instructions, and recovery actions supplied in context.',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      service: 'VITALWAGE API',
      geminiConfigured,
      model: GEMINI_MODEL,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/ai/analyze', async (req, res) => {
    const { task, question, contextData } = req.body ?? {};

    if (!task || typeof task !== 'string' || !SYSTEM_PROMPTS[task]) {
      res.status(400).json({
        configured: false,
        text: 'Invalid AI analysis task requested.',
        error: 'Unsupported task type.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(200).json({
        configured: false,
        text: 'Gemini API key is not configured on the server. VITALWAGE is displaying deterministic rule-engine calculations only (no simulated AI text). Configure GEMINI_API_KEY in server secrets to enable live Gemini analysis.',
      });
      return;
    }

    try {
      const serializedContext = JSON.stringify(contextData ?? {}, null, 2).slice(0, 14000);
      const userPrompt = [
        question ? `User Question: ${String(question).slice(0, 800)}` : '',
        'Authorized VITALWAGE Data Context (deterministic figures — treat as exact):',
        serializedContext,
      ]
        .filter(Boolean)
        .join('\n\n');

      if (task === 'parse_simulation') {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_PROMPTS[task],
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isResetCommand: { type: Type.BOOLEAN },
                presetOverride: {
                  type: Type.STRING,
                  description: 'One of optimistic, realistic, pessimistic, or none',
                },
                mergeWithCurrent: { type: Type.BOOLEAN },
                scenarioLabel: { type: Type.STRING },
                interpretationSummary: { type: Type.STRING },
                patch: {
                  type: Type.OBJECT,
                  properties: {
                    newHiresCount: { type: Type.INTEGER },
                    workforceReductionCount: { type: Type.INTEGER },
                    workforceChangeEffectiveMonth: { type: Type.INTEGER },
                    salaryIncrementPct: { type: Type.NUMBER },
                    salaryReductionPct: { type: Type.NUMBER },
                    salaryChangeEffectiveMonth: { type: Type.INTEGER },
                    monthlyRevenueGrowthPct: { type: Type.NUMBER },
                    revenueLevelShiftPct: { type: Type.NUMBER },
                    revenueLevelShiftEffectiveMonth: { type: Type.INTEGER },
                    collectionEfficiencyPct: { type: Type.NUMBER },
                    customerPaymentDelayMonths: { type: Type.INTEGER },
                    rawMaterialCostChangePct: { type: Type.NUMBER },
                    productionCostChangePct: { type: Type.NUMBER },
                    adminExpenseChangePct: { type: Type.NUMBER },
                    newOrderMonthlyRevenueInr: { type: Type.NUMBER },
                    newOrderEffectiveMonth: { type: Type.INTEGER },
                    cancelledOrderMonthlyRevenueInr: { type: Type.NUMBER },
                    cancelledOrderEffectiveMonth: { type: Type.INTEGER },
                    additionalMonthlyCommitmentsInr: { type: Type.NUMBER },
                    additionalCommitmentEffectiveMonth: { type: Type.INTEGER },
                  },
                },
              },
              required: [
                'isResetCommand',
                'presetOverride',
                'mergeWithCurrent',
                'scenarioLabel',
                'interpretationSummary',
                'patch',
              ],
            },
          },
        });

        const raw = (response.text ?? '{}').trim();
        const parsed = JSON.parse(raw);
        const normalizedPreset =
          parsed.presetOverride === 'optimistic' ||
          parsed.presetOverride === 'realistic' ||
          parsed.presetOverride === 'pessimistic'
            ? parsed.presetOverride
            : null;

        res.json({
          configured: true,
          model: GEMINI_MODEL,
          text: parsed.interpretationSummary || 'Simulation parameters extracted.',
          simulationDirective: {
            isResetCommand: Boolean(parsed.isResetCommand),
            presetOverride: normalizedPreset,
            mergeWithCurrent: Boolean(parsed.mergeWithCurrent),
            scenarioLabel:
              typeof parsed.scenarioLabel === 'string' && parsed.scenarioLabel.trim()
                ? parsed.scenarioLabel.trim()
                : undefined,
            interpretationSummary:
              typeof parsed.interpretationSummary === 'string'
                ? parsed.interpretationSummary
                : undefined,
            patch:
              parsed.patch && typeof parsed.patch === 'object' ? parsed.patch : {},
          },
        });
        return;
      }

      if (task === 'forecast_consultant') {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: SYSTEM_PROMPTS[task],
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                directAnswer: { type: Type.STRING },
                calculatedFigures: { type: Type.ARRAY, items: { type: Type.STRING } },
                assumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                riskAssessment: { type: Type.STRING },
                nextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'directAnswer',
                'calculatedFigures',
                'assumptions',
                'riskAssessment',
                'nextSteps',
              ],
            },
          },
        });

        const raw = (response.text ?? '{}').trim();
        const parsed = JSON.parse(raw);
        res.json({
          configured: true,
          model: GEMINI_MODEL,
          text: parsed.directAnswer || raw,
          structured: parsed,
        });
        return;
      }

      if (task === 'recovery_plan') {
        const response = await ai.models.generateContent({
          model: GEMINI_MODEL,
          contents:
            userPrompt +
            '\n\nGenerate 3 to 4 prioritized business recovery recommendations grounded strictly in the authorized company figures above.',
          config: {
            systemInstruction: SYSTEM_PROMPTS[task],
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                recommendations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      problem: { type: Type.STRING },
                      action: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      priority: { type: Type.STRING },
                      estimatedImpactInr: { type: Type.NUMBER },
                      suggestedTimeline: { type: Type.STRING },
                      departmentId: { type: Type.STRING },
                    },
                    required: [
                      'problem',
                      'action',
                      'reason',
                      'priority',
                      'estimatedImpactInr',
                      'suggestedTimeline',
                      'departmentId',
                    ],
                  },
                },
              },
              required: ['summary', 'recommendations'],
            },
          },
        });

        const raw = (response.text ?? '{}').trim();
        const parsed = JSON.parse(raw);
        res.json({
          configured: true,
          model: GEMINI_MODEL,
          text: parsed.summary || 'AI recovery analysis generated.',
          recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: SYSTEM_PROMPTS[task],
        },
      });

      res.json({
        configured: true,
        model: GEMINI_MODEL,
        text: (response.text ?? '').trim() || 'No analysis text returned.',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini request failed.';
      console.error('[VITALWAGE AI Error]:', message);
      res.status(502).json({
        configured: true,
        text: 'Unable to reach Gemini API right now. Deterministic calculations remain active.',
        error: message,
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VITALWAGE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
