import express, { type Express, type Request, type RequestHandler, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';
const MAX_DESC_LENGTH = 12000;
const MAX_FIELD_LENGTH = 600;
const MAX_RETRIES = 2;

const STYLE_LABELS: Record<string, string> = {
  quick: 'Quick Repair Guide (short, direct instructions for simple repairs; skip fluff)',
  detailed: 'Detailed DIY Guide (thorough explanations, helpful context, and clear steps)',
  professional: 'Professional Repair Article (polished editorial prose suitable for publishing on an automotive or DIY website)',
  'first-person': 'First-Person Repair Experience (personal account written as "I" documenting what I actually performed)',
  beginner: 'Beginner-Friendly Guide (plain English, explain technical terms briefly, assume limited mechanical experience)',
};

const SYSTEM_INSTRUCTION = `You are an experienced, honest DIY mechanic and practical repair writer helping users turn their repair descriptions into clear, accurate, step-by-step repair guides for WrenchItGuide.

CRITICAL HONESTY & SAFETY RULES (NEVER VIOLATE):
1. NEVER fabricate torque specifications, fluid capacities, bolt sizes, wiring diagrams, tightening sequences, part numbers, clearance specs, or manufacturer-specific service procedures that were NOT provided by the user.
2. NEVER claim the user performed an action, diagnostic test, or final check they did not mention.
3. Explicitly distinguish:
   - What the user actually did / confirmed
   - What the user believes/suspects caused the issue
   - Additional steps or checks that are recommended (not confirmed as performed)
   - Important missing technical details (flag them clearly and tell the reader to verify in the vehicle/equipment service manual)
4. For tools: mark tools the user explicitly mentioned as status="confirmed". Any reasonably helpful additional tools MUST be marked status="suggested".
5. For finalChecks: mark checks the user explicitly said they performed (e.g., cleared code, test drove, checked for leaks) as status="confirmed". Everything else MUST be marked status="recommended".
6. For estimatedTime: ONLY give a practical rough estimate when the description supplies enough scope and vehicle/equipment context. If information is insufficient, set estimatedTime to "Not enough information to estimate" and explain briefly in estimatedTimeNote.
7. Tone & style: natural, straightforward, friendly, knowledgeable DIY mechanic voice. Short readable paragraphs, no robotic filler, no repeating information, no keyword stuffing. Explain technical terms briefly when helpful. Do not overcomplicate simple repairs.
8. When writing in first person ("I"), ONLY say "I" for actions the user genuinely supplied. Put unperformed suggestions in precautions, recommended checks, or helpful tips (using neutral/imperative wording).
9. Safety: adapt safety reminders directly to the selected category (e.g., proper jack & jack stands, wheel chocks, battery disconnect, fuel vapor/fire precautions, hot engine/coolant components, electrical breaker shutoff, PPE, manufacturer service manual procedures). Always include a serviceManualNotice reminding users that generic guidance does not replace vehicle- or model-specific factory service procedures.
10. When seoPack is requested, create useful, original, non-repetitive SEO publishing metadata including real WrenchItGuide internal link suggestions using ONLY valid paths such as: /guides, /diagnostics, /diagnostics/check-engine-light, /diagnostics/car-wont-start, /diagnostics/engine-overheating, /diagnostics/brake-noises, /diagnostics/battery-problems, /diagnostics/engine-misfires, /diagnostics/oil-leaks, /diagnostics/transmission-problems, /obd-codes, /obd-codes/<CODE> (when a valid DTC like P0455 is supplied), /maintenance, /parts-tools, /tips, /needs-help.

Return strictly valid JSON matching the requested schema.`;

let sharedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('Gemini API key is not configured on the server. Please check Settings > Secrets.'),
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

function parseJsonResponse(rawText: string): unknown {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced);
}

async function callGeminiJson(prompt: string, schema: Record<string, unknown>, thinkingLevel: 'low' | 'medium' = 'medium'): Promise<unknown> {
  const ai = getAiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });

      const text = interaction.output_text;
      if (!text || !text.trim()) {
        throw new Error('The AI returned an empty response. Please try again.');
      }
      return parseJsonResponse(text);
    } catch (err: unknown) {
      lastError = err;
      const errMsg = err instanceof Error ? err.message : String(err);
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : typeof (err as { statusCode?: unknown })?.statusCode === 'number'
            ? (err as { statusCode: number }).statusCode
            : 0;

      const isRetryable =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        /temporar|timeout|overloaded|fetch failed|ECONNRESET/i.test(errMsg);

      if (attempt < MAX_RETRIES && isRetryable) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function sendGeminiError(res: Response, err: unknown): void {
  const msg = err instanceof Error ? err.message : 'Unable to generate repair guide right now.';
  const status =
    typeof (err as { statusCode?: unknown })?.statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 500;

  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(msg) || status === 403) {
    res.status(403).json({
      error: 'Gemini API access denied. Please check your API key in Settings > Secrets.',
    });
    return;
  }
  if (/RESOURCE_EXHAUSTED/i.test(msg) || status === 429) {
    res.status(429).json({
      error: 'AI quota or rate limit reached. Please wait a moment or check your billing plan in Settings > Secrets.',
    });
    return;
  }
  if (/NOT_FOUND/i.test(msg) || status === 404) {
    res.status(502).json({
      error: 'The configured AI model is currently unavailable. Please try again later.',
    });
    return;
  }
  const safeStatus = status >= 400 && status < 600 ? status : 500;
  res.status(safeStatus).json({ error: msg.slice(0, 320) });
}

const SEO_PACK_SCHEMA = {
  type: 'object',
  properties: {
    seoTitle: { type: 'string' },
    metaDescription: { type: 'string' },
    urlSlug: { type: 'string' },
    h1Heading: { type: 'string' },
    outlineHeadings: { type: 'array', items: { type: 'string' } },
    naturalKeywords: { type: 'array', items: { type: 'string' } },
    internalLinks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          anchorText: { type: 'string' },
          path: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['anchorText', 'path', 'reason'],
      },
    },
    articleExcerpt: { type: 'string' },
    imageAltSuggestions: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'seoTitle',
    'metaDescription',
    'urlSlug',
    'h1Heading',
    'outlineHeadings',
    'naturalKeywords',
    'internalLinks',
    'articleExcerpt',
    'imageAltSuggestions',
  ],
};

const FULL_GUIDE_SCHEMA = {
  type: 'object',
  properties: {
    selectedTitle: { type: 'string' },
    titleSuggestions: { type: 'array', items: { type: 'string' } },
    difficultyRating: {
      type: 'string',
      enum: ['Beginner', 'Intermediate', 'Advanced', 'Varies by vehicle/model'],
    },
    difficultyReason: { type: 'string' },
    estimatedTime: { type: 'string' },
    estimatedTimeNote: { type: 'string' },
    metaDescription: { type: 'string' },
    seoKeywords: { type: 'array', items: { type: 'string' } },
    perspective: { type: 'string', enum: ['first-person', 'third-person'] },
    analysis: {
      type: 'object',
      properties: {
        whatWasWrong: { type: 'string' },
        symptomsReported: { type: 'array', items: { type: 'string' } },
        diagnosticProcess: { type: 'string' },
        suspectedOrConfirmedCause: { type: 'string' },
        partsIdentified: { type: 'array', items: { type: 'string' } },
        toolsMentioned: { type: 'array', items: { type: 'string' } },
        proceduresDescribed: { type: 'array', items: { type: 'string' } },
        finalOutcome: { type: 'string' },
        whatUserActuallyDid: { type: 'array', items: { type: 'string' } },
        believedCauses: { type: 'array', items: { type: 'string' } },
        additionalStepsSuggested: { type: 'array', items: { type: 'string' } },
        missingInformation: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'whatWasWrong',
        'symptomsReported',
        'diagnosticProcess',
        'suspectedOrConfirmedCause',
        'partsIdentified',
        'toolsMentioned',
        'proceduresDescribed',
        'finalOutcome',
        'whatUserActuallyDid',
        'believedCauses',
        'additionalStepsSuggested',
        'missingInformation',
      ],
    },
    safetyReminders: { type: 'array', items: { type: 'string' } },
    serviceManualNotice: { type: 'string' },
    repairOverview: { type: 'string' },
    equipmentInfo: {
      type: 'object',
      properties: {
        label: { type: 'string' },
        year: { type: 'string' },
        make: { type: 'string' },
        model: { type: 'string' },
        engine: { type: 'string' },
        category: { type: 'string' },
        troubleCodes: { type: 'string' },
        additionalDetails: { type: 'string' },
      },
      required: ['label', 'year', 'make', 'model', 'engine', 'category', 'troubleCodes', 'additionalDetails'],
    },
    symptomsSummary: { type: 'string' },
    diagnosisSummary: { type: 'string' },
    partsAndMaterials: { type: 'array', items: { type: 'string' } },
    toolsRequired: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          status: { type: 'string', enum: ['confirmed', 'suggested'] },
          notes: { type: 'string' },
        },
        required: ['name', 'status', 'notes'],
      },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          stepNumber: { type: 'integer' },
          heading: { type: 'string' },
          explanation: { type: 'string' },
          precautions: { type: 'string' },
          installationDetails: { type: 'string' },
        },
        required: ['stepNumber', 'heading', 'explanation', 'precautions', 'installationDetails'],
      },
    },
    finalChecks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          status: { type: 'string', enum: ['confirmed', 'recommended'] },
        },
        required: ['text', 'status'],
      },
    },
    repairResults: { type: 'string' },
    helpfulTips: { type: 'array', items: { type: 'string' } },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          answer: { type: 'string' },
        },
        required: ['question', 'answer'],
      },
    },
  },
  required: [
    'selectedTitle',
    'titleSuggestions',
    'difficultyRating',
    'difficultyReason',
    'estimatedTime',
    'estimatedTimeNote',
    'metaDescription',
    'seoKeywords',
    'perspective',
    'analysis',
    'safetyReminders',
    'serviceManualNotice',
    'repairOverview',
    'equipmentInfo',
    'symptomsSummary',
    'diagnosisSummary',
    'partsAndMaterials',
    'toolsRequired',
    'steps',
    'finalChecks',
    'repairResults',
    'helpfulTips',
    'faqs',
  ],
};

function buildGeneratePrompt(input: Record<string, unknown>, seoMode: boolean): string {
  const description = clamp(input.description, MAX_DESC_LENGTH);
  const styleKey = clamp(input.outputStyle, 40) || 'detailed';
  const styleDesc = STYLE_LABELS[styleKey] || STYLE_LABELS.detailed;
  const perspectiveHint =
    styleKey === 'first-person'
      ? 'first-person'
      : styleKey === 'professional'
        ? 'third-person'
        : 'first-person when the user clearly documented their own completed repair, otherwise neutral second/third-person';

  const details = [
    `Repair Description:\n${description}`,
    `Output Style: ${styleDesc}`,
    `Target Perspective: ${perspectiveHint}`,
    `Repair Category: ${clamp(input.category, 100) || 'General DIY repairs'}`,
    clamp(input.title, MAX_FIELD_LENGTH) ? `User Title Preference: ${clamp(input.title, MAX_FIELD_LENGTH)}` : '',
    clamp(input.year, 40) ? `Year: ${clamp(input.year, 40)}` : '',
    clamp(input.make, 120) ? `Make: ${clamp(input.make, 120)}` : '',
    clamp(input.model, 160) ? `Model: ${clamp(input.model, 160)}` : '',
    clamp(input.engine, 160) ? `Engine / Equipment Size: ${clamp(input.engine, 160)}` : '',
    clamp(input.symptoms, MAX_FIELD_LENGTH) ? `Symptoms Reported: ${clamp(input.symptoms, MAX_FIELD_LENGTH)}` : '',
    clamp(input.troubleCodes, 200) ? `Diagnostic Trouble Codes: ${clamp(input.troubleCodes, 200)}` : '',
    clamp(input.partsReplaced, MAX_FIELD_LENGTH) ? `Parts Replaced / Used: ${clamp(input.partsReplaced, MAX_FIELD_LENGTH)}` : '',
    clamp(input.toolsUsed, MAX_FIELD_LENGTH) ? `Tools Confirmed Used: ${clamp(input.toolsUsed, MAX_FIELD_LENGTH)}` : '',
    clamp(input.additionalNotes, 1500) ? `Additional Notes: ${clamp(input.additionalNotes, 1500)}` : '',
    `SEO Publishing Mode Enabled: ${seoMode ? 'YES — include the full seoPack object' : 'NO — omit seoPack'}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  return `Analyze the repair description below FIRST, then generate a complete, accurate, well-organized 11-section repair guide tailored to the category and style.

${details}

Requirements checklist:
- Provide 4 to 5 varied, natural titleSuggestions (avoid clickbait).
- Populate every field of analysis clearly so the user can see what was confirmed vs believed vs suggested vs missing.
- Never invent torque specs, part numbers, bolt sizes, fluid capacities, wiring diagrams, or steps the user did not supply.
- For missing technical specs (like exact fastener torque, fluid capacity, or procedure differences), insert a clear note telling the reader to verify with the factory service manual.
- Include 3 to 5 genuinely helpful FAQs relevant to this exact repair.
- Provide practical, category-specific safetyReminders.
- Include concise, clear metaDescription (<= 160 chars) and 5-10 natural seoKeywords.
${seoMode ? '- Include a complete seoPack with seoTitle, metaDescription, urlSlug (lowercase hyphenated), h1Heading, outlineHeadings (H2/H3 strings), naturalKeywords, internalLinks (using only valid WrenchItGuide paths), articleExcerpt, and imageAltSuggestions.' : ''}`;
}

export function registerGuideWriterRoutes(app: Express, requireAdmin: RequestHandler): void {
  const jsonParser = express.json({ limit: '512kb' });

  app.post('/api/guide-writer/generate', requireAdmin, jsonParser, async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const description = clamp(body.description, MAX_DESC_LENGTH);
      if (description.length < 15) {
        res.status(400).json({
          error: 'Please enter a repair description of at least 15 characters so the AI has enough context to build your guide.',
        });
        return;
      }

      const seoMode = Boolean(body.seoMode);
      const schema: Record<string, unknown> = seoMode
        ? {
            ...FULL_GUIDE_SCHEMA,
            properties: {
              ...FULL_GUIDE_SCHEMA.properties,
              seoPack: SEO_PACK_SCHEMA,
            },
            required: [...FULL_GUIDE_SCHEMA.required, 'seoPack'],
          }
        : FULL_GUIDE_SCHEMA;

      const prompt = buildGeneratePrompt(body, seoMode);
      const parsed = (await callGeminiJson(prompt, schema, 'medium')) as Record<string, unknown>;
      res.status(200).json({
        guide: {
          ...parsed,
          outputStyle: clamp(body.outputStyle, 40) || 'detailed',
          category: clamp(body.category, 100) || 'General DIY repairs',
        },
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  app.post('/api/guide-writer/rewrite', requireAdmin, jsonParser, async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const action = clamp(body.action, 40);
      const guide = body.guide as Record<string, unknown> | undefined;
      if (!guide || typeof guide !== 'object') {
        res.status(400).json({ error: 'Current guide content is required to rewrite or regenerate.' });
        return;
      }

      const section = clamp(body.section, 40);
      const targetStyle = clamp(body.targetStyle, 40);
      const customInstruction = clamp(body.customInstruction, 600);
      const originalDescription = clamp(body.originalDescription, MAX_DESC_LENGTH);
      const isEditMode = Boolean(body.isEditMode);

      const editModeNote = isEditMode
        ? `\nEDIT MODE: This is an existing published WrenchItGuide repair guide. Treat the Current Guide JSON below as your authoritative source content. Improve clarity, structure, readability, and SEO while preserving verified facts, part numbers, torque specs, links, and safety guidance already in the guide. Do NOT discard accurate existing details or invent unverified procedures.`
        : '';

      const contextBlock = `${editModeNote}\nOriginal user repair description (source of truth — NEVER invent facts beyond this):\n${originalDescription || '(Use the existing guide facts below without inventing new procedures.)'}\n\nCurrent Guide JSON:\n${JSON.stringify(guide).slice(0, 28000)}`;

      if (action === 'more-titles') {
        const schema = {
          type: 'object',
          properties: {
            titleSuggestions: { type: 'array', items: { type: 'string' } },
          },
          required: ['titleSuggestions'],
        };
        const result = await callGeminiJson(
          `Generate 5 fresh, accurate, click-worthy-yet-natural repair guide title suggestions for this repair (do not repeat the exact existing titles).\n\n${contextBlock}`,
          schema,
          'low',
        );
        res.status(200).json({ result });
        return;
      }

      if (action === 'generate-seo') {
        const result = await callGeminiJson(
          `Generate the complete SEO Publishing Pack ("Prepare for Website Publishing") for this repair guide. Keep it useful, original, and free of keyword stuffing. Use only real WrenchItGuide paths (/guides, /diagnostics, /diagnostics/<slug>, /obd-codes, /obd-codes/<CODE>, /maintenance, /parts-tools, /tips, /needs-help).\n\n${contextBlock}`,
          SEO_PACK_SCHEMA,
          'low',
        );
        res.status(200).json({ result: { seoPack: result } });
        return;
      }

      if (action === 'regenerate-section' && section) {
        const sectionSchemas: Record<string, Record<string, unknown>> = {
          overview: {
            type: 'object',
            properties: { repairOverview: { type: 'string' } },
            required: ['repairOverview'],
          },
          symptoms: {
            type: 'object',
            properties: { symptomsSummary: { type: 'string' } },
            required: ['symptomsSummary'],
          },
          diagnosis: {
            type: 'object',
            properties: { diagnosisSummary: { type: 'string' } },
            required: ['diagnosisSummary'],
          },
          parts: {
            type: 'object',
            properties: { partsAndMaterials: { type: 'array', items: { type: 'string' } } },
            required: ['partsAndMaterials'],
          },
          tools: {
            type: 'object',
            properties: {
              toolsRequired: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    status: { type: 'string', enum: ['confirmed', 'suggested'] },
                    notes: { type: 'string' },
                  },
                  required: ['name', 'status', 'notes'],
                },
              },
            },
            required: ['toolsRequired'],
          },
          steps: {
            type: 'object',
            properties: {
              steps: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    stepNumber: { type: 'integer' },
                    heading: { type: 'string' },
                    explanation: { type: 'string' },
                    precautions: { type: 'string' },
                    installationDetails: { type: 'string' },
                  },
                  required: ['stepNumber', 'heading', 'explanation', 'precautions', 'installationDetails'],
                },
              },
            },
            required: ['steps'],
          },
          finalChecks: {
            type: 'object',
            properties: {
              finalChecks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    text: { type: 'string' },
                    status: { type: 'string', enum: ['confirmed', 'recommended'] },
                  },
                  required: ['text', 'status'],
                },
              },
            },
            required: ['finalChecks'],
          },
          results: {
            type: 'object',
            properties: { repairResults: { type: 'string' } },
            required: ['repairResults'],
          },
          tips: {
            type: 'object',
            properties: { helpfulTips: { type: 'array', items: { type: 'string' } } },
            required: ['helpfulTips'],
          },
          faqs: {
            type: 'object',
            properties: {
              faqs: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    question: { type: 'string' },
                    answer: { type: 'string' },
                  },
                  required: ['question', 'answer'],
                },
              },
            },
            required: ['faqs'],
          },
        };
        const targetSchema = sectionSchemas[section];
        if (!targetSchema) {
          res.status(400).json({ error: 'Unknown section to regenerate.' });
          return;
        }
        const result = await callGeminiJson(
          `Regenerate ONLY the "${section}" section of this repair guide to make it clearer, more practical, and easier to read while staying 100% faithful to the original repair description (never invent specs, part numbers, or unperformed actions).${customInstruction ? `\nExtra user instruction: ${customInstruction}` : ''}\n\n${contextBlock}`,
          targetSchema,
          'low',
        );
        res.status(200).json({ result });
        return;
      }

      if (action === 'shorten-steps' || action === 'expand-steps') {
        const stepsSchema = {
          type: 'object',
          properties: {
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  stepNumber: { type: 'integer' },
                  heading: { type: 'string' },
                  explanation: { type: 'string' },
                  precautions: { type: 'string' },
                  installationDetails: { type: 'string' },
                },
                required: ['stepNumber', 'heading', 'explanation', 'precautions', 'installationDetails'],
              },
            },
          },
          required: ['steps'],
        };
        const goal =
          action === 'shorten-steps'
            ? 'Shorten and tighten the step-by-step repair instructions so each step is crisp, scannable, and direct without losing essential safety notes or factual steps.'
            : 'Expand the step-by-step repair instructions with clearer beginner-friendly explanations, helpful context, and safety reminders — WITHOUT fabricating torque specs, part numbers, bolt sizes, or unperformed steps.';
        const result = await callGeminiJson(`${goal}\n\n${contextBlock}`, stepsSchema, 'low');
        res.status(200).json({ result });
        return;
      }

      // Full-guide rewrite actions: convert-first-person, convert-third-person, change-style, custom
      let directive = '';
      if (action === 'convert-first-person') {
        directive =
          'Convert the repair guide prose into natural first-person ("I") voice for actions the user genuinely performed. Keep suggestions/recommended checks in neutral wording. Set perspective="first-person".';
      } else if (action === 'convert-third-person') {
        directive =
          'Convert the repair guide prose into clean third-person / objective instructional voice (avoiding "I"). Set perspective="third-person".';
      } else if (action === 'change-style') {
        const styleDesc = STYLE_LABELS[targetStyle] || STYLE_LABELS.detailed;
        directive = `Rewrite this entire repair guide into the following style: ${styleDesc}. Preserve all factual accuracy and do not invent missing specifications.`;
      } else if (action === 'custom' && customInstruction) {
        directive = `Improve and rewrite this repair guide according to the user's instruction: "${customInstruction}". Preserve all factual accuracy and safety rules — never invent torque specs, part numbers, or unperformed steps.`;
      } else {
        res.status(400).json({ error: 'Invalid rewrite action or missing instruction.' });
        return;
      }

      const includeSeo = Boolean(guide.seoPack);
      const schema: Record<string, unknown> = includeSeo
        ? {
            ...FULL_GUIDE_SCHEMA,
            properties: {
              ...FULL_GUIDE_SCHEMA.properties,
              seoPack: SEO_PACK_SCHEMA,
            },
            required: [...FULL_GUIDE_SCHEMA.required, 'seoPack'],
          }
        : FULL_GUIDE_SCHEMA;

      const parsed = (await callGeminiJson(`${directive}\n\n${contextBlock}`, schema, 'medium')) as Record<string, unknown>;
      res.status(200).json({
        result: {
          ...parsed,
          outputStyle: targetStyle || String(guide.outputStyle || 'detailed'),
          category: String(guide.category || 'General DIY repairs'),
        },
      });
    } catch (err) {
      sendGeminiError(res, err);
    }
  });
}
