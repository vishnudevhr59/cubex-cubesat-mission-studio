import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CubeX Mission Studio — URSC / ISTRAC Engineering API',
      timestamp: new Date().toISOString(),
    });
  });

  // Server-side scientific orbital computation endpoint (Python-ready JSON contract)
  app.post('/api/compute/orbit-summary', (req, res) => {
    const altitudeKm = Number(req.body?.altitudeKm ?? 550);
    const inclinationDeg = Number(req.body?.inclinationDeg ?? 97.6);
    if (!Number.isFinite(altitudeKm) || altitudeKm < 200 || altitudeKm > 2000) {
      return res.status(400).json({ error: 'altitudeKm must be between 200 and 2000 km.' });
    }
    const Re = 6371.0;
    const mu = 398600.4418;
    const r = Re + altitudeKm;
    const periodMinutes = (2 * Math.PI * Math.sqrt(Math.pow(r, 3) / mu)) / 60;
    const velocityKmS = Math.sqrt(mu / r);
    const eclipseFraction = Math.asin(Math.min(1, Re / r)) / Math.PI;
    return res.json({
      altitudeKm,
      inclinationDeg,
      periodMinutes: Number(periodMinutes.toFixed(2)),
      orbitsPerDay: Number((1440 / periodMinutes).toFixed(2)),
      velocityKmS: Number(velocityKmS.toFixed(3)),
      eclipseFractionPct: Number((eclipseFraction * 100).toFixed(1)),
      model: 'Simplified circular Keplerian two-body approximation',
    });
  });

  // URSC Mission Systems Engineer AI Copilot (server-side Gemini API)
  app.post('/api/ai/optimize', async (req, res) => {
    try {
      const { mission, computed, constraints } = req.body ?? {};
      if (!mission || !computed) {
        return res.status(400).json({ error: 'Missing mission or computed telemetry payload.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Please add a valid Gemini API key in Settings > Secrets.',
        });
      }

      const prompt = `Act as a Senior ISRO URSC / ISTRAC Mission Systems Engineer conducting a Mission Design Review (MDR) trade-off audit for the following Small-Satellite / CubeSat configuration.

Mission & Bus Configuration:
${JSON.stringify(mission, null, 2)}

Computed Analytical Metrics (EPS, ADCS/LEOS, ISTRAC Bengaluru & Network Link Budgets):
${JSON.stringify(computed, null, 2)}

Constraint Verification Matrix:
${JSON.stringify(constraints ?? [], null, 2)}

Perform a rigorous engineering audit covering:
1. Power-Positive Margin & Li-Ion Depth-of-Discharge (DoD) across GaAs triple-junction generation and Bus Power Modes (Nominal, Payload Imaging, Eclipse Safe Mode).
2. ADCS & LEOS Star-Tracker / Sun-Sensor Attitude: explicitly evaluate Reaction Wheel saturation risk, disturbance torque, slew duty cycle, and Magnetorquer (MTQ) momentum dumping.
3. ISTRAC Ground Segment & Bengaluru (BLR - ISTRAC HQ) Link Budget: explicitly check if Bengaluru passes show negative or marginal Eb/N0 link margins, Doppler shift handling, and S-Band vs. X-Band trade-offs.
4. Payload duty-cycle, attitude slew, and observation scheduling adjustments.
5. Produce a formal Mission Design Review (MDR) Specification summary (mdrSpec) ready for engineering export.

Include optional concrete numeric/enum parameter patches in suggestedPatch where actionable (allowed fields: label, payloadDutyCyclePct, commsDutyCyclePct, solarPeakGenerationW, batteryCapacityWh, altitudeKm, inclinationDeg, band ("UHF" | "S-Band" | "X-Band"), transmitPowerW, magnetorquerEnabled, slewDutyCyclePct, busPowerMode ("Nominal" | "Payload Imaging" | "Eclipse Safe Mode")). Clearly state that values are educational simulation estimates.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a Senior ISRO URSC & ISTRAC Mission Systems Engineer advising on 3U/6U/12U Small-Satellite missions in PSLV-SSO, SSLV-LEO, and POEM orbits. Return precise, quantitative, engineering-grade recommendations and an MDR specification strictly matching the JSON schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: '2-3 sentence executive URSC engineering assessment.',
              },
              feasibilityRating: {
                type: Type.STRING,
                description: 'One of: High, Moderate, or At Risk.',
              },
              mdrSpec: {
                type: Type.OBJECT,
                properties: {
                  reviewTitle: { type: Type.STRING },
                  readinessVerdict: {
                    type: Type.STRING,
                    description: 'One of: Ready for MDR, Conditional MDR, Action Required',
                  },
                  executiveBrief: { type: Type.STRING },
                  epsPowerAssessment: { type: Type.STRING },
                  adcsMomentumAssessment: { type: Type.STRING },
                  bengaluruPassAssessment: { type: Type.STRING },
                  keyActionItems: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: [
                  'reviewTitle',
                  'readinessVerdict',
                  'executiveBrief',
                  'epsPowerAssessment',
                  'adcsMomentumAssessment',
                  'bengaluruPassAssessment',
                  'keyActionItems',
                ],
              },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      description:
                        'One of: Power Budget, ADCS & LEOS Attitude, ISTRAC Link Budget, Observation Schedule, Payload Operation, Constraint Analysis',
                    },
                    title: { type: Type.STRING },
                    severity: {
                      type: Type.STRING,
                      description: 'One of: Critical, Recommended, Opportunity',
                    },
                    recommendation: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    estimatedImpact: { type: Type.STRING },
                    suggestedPatch: {
                      type: Type.OBJECT,
                      properties: {
                        label: { type: Type.STRING },
                        payloadDutyCyclePct: { type: Type.NUMBER },
                        commsDutyCyclePct: { type: Type.NUMBER },
                        solarPeakGenerationW: { type: Type.NUMBER },
                        batteryCapacityWh: { type: Type.NUMBER },
                        altitudeKm: { type: Type.NUMBER },
                        inclinationDeg: { type: Type.NUMBER },
                        band: { type: Type.STRING },
                        transmitPowerW: { type: Type.NUMBER },
                        magnetorquerEnabled: { type: Type.BOOLEAN },
                        slewDutyCyclePct: { type: Type.NUMBER },
                        busPowerMode: { type: Type.STRING },
                      },
                    },
                  },
                  required: [
                    'id',
                    'category',
                    'title',
                    'severity',
                    'recommendation',
                    'explanation',
                    'estimatedImpact',
                  ],
                },
              },
            },
            required: ['summary', 'feasibilityRating', 'mdrSpec', 'recommendations'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Gemini returned an empty optimization response.' });
      }

      const parsed = JSON.parse(rawText);
      return res.json({
        summary: parsed.summary,
        feasibilityRating: parsed.feasibilityRating,
        mdrSpec: parsed.mdrSpec,
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        constraintMatrix: Array.isArray(constraints) ? constraints : [],
        generatedAt: new Date().toISOString(),
        source: 'gemini',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected AI optimization error.';
      return res.status(502).json({ error: `Gemini URSC Advisor failed: ${message}` });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CubeX Mission Studio (URSC/ISTRAC) running at http://localhost:${PORT}`);
  });
}

startServer();
