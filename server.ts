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
      service: 'CubeX Mission Studio API',
      timestamp: new Date().toISOString(),
    });
  });

  // Server-side scientific orbital & power computation endpoint (Python-ready JSON contract)
  app.post('/api/compute/orbit-summary', (req, res) => {
    const altitudeKm = Number(req.body?.altitudeKm ?? 540);
    const inclinationDeg = Number(req.body?.inclinationDeg ?? 97.5);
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

  // Module 8: AI Mission Optimization powered by Gemini API (server-side only)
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

      const prompt = `Analyze the following educational CubeSat mission architecture and provide concrete aerospace systems engineering optimization recommendations.

Mission Configuration:
${JSON.stringify(mission, null, 2)}

Computed Analytical Metrics:
${JSON.stringify(computed, null, 2)}

Constraint Verification Matrix:
${JSON.stringify(constraints ?? [], null, 2)}

Provide 4 to 5 focused recommendations covering:
1. Power Budget optimization
2. Observation Schedule recommendations
3. Communication Windows & downlink throughput
4. Payload Operation trade-offs
5. Mission Constraint analysis

Keep recommendations grounded strictly in the provided numbers, clearly acknowledge that values are educational simulation estimates, and include optional concrete numeric parameter adjustments in suggestedPatch when helpful (only include fields that should change, such as payloadDutyCyclePct, commsDutyCyclePct, solarPeakGenerationW, batteryCapacityWh, altitudeKm, inclinationDeg, or band ("UHF" | "S-Band" | "X-Band")).`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a senior CubeSat spacecraft systems engineer mentoring university aerospace students. Produce precise, quantitative, practical mission design trade-offs in strict JSON matching the requested schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: '2-3 sentence executive engineering assessment of the mission.',
              },
              feasibilityRating: {
                type: Type.STRING,
                description: 'One of: High, Moderate, or At Risk.',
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
                        'One of: Power Budget, Observation Schedule, Communication Windows, Payload Operation, Constraint Analysis',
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
            required: ['summary', 'feasibilityRating', 'recommendations'],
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
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        constraintMatrix: Array.isArray(constraints) ? constraints : [],
        generatedAt: new Date().toISOString(),
        source: 'gemini',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unexpected AI optimization error.';
      return res.status(502).json({ error: `Gemini AI optimization failed: ${message}` });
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
    console.log(`CubeX Mission Studio running at http://localhost:${PORT}`);
  });
}

startServer();
