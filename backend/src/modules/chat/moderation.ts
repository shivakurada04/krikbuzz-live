import { z } from 'zod';
import { callLLMText } from '../ai/aiClient';

export const moderationResultSchema = z.object({
  allowed: z.boolean(),
  category: z.string(),
  reason: z.string(),
});

export type ModerationResult = z.infer<typeof moderationResultSchema>;

// Deterministic multilingual abuse/spam filter (English, Hindi, Telugu, Hinglish)
const BLOCKED_PATTERNS: RegExp[] = [
  /\b(idiot|moron|stupid|dumbass|bitch|bastard|fuck|shit|asshole|cunt|slut|whore)\b/i,
  /\b(madarchod|behenchod|bhenchod|chutiya|bhosdike|harami|kamina|kutta|gandu|randi|launde|saala)\b/i,
  /\b(lanja|modda|puka|dengey|dengutha|erripuka|kukka|nee amma)\b/i,
  /(http:\/\/|https:\/\/|bit\.ly|t\.me\/)/i,
  /(.)\1{7,}/i, // excessive repeated character spam
];

export function sanitizeChatText(input: string): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function moderateChatMessage(text: string): Promise<ModerationResult> {
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        category: 'harassment_or_spam',
        reason: 'Message contains abusive language or spam',
      };
    }
  }

  try {
    const llmRaw = await callLLMText(
      'You are a strict chat moderator for a cricket fan chat (supporting English, Hindi, Telugu, and Hinglish). Respond ONLY with valid JSON: {"allowed": boolean, "category": string, "reason": string}. Reject hate speech, profanity, harassment, or spam.',
      `Message: "${text}"`,
    );

    if (llmRaw) {
      const jsonMatch = llmRaw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = moderationResultSchema.safeParse(JSON.parse(jsonMatch[0]));
        if (parsed.success) {
          return parsed.data;
        }
      }
    }
  } catch (err) {
    if (process.env.STRICT_AI_MODERATION === 'true') {
      throw new Error('Moderation service unavailable');
    }
  }

  return {
    allowed: true,
    category: 'clean',
    reason: 'Approved',
  };
}
