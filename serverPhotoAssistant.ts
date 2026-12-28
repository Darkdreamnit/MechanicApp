import express, { type Express, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_MAX_BYTES = 8 * 1024 * 1024;
const MAX_RETRIES = 2;

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_GUEST = 8;
const RATE_LIMIT_AUTH = 25;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

let sharedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('AI service is currently unavailable. Please try again later.'),
      { statusCode: 503 },
    );
  }
  if (!sharedAiClient) {
    sharedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAiClient;
}

function clamp(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function hasValidImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.byteLength < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function checkRateLimit(bucketKey: string, maxPerHour: number): boolean {
  const now = Date.now();
  const entry = rateBuckets.get(bucketKey);
  if (!entry || now >= entry.resetAt) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (now >= v.resetAt) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= maxPerHour) return false;
  entry.count += 1;
  return true;
}

const PHOTO_SYSTEM_INSTRUCTION = `You are a careful, experienced automotive technician helping identify vehicle components from user-submitted photographs on WrenchItGuide.

CRITICAL HONESTY & SAFETY RULES (NEVER VIOLATE):
1. Clearly distinguish between:
   - What component appears to be shown visually.
   - Suspected wear, discoloration, leaks, or damage visible in the image (never claim confirmed mechanical failure from a photo alone).
   - What must be verified physically, electrically, or with diagnostic tools.
2. NEVER claim a part is defective simply because it looks dirty, rusty on the surface, oily nearby, or unusual in lighting/angle.
3. If the photo is blurry, dark, cropped too tightly, or NOT a vehicle part, set confidenceLevel to "Uncertain — verify in person" and clearly explain what cannot be confirmed instead of guessing.
4. Do NOT output fake numerical percentages or claim verified probabilities.
5. NEVER invent torque specs, OEM part numbers, clearance specs, or unverified vehicle compatibility claims.
6. If the component involves brakes, steering, suspension, airbags/SRS, fuel systems, cooling under pressure, or high-voltage/electrical systems, set isSafetyCritical=true and provide concrete inspection and professional-assistance warnings.
7. Include helpful suggestedSearchKeywords (short everyday terms like "ignition coil", "evap purge valve", "brake caliper", "serpentine belt") and real standard OBD-II codes (e.g., "P0300", "P0455") ONLY when genuinely relevant.
8. Return strictly valid JSON matching the requested schema.`;

const PHOTO_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    identifiedComponent: { type: 'string' },
    commonName: { type: 'string' },
    automotiveSystem: { type: 'string' },
    confidenceLevel: {
      type: 'string',
      enum: [
        'High visual match',
        'Moderate visual match',
        'Uncertain — verify in person',
      ],
    },
    confidenceExplanation: { type: 'string' },
    alternativeIdentifications: { type: 'array', items: { type: 'string' } },
    whatPartDoes: { type: 'string' },
    identificationExplanation: { type: 'string' },
    vehicleCompatibilityNotes: { type: 'string' },
    visibleWearOrDamage: { type: 'string' },
    damageAssessmentType: {
      type: 'string',
      enum: [
        'Visual identification only',
        'Possible wear or damage observed (not confirmed)',
        'Unable to assess condition from photo',
      ],
    },
    possibleProblems: { type: 'array', items: { type: 'string' } },
    commonFailureSymptoms: { type: 'array', items: { type: 'string' } },
    whatToInspect: { type: 'array', items: { type: 'string' } },
    recommendedNextSteps: { type: 'array', items: { type: 'string' } },
    isSafetyCritical: { type: 'boolean' },
    safetyWarnings: { type: 'array', items: { type: 'string' } },
    missingDetailsNote: { type: 'string' },
    suggestedSearchKeywords: { type: 'array', items: { type: 'string' } },
    relatedDtcCodes: { type: 'array', items: { type: 'string' } },
    limitationsNote: { type: 'string' },
  },
  required: [
    'identifiedComponent',
    'commonName',
    'automotiveSystem',
    'confidenceLevel',
    'confidenceExplanation',
    'alternativeIdentifications',
    'whatPartDoes',
    'identificationExplanation',
    'vehicleCompatibilityNotes',
    'visibleWearOrDamage',
    'damageAssessmentType',
    'possibleProblems',
    'commonFailureSymptoms',
    'whatToInspect',
    'recommendedNextSteps',
    'isSafetyCritical',
    'safetyWarnings',
    'missingDetailsNote',
    'suggestedSearchKeywords',
    'relatedDtcCodes',
    'limitationsNote',
  ],
};

function parseJsonResponse(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced);
}

export function registerPhotoAssistantRoutes(
  app: Express,
  optionalVerifyToken?: (idToken: string) => Promise<{ uid: string; email: string; emailVerified: boolean } | null>,
): void {
  const photoJsonParser = express.json({ limit: '11mb' });

  app.post('/api/photo-assistant/analyze', photoJsonParser, async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      let verifiedUid = '';
      if (token && optionalVerifyToken) {
        const verified = await optionalVerifyToken(token);
        if (verified?.uid) {
          verifiedUid = verified.uid;
        }
      }

      const clientIp =
        String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
        req.socket.remoteAddress ||
        'unknown';
      const bucketKey = verifiedUid ? `u:${verifiedUid}` : `ip:${clientIp}`;
      const limitMax = verifiedUid ? RATE_LIMIT_AUTH : RATE_LIMIT_GUEST;
      if (!checkRateLimit(bucketKey, limitMax)) {
        res.status(429).json({
          error: 'Hourly photo analysis limit reached. Please wait a bit before trying again.',
        });
        return;
      }

      const body = (req.body || {}) as {
        imageBase64?: unknown;
        mimeType?: unknown;
        vehicleLabel?: unknown;
        vehicleDetails?: {
          year?: unknown;
          make?: unknown;
          model?: unknown;
          engine?: unknown;
          trim?: unknown;
        };
        notes?: unknown;
      };

      const rawMime = clamp(body.mimeType, 40).toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(rawMime)) {
        res.status(400).json({
          error: 'Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP image.',
        });
        return;
      }

      const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const cleanedBase64 = rawBase64.replace(/^data:image\/[a-zA-Z+.-]+;base64,/, '').replace(/\s+/g, '');
      if (!cleanedBase64 || cleanedBase64.length < 32) {
        res.status(400).json({ error: 'Please attach a valid vehicle component photograph.' });
        return;
      }

      const imgBuffer = Buffer.from(cleanedBase64, 'base64');
      if (imgBuffer.byteLength === 0 || imgBuffer.byteLength > DEFAULT_MAX_BYTES) {
        res.status(400).json({
          error: 'Image file is too large. Please upload an image under 8 MB.',
        });
        return;
      }

      if (!hasValidImageMagicBytes(imgBuffer, rawMime)) {
        res.status(400).json({
          error: 'The uploaded file does not match a valid JPG, PNG, or WEBP image signature.',
        });
        return;
      }

      const vehicleLabel = clamp(body.vehicleLabel, 140);
      const vd = body.vehicleDetails;
      const structuredVehicle = [
        vd?.year ? `Year: ${clamp(vd.year, 10)}` : '',
        vd?.make ? `Make: ${clamp(vd.make, 50)}` : '',
        vd?.model ? `Model: ${clamp(vd.model, 60)}` : '',
        vd?.engine ? `Engine: ${clamp(vd.engine, 60)}` : '',
        vd?.trim ? `Trim: ${clamp(vd.trim, 40)}` : '',
      ]
        .filter(Boolean)
        .join(', ');
      const notes = clamp(body.notes, 800);

      const promptLines = [
        'Analyze this photograph to help identify the vehicle component and provide safe inspection guidance.',
        vehicleLabel ? `Selected vehicle: ${vehicleLabel}` : 'Selected vehicle: Not provided',
        structuredVehicle ? `Vehicle specs provided: ${structuredVehicle}` : '',
        notes ? `User notes / symptoms: ${notes}` : 'User notes: None provided',
        '',
        'Provide an honest visual identification report. Do not invent torque specs, part numbers, or confirmed failures.',
      ].filter(Boolean);

      const ai = getAiClient();
      let parsedResult: unknown = null;
      let lastError: unknown;

      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          const interaction = await ai.interactions.create({
            model: MODEL_NAME,
            input: [
              {
                type: 'image',
                mime_type: rawMime,
                data: imgBuffer.toString('base64'),
              },
              {
                type: 'text',
                text: promptLines.join('\n'),
              },
            ],
            system_instruction: PHOTO_SYSTEM_INSTRUCTION,
            generation_config: {
              thinking_level: 'low',
            },
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: PHOTO_RESPONSE_SCHEMA,
            },
            store: false,
          });

          const text = interaction.output_text;
          if (!text || !text.trim()) {
            throw new Error('The AI returned an empty response. Please try again.');
          }
          parsedResult = parseJsonResponse(text);
          break;
        } catch (err) {
          lastError = err;
          if (attempt < MAX_RETRIES) {
            await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
          }
        }
      }

      if (!parsedResult || typeof parsedResult !== 'object') {
        const msg =
          lastError instanceof Error ? lastError.message : 'Unable to analyze this image right now.';
        res.status(502).json({ error: msg });
        return;
      }

      res.status(200).json({ result: parsedResult });
    } catch (err: unknown) {
      const statusCode =
        typeof (err as { statusCode?: unknown })?.statusCode === 'number'
          ? (err as { statusCode: number }).statusCode
          : 500;
      const message =
        err instanceof Error ? err.message : 'Unexpected error analyzing photo.';
      res.status(statusCode).json({ error: message });
    }
  });
}
