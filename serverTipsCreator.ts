import express, { type Express, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';

const MODEL_NAME = 'gemini-helium';
const MAX_RETRIES = 2;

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

function clampArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((v) => clamp(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function isRetryable(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message || '').toLowerCase();
  const status = (err as { status?: number; statusCode?: number })?.status || (err as { statusCode?: number })?.statusCode;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return msg.includes('timeout') || msg.includes('temporar') || msg.includes('unavailable') || msg.includes('econnreset');
}

async function callStructuredJson<T>(
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
  thinkingLevel: 'minimal' | 'low' | 'medium' = 'medium',
): Promise<T> {
  const ai = getAiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });
      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('The AI service returned an empty response. Please try again.');
      }
      return JSON.parse(raw) as T;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES && isRetryable(err)) {
        await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

const GENERAL_AUTO_SYSTEM_INSTRUCTION = `You are an experienced automotive enthusiast, former shop tech, and gifted magazine writer crafting general automotive Tips & Tricks articles for everyday drivers on AudiDTC.com.

VOICE & QUALITY RULES:
- Write naturally like a real person who enjoys sharing practical car knowledge with everyday drivers.
- NEVER sound robotic or overly promotional. Avoid AI clichés such as "In today's fast-paced world", "Dive in", "Whether you're a seasoned pro", "Remember", "At the end of the day", "Crucial", "Game-changer", "Unlock", "Comprehensive guide", "Let's explore", or "It's important to note".
- Keep this strictly GENERAL AUTOMOTIVE knowledge useful to everyday drivers regardless of what car they own. Do NOT make articles specific to Audi or any single make, model, engine, or model year.
- Explain technical concepts in plain English with relatable real-world examples.
- Occasional light, natural humor is welcome when it fits the tone.
- Never repeat the same advice across different sections.
- Choose the article structure that fits the topic naturally (e.g., numbered tips for listicles, problem/why-it-matters/how-to-avoid for mistake articles, practical step-by-step advice for maintenance how-tos). Do NOT force every topic into the same rigid template.
- Never invent specific vehicle torque specs, proprietary fluid codes, or fake URLs.
- For internalLinks, ONLY pick URLs verbatim from the provided list of real site pages/articles. If none fit naturally, return an empty array.`;

const WORD_TARGETS: Record<string, { label: string; min: number; max: number; sections: string }> = {
  short: { label: 'Short (500-700 words)', min: 500, max: 700, sections: '3 to 4 concise sections' },
  standard: { label: 'Standard (800-1,200 words)', min: 800, max: 1200, sections: '5 to 7 well-paced sections' },
  detailed: { label: 'Detailed (1,500-2,000 words)', min: 1500, max: 2000, sections: '7 to 10 rich, thorough sections' },
};

const ARTICLE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    category: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    structureNote: {
      type: 'string',
      description: 'Brief 1-sentence note explaining why this structure fits the topic.',
    },
    introduction: { type: 'string' },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          heading: { type: 'string' },
          headingLevel: { type: 'integer' },
          paragraphs: { type: 'array', items: { type: 'string' } },
          listType: { type: 'string', enum: ['none', 'bullet', 'numbered'] },
          listItems: { type: 'array', items: { type: 'string' } },
          tableHeaders: { type: 'array', items: { type: 'string' } },
          tableRows: {
            type: 'array',
            items: { type: 'array', items: { type: 'string' } },
          },
          imageSuggestion: { type: 'string' },
        },
        required: ['heading', 'headingLevel', 'paragraphs', 'listType', 'listItems'],
      },
    },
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
    conclusion: { type: 'string' },
    seo: {
      type: 'object',
      properties: {
        seoTitle: { type: 'string' },
        metaDescription: { type: 'string' },
        slug: { type: 'string' },
        primaryKeyword: { type: 'string' },
        secondaryKeywords: { type: 'array', items: { type: 'string' } },
        excerpt: { type: 'string' },
        imageAlt: { type: 'string' },
        internalLinks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              url: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['label', 'url', 'reason'],
          },
        },
      },
      required: [
        'seoTitle',
        'metaDescription',
        'slug',
        'primaryKeyword',
        'secondaryKeywords',
        'excerpt',
        'imageAlt',
        'internalLinks',
      ],
    },
    imageSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          placement: { type: 'string' },
          prompt: { type: 'string' },
          caption: { type: 'string' },
          altText: { type: 'string' },
        },
        required: ['placement', 'prompt', 'caption', 'altText'],
      },
    },
  },
  required: [
    'title',
    'category',
    'tags',
    'structureNote',
    'introduction',
    'sections',
    'faqs',
    'conclusion',
    'seo',
    'imageSuggestions',
  ],
};

function sanitizeSiteLinks(raw: unknown): Array<{ label: string; url: string; type: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ label: string; url: string; type: string }> = [];
  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { label?: unknown; url?: unknown; type?: unknown };
    const url = clamp(obj.url, 200);
    const label = clamp(obj.label, 120);
    if (!label || !url.startsWith('/')) continue;
    out.push({ label, url, type: clamp(obj.type, 24) || 'page' });
  }
  return out;
}

function filterValidInternalLinks(
  suggested: unknown,
  allowedPool: Array<{ label: string; url: string }>,
): Array<{ label: string; url: string; reason: string }> {
  if (!Array.isArray(suggested) || allowedPool.length === 0) return [];
  const allowedUrls = new Set(allowedPool.map((p) => p.url));
  const out: Array<{ label: string; url: string; reason: string }> = [];
  const seen = new Set<string>();
  for (const item of suggested) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as { label?: unknown; url?: unknown; reason?: unknown };
    const url = clamp(obj.url, 200);
    if (!allowedUrls.has(url) || seen.has(url)) continue;
    seen.add(url);
    out.push({
      label: clamp(obj.label, 100) || allowedPool.find((p) => p.url === url)?.label || url,
      url,
      reason: clamp(obj.reason, 180) || 'Related Learning Center resource',
    });
    if (out.length >= 5) break;
  }
  return out;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 110) || `car-tip-${Date.now().toString(36)}`
  );
}

function estimateReadingMinutes(parts: string[]): number {
  const words = parts.join(' ').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(45, Math.ceil(words / 210)));
}

function sendError(res: Response, err: unknown) {
  const e = err as { statusCode?: number; status?: number; message?: string };
  const status = e?.statusCode || (e?.status && e.status >= 400 && e.status < 600 ? e.status : 500);
  const message =
    status === 429
      ? 'AI rate limit reached. Please wait a moment and try again.'
      : status === 503
        ? 'AI service is temporarily unavailable. Please try again later.'
        : e?.message || 'Unable to complete AI request. Please try again.';
  res.status(status).json({ error: message });
}

export function registerTipsCreatorRoutes(
  app: Express,
  requireAdmin: express.RequestHandler,
): void {
  const jsonParser = express.json({ limit: '512kb' });

  // 1. Generate a full general automotive Tips & Tricks article
  app.post(
    '/api/tips-creator/generate',
    requireAdmin,
    jsonParser,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown>;
        const topic = clamp(body.topic, 220);
        if (topic.length < 4) {
          res.status(400).json({ error: 'Please enter an article topic (at least 4 characters).' });
          return;
        }
        const category = clamp(body.category, 60) || 'General Car Tips';
        const lengthKey = String(body.length || 'standard').toLowerCase();
        const wordTarget = WORD_TARGETS[lengthKey] || WORD_TARGETS.standard;
        const style = clamp(body.style, 60) || 'Friendly and conversational';
        const instructions = clamp(body.additionalInstructions, 1200);
        const outlineHint = clampArray(body.suggestedOutline, 12, 140);
        const siteLinks = sanitizeSiteLinks(body.siteLinks);

        const prompt = [
          `Write a high-quality, engaging, general automotive Tips & Tricks article for everyday drivers.`,
          ``,
          `Topic: ${topic}`,
          `Category: ${category}`,
          `Target Length: ${wordTarget.label} (${wordTarget.sections}). Stay close to ${wordTarget.min}-${wordTarget.max} total words.`,
          `Writing Style: ${style}`,
          outlineHint.length > 0 ? `Suggested outline to build on: ${outlineHint.join(' | ')}` : '',
          instructions ? `Additional admin instructions: ${instructions}` : '',
          siteLinks.length > 0
            ? `Real internal AudiDTC.com pages you may link to (ONLY use exact URLs from this list):\n${siteLinks
                .map((l) => `- ${l.label} => ${l.url}`)
                .join('\n')}`
            : 'No internal link pool was provided; return internalLinks as [].',
          ``,
          `Formatting instructions:`,
          `- Use H2 (headingLevel: 2) for main sections and H3 (headingLevel: 3) for tight sub-points when helpful.`,
          `- Use listType "numbered" or "bullet" with listItems whenever a list makes the advice easier to scan.`,
          `- Include a clean comparison or quick-reference table (tableHeaders + tableRows) ONLY when it genuinely clarifies the topic; otherwise pass empty arrays.`,
          `- Include 3 to 5 genuinely useful FAQs everyday car owners actually ask about this topic.`,
          `- Provide 3 to 4 practical imageSuggestions (first one placement: "featured", others matching section headings) with concrete photo prompts, captions, and descriptive alt text.`,
          `- Keep the SEO title under 65 chars, meta description 135-158 chars, and excerpt under 240 chars.`,
        ]
          .filter(Boolean)
          .join('\n');

        const parsed = await callStructuredJson<{
          title: string;
          category: string;
          tags: string[];
          structureNote: string;
          introduction: string;
          sections: Array<{
            heading: string;
            headingLevel: number;
            paragraphs: string[];
            listType: 'none' | 'bullet' | 'numbered';
            listItems: string[];
            tableHeaders?: string[];
            tableRows?: string[][];
            imageSuggestion?: string;
          }>;
          faqs: Array<{ question: string; answer: string }>;
          conclusion: string;
          seo: {
            seoTitle: string;
            metaDescription: string;
            slug: string;
            primaryKeyword: string;
            secondaryKeywords: string[];
            excerpt: string;
            imageAlt: string;
            internalLinks: Array<{ label: string; url: string; reason: string }>;
          };
          imageSuggestions: Array<{
            placement: string;
            prompt: string;
            caption: string;
            altText: string;
          }>;
        }>(GENERAL_AUTO_SYSTEM_INSTRUCTION, prompt, ARTICLE_SCHEMA, 'medium');

        const sections = (parsed.sections || []).slice(0, 14).map((s, idx) => {
          const headers = clampArray(s.tableHeaders, 6, 60);
          const rows = Array.isArray(s.tableRows)
            ? s.tableRows
                .slice(0, 10)
                .map((r) => clampArray(r, headers.length || 6, 160))
                .filter((r) => r.length > 0)
            : [];
          return {
            id: `sec_${Date.now().toString(36)}_${idx}`,
            heading: clamp(s.heading, 140),
            headingLevel: (s.headingLevel === 3 ? 3 : 2) as 2 | 3,
            paragraphs: clampArray(s.paragraphs, 8, 1200),
            listType: (s.listType === 'bullet' || s.listType === 'numbered' ? s.listType : 'none') as
              | 'none'
              | 'bullet'
              | 'numbered',
            listItems: clampArray(s.listItems, 16, 400),
            table: headers.length >= 2 && rows.length >= 1 ? { headers, rows } : null,
            imageSuggestion: clamp(s.imageSuggestion, 260),
          };
        });

        const faqs = (parsed.faqs || [])
          .map((f) => ({
            question: clamp(f.question, 180),
            answer: clamp(f.answer, 700),
          }))
          .filter((f) => f.question && f.answer)
          .slice(0, 8);

        const readingMinutes = estimateReadingMinutes([
          parsed.introduction || '',
          ...sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.listItems || [])]),
          ...faqs.flatMap((f) => [f.question, f.answer]),
          parsed.conclusion || '',
        ]);

        const article = {
          title: clamp(parsed.title, 155) || topic,
          category,
          tags: clampArray(parsed.tags, 10, 40),
          structureNote: clamp(parsed.structureNote, 240),
          introduction: clamp(parsed.introduction, 2400),
          sections,
          faqs,
          conclusion: clamp(parsed.conclusion, 1800),
          readingMinutes,
          seo: {
            seoTitle: clamp(parsed.seo?.seoTitle, 120) || clamp(parsed.title, 120) || topic,
            metaDescription: clamp(parsed.seo?.metaDescription, 300),
            slug: slugify(parsed.seo?.slug || parsed.title || topic),
            primaryKeyword: clamp(parsed.seo?.primaryKeyword, 80),
            secondaryKeywords: clampArray(parsed.seo?.secondaryKeywords, 8, 60),
            excerpt: clamp(parsed.seo?.excerpt, 300),
            imageAlt: clamp(parsed.seo?.imageAlt, 220),
            internalLinks: filterValidInternalLinks(parsed.seo?.internalLinks, siteLinks),
          },
          imageSuggestions: (parsed.imageSuggestions || [])
            .map((img) => ({
              placement: clamp(img.placement, 120) || 'featured',
              prompt: clamp(img.prompt, 320),
              caption: clamp(img.caption, 200),
              altText: clamp(img.altText, 220),
            }))
            .filter((img) => img.prompt)
            .slice(0, 6),
        };

        res.json({ article });
      } catch (err) {
        sendError(res, err);
      }
    },
  );

  // 2. Section-targeted or focused AI Writing Assistant (never overwrites unrelated sections)
  app.post(
    '/api/tips-creator/assist',
    requireAdmin,
    jsonParser,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown>;
        const action = clamp(body.action, 40);
        const articleTitle = clamp(body.articleTitle, 180);
        const style = clamp(body.style, 60) || 'Friendly and conversational';
        const customPrompt = clamp(body.customPrompt, 600);
        const targetHeading = clamp(body.targetHeading, 160);
        const targetText = clamp(body.targetText, 5000);
        const targetListItems = clampArray(body.targetListItems, 16, 400);
        const existingHeadings = clampArray(body.existingHeadings, 20, 140);

        const actionInstructions: Record<string, string> = {
          improve_writing: 'Polish flow, clarity, and word choice while keeping the exact meaning and facts.',
          make_natural: 'Rewrite to sound warm, human, and conversational — strip every robotic or cliché phrase.',
          make_engaging: 'Make it more engaging with relatable everyday driving examples and crisp phrasing (no hype or clickbait).',
          simplify: 'Simplify any jargon so a first-time car owner immediately understands every point.',
          add_more_tips: 'Keep the core advice and add 2 to 3 fresh, genuinely practical tips not already covered.',
          expand_section: 'Expand this section with more concrete reasoning, practical examples, and actionable steps.',
          shorten_section: 'Tighten this section by roughly 35-45% while preserving every useful takeaway.',
          improve_intro: 'Write a sharper, more engaging introduction (2 short paragraphs) that hooks everyday drivers immediately.',
          generate_faqs: 'Generate 4 genuinely helpful FAQs everyday car owners ask about this exact article topic.',
          improve_conclusion: 'Write a concise, practical, encouraging conclusion that wraps up the article without repeating every section.',
          rewrite_paragraph: 'Rewrite the provided paragraph cleanly for clarity, natural rhythm, and usefulness.',
          improve_readability: 'Break long sentences into punchier, scannable prose and clean bullet points where useful.',
          remove_repetition: 'Trim redundant ideas and filler while keeping all unique, useful information.',
          fix_grammar: 'Fix grammar, spelling, and punctuation only, keeping tone and meaning identical.',
        };

        const task = actionInstructions[action];
        if (!task) {
          res.status(400).json({ error: 'Unknown editing assistant action.' });
          return;
        }

        if (action === 'generate_faqs') {
          const faqs = await callStructuredJson<{
            faqs: Array<{ question: string; answer: string }>;
          }>(
            GENERAL_AUTO_SYSTEM_INSTRUCTION,
            [
              `Article Title: ${articleTitle || 'General automotive tips'}`,
              existingHeadings.length > 0 ? `Sections already covered: ${existingHeadings.join(' | ')}` : '',
              targetText ? `Article summary / context: ${targetText}` : '',
              customPrompt ? `Extra instruction: ${customPrompt}` : '',
              task,
            ]
              .filter(Boolean)
              .join('\n'),
            {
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
            'low',
          );
          res.json({
            kind: 'faqs',
            faqs: (faqs.faqs || [])
              .map((f) => ({ question: clamp(f.question, 180), answer: clamp(f.answer, 700) }))
              .filter((f) => f.question && f.answer)
              .slice(0, 6),
          });
          return;
        }

        if (action === 'improve_intro' || action === 'improve_conclusion' || action === 'rewrite_paragraph') {
          const textRes = await callStructuredJson<{ text: string }>(
            GENERAL_AUTO_SYSTEM_INSTRUCTION,
            [
              `Article Title: ${articleTitle || 'General automotive tips'}`,
              `Writing Style: ${style}`,
              existingHeadings.length > 0 ? `Other sections: ${existingHeadings.join(' | ')}` : '',
              `Current text:\n${targetText}`,
              customPrompt ? `Extra instruction: ${customPrompt}` : '',
              task,
              `Return only the updated prose text in JSON.`,
            ]
              .filter(Boolean)
              .join('\n\n'),
            {
              type: 'object',
              properties: { text: { type: 'string' } },
              required: ['text'],
            },
            'low',
          );
          res.json({ kind: 'text', text: clamp(textRes.text, 3000) });
          return;
        }

        // Section-level rewrite
        const secRes = await callStructuredJson<{
          heading: string;
          paragraphs: string[];
          listType: 'none' | 'bullet' | 'numbered';
          listItems: string[];
        }>(
          GENERAL_AUTO_SYSTEM_INSTRUCTION,
          [
            `Article Title: ${articleTitle || 'General automotive tips'}`,
            `Writing Style: ${style}`,
            existingHeadings.length > 0
              ? `Other sections in this article (do NOT repeat them): ${existingHeadings.join(' | ')}`
              : '',
            `Target section heading: ${targetHeading || 'Untitled section'}`,
            `Target section paragraphs:\n${targetText}`,
            targetListItems.length > 0
              ? `Target section list items:\n- ${targetListItems.join('\n- ')}`
              : '',
            customPrompt ? `Admin instruction: ${customPrompt}` : '',
            task,
          ]
            .filter(Boolean)
            .join('\n\n'),
          {
            type: 'object',
            properties: {
              heading: { type: 'string' },
              paragraphs: { type: 'array', items: { type: 'string' } },
              listType: { type: 'string', enum: ['none', 'bullet', 'numbered'] },
              listItems: { type: 'array', items: { type: 'string' } },
            },
            required: ['heading', 'paragraphs', 'listType', 'listItems'],
          },
          'low',
        );

        res.json({
          kind: 'section',
          section: {
            heading: clamp(secRes.heading, 140) || targetHeading,
            paragraphs: clampArray(secRes.paragraphs, 8, 1200),
            listType:
              secRes.listType === 'bullet' || secRes.listType === 'numbered'
                ? secRes.listType
                : 'none',
            listItems: clampArray(secRes.listItems, 16, 400),
          },
        });
      } catch (err) {
        sendError(res, err);
      }
    },
  );

  // 3. AI Topic Idea Generator
  app.post(
    '/api/tips-creator/ideas',
    requireAdmin,
    jsonParser,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown>;
        const focusCategory = clamp(body.category, 60);
        const seedTheme = clamp(body.theme, 180);
        const existingTitles = clampArray(body.existingTitles, 30, 140);
        const availableCategories = clampArray(body.categories, 30, 60);

        const ideasRes = await callStructuredJson<{
          ideas: Array<{
            title: string;
            category: string;
            primaryKeyword: string;
            shortDescription: string;
            suggestedOutline: string[];
          }>;
        }>(
          GENERAL_AUTO_SYSTEM_INSTRUCTION,
          [
            `Suggest 6 engaging, high-value, GENERAL automotive Tips & Tricks article ideas for everyday car owners (NOT specific to any brand, make, model, or engine).`,
            focusCategory ? `Prioritize category: ${focusCategory}` : 'Mix across practical categories.',
            seedTheme ? `Theme/angle focus: ${seedTheme}` : '',
            availableCategories.length > 0
              ? `Choose categories from: ${availableCategories.join(', ')}`
              : '',
            existingTitles.length > 0
              ? `Do NOT duplicate these existing articles: ${existingTitles.join(' | ')}`
              : '',
            `For each idea provide a catchy human title, category, natural primaryKeyword, 1-2 sentence shortDescription, and a 4-6 item suggestedOutline (H2 headings).`,
          ]
            .filter(Boolean)
            .join('\n'),
          {
            type: 'object',
            properties: {
              ideas: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    category: { type: 'string' },
                    primaryKeyword: { type: 'string' },
                    shortDescription: { type: 'string' },
                    suggestedOutline: { type: 'array', items: { type: 'string' } },
                  },
                  required: ['title', 'category', 'primaryKeyword', 'shortDescription', 'suggestedOutline'],
                },
              },
            },
            required: ['ideas'],
          },
          'low',
        );

        res.json({
          ideas: (ideasRes.ideas || [])
            .map((idea) => ({
              title: clamp(idea.title, 150),
              category: clamp(idea.category, 60) || focusCategory || 'General Car Tips',
              primaryKeyword: clamp(idea.primaryKeyword, 80),
              shortDescription: clamp(idea.shortDescription, 260),
              suggestedOutline: clampArray(idea.suggestedOutline, 8, 120),
            }))
            .filter((i) => i.title)
            .slice(0, 8),
        });
      } catch (err) {
        sendError(res, err);
      }
    },
  );

  // 4. AI SEO Refresh Assistant
  app.post(
    '/api/tips-creator/seo',
    requireAdmin,
    jsonParser,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown>;
        const title = clamp(body.title, 180);
        const category = clamp(body.category, 60);
        const summary = clamp(body.summary, 400);
        const headings = clampArray(body.headings, 20, 140);
        const contentSnippet = clamp(body.contentSnippet, 3500);
        const siteLinks = sanitizeSiteLinks(body.siteLinks);

        if (!title && !contentSnippet) {
          res.status(400).json({ error: 'Add a title or content before generating SEO metadata.' });
          return;
        }

        const seoRes = await callStructuredJson<{
          seoTitle: string;
          metaDescription: string;
          slug: string;
          primaryKeyword: string;
          secondaryKeywords: string[];
          excerpt: string;
          imageAlt: string;
          internalLinks: Array<{ label: string; url: string; reason: string }>;
        }>(
          GENERAL_AUTO_SYSTEM_INSTRUCTION,
          [
            `Generate natural, readable, non-stuffed SEO metadata for this general automotive Tips & Tricks article.`,
            `Title: ${title}`,
            `Category: ${category}`,
            `Summary: ${summary}`,
            headings.length > 0 ? `Headings: ${headings.join(' | ')}` : '',
            contentSnippet ? `Content snippet:\n${contentSnippet}` : '',
            siteLinks.length > 0
              ? `Real internal AudiDTC.com URLs (ONLY pick exact URLs from this list):\n${siteLinks
                  .map((l) => `- ${l.label} => ${l.url}`)
                  .join('\n')}`
              : 'No internal link pool provided; return internalLinks as [].',
          ]
            .filter(Boolean)
            .join('\n'),
          {
            type: 'object',
            properties: {
              seoTitle: { type: 'string' },
              metaDescription: { type: 'string' },
              slug: { type: 'string' },
              primaryKeyword: { type: 'string' },
              secondaryKeywords: { type: 'array', items: { type: 'string' } },
              excerpt: { type: 'string' },
              imageAlt: { type: 'string' },
              internalLinks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    url: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['label', 'url', 'reason'],
                },
              },
            },
            required: [
              'seoTitle',
              'metaDescription',
              'slug',
              'primaryKeyword',
              'secondaryKeywords',
              'excerpt',
              'imageAlt',
              'internalLinks',
            ],
          },
          'low',
        );

        res.json({
          seo: {
            seoTitle: clamp(seoRes.seoTitle, 120) || title,
            metaDescription: clamp(seoRes.metaDescription, 300),
            slug: slugify(seoRes.slug || title),
            primaryKeyword: clamp(seoRes.primaryKeyword, 80),
            secondaryKeywords: clampArray(seoRes.secondaryKeywords, 8, 60),
            excerpt: clamp(seoRes.excerpt, 300),
            imageAlt: clamp(seoRes.imageAlt, 220),
            internalLinks: filterValidInternalLinks(seoRes.internalLinks, siteLinks),
          },
        });
      } catch (err) {
        sendError(res, err);
      }
    },
  );

  // 5. AI Image Suggestions & Alt Text Assistant
  app.post(
    '/api/tips-creator/images',
    requireAdmin,
    jsonParser,
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown>;
        const title = clamp(body.title, 180);
        const category = clamp(body.category, 60);
        const headings = clampArray(body.headings, 14, 140);

        if (!title) {
          res.status(400).json({ error: 'Enter an article title first to get image suggestions.' });
          return;
        }

        const imgRes = await callStructuredJson<{
          suggestions: Array<{
            placement: string;
            prompt: string;
            caption: string;
            altText: string;
          }>;
        }>(
          GENERAL_AUTO_SYSTEM_INSTRUCTION,
          [
            `Suggest 4 concrete, realistic photography ideas (featured image + 3 inline section images) for a general automotive Tips & Tricks article.`,
            `Title: ${title}`,
            `Category: ${category}`,
            headings.length > 0 ? `Article headings: ${headings.join(' | ')}` : '',
            `For placement, use "featured" for the first item and the matching section heading for the others. Write descriptive, accessible altText and short reader-friendly captions.`,
          ]
            .filter(Boolean)
            .join('\n'),
          {
            type: 'object',
            properties: {
              suggestions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    placement: { type: 'string' },
                    prompt: { type: 'string' },
                    caption: { type: 'string' },
                    altText: { type: 'string' },
                  },
                  required: ['placement', 'prompt', 'caption', 'altText'],
                },
              },
            },
            required: ['suggestions'],
          },
          'minimal',
        );

        res.json({
          suggestions: (imgRes.suggestions || [])
            .map((s) => ({
              placement: clamp(s.placement, 120) || 'featured',
              prompt: clamp(s.prompt, 320),
              caption: clamp(s.caption, 200),
              altText: clamp(s.altText, 220),
            }))
            .filter((s) => s.prompt)
            .slice(0, 6),
        });
      } catch (err) {
        sendError(res, err);
      }
    },
  );
}
