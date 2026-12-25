import { Router, Request, Response } from 'express';
import { ChatMessage, User, OutboxEvent } from '../../models';
import { authenticate } from '../../middleware/auth';
import { getRedis } from '../../config/redis';
import { publishMatchEvent } from '../../events/bus';
import { moderateChatMessage, sanitizeChatText } from './moderation';
import { runtimeMetrics } from '../../utils/metrics';

const router = Router();

// In-memory sliding window fallback for test environments without Redis
const memoryRateStore = new Map<number, number[]>();
const recentMessageCache = new Map<number, string>();

async function checkChatRateLimit(userId: number): Promise<boolean> {
  const limit = 5;
  const windowMs = 10_000;
  const now = Date.now();

  if (process.env.NODE_ENV === 'test' && process.env.DISABLE_REDIS_TEST === 'true') {
    const timestamps = (memoryRateStore.get(userId) || []).filter((t) => now - t < windowMs);
    if (timestamps.length >= limit) {
      memoryRateStore.set(userId, timestamps);
      return false;
    }
    timestamps.push(now);
    memoryRateStore.set(userId, timestamps);
    return true;
  }

  try {
    const redis = getRedis();
    const key = `ratelimit:chat:${userId}`;
    const minScore = now - windowMs;
    const member = `${now}-${Math.random()}`;
    const results = await redis
      .multi()
      .zremrangebyscore(key, 0, minScore)
      .zcard(key)
      .zadd(key, now, member)
      .pexpire(key, windowMs)
      .exec();

    const currentCount = Number(results?.[1]?.[1] ?? 0);
    if (currentCount >= limit) {
      await redis.zrem(key, member);
      return false;
    }
    return true;
  } catch {
    const timestamps = (memoryRateStore.get(userId) || []).filter((t) => now - t < windowMs);
    if (timestamps.length >= limit) return false;
    timestamps.push(now);
    memoryRateStore.set(userId, timestamps);
    return true;
  }
}

router.get('/:id/chat', async (req: Request, res: Response) => {
  const messages = await ChatMessage.findAll({
    where: { match_id: req.params.id, moderation_status: 'APPROVED' },
    include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    order: [['created_at', 'DESC']],
    limit: 50,
  });

  res.json({
    matchId: req.params.id,
    messages: messages.reverse().map((m) => ({
      id: m.id,
      matchId: m.match_id,
      userId: m.user_id,
      userName: (m as unknown as { user?: { name: string } }).user?.name || 'Fan',
      text: m.text,
      createdAt: m.created_at,
    })),
  });
});

router.post('/:id/chat', authenticate, async (req: Request, res: Response) => {
  const matchId = String(req.params.id);
  const user = req.user!;
  const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
  const text = sanitizeChatText(rawText);

  if (!text || text.length === 0) {
    res.status(400).json({ error: 'Message cannot be empty' });
    return;
  }
  if (text.length > 300) {
    res.status(400).json({ error: 'Message exceeds 300 character limit' });
    return;
  }

  const allowedByRateLimit = await checkChatRateLimit(user.id);
  if (!allowedByRateLimit) {
    res.status(429).json({ error: 'Rate limit exceeded: maximum 5 messages per 10 seconds' });
    return;
  }

  if (recentMessageCache.get(user.id) === text.toLowerCase()) {
    res.status(422).json({ error: 'Duplicate message detected' });
    return;
  }

  let modResult;
  try {
    modResult = await moderateChatMessage(text);
  } catch {
    res.status(503).json({ error: 'Moderation service unavailable' });
    return;
  }

  if (!modResult.allowed) {
    runtimeMetrics.blockedChatCount += 1;
    res.status(422).json({
      error: 'Message rejected by moderation',
      category: modResult.category,
      reason: modResult.reason,
    });
    return;
  }

  recentMessageCache.set(user.id, text.toLowerCase());

  const saved = await ChatMessage.create({
    match_id: matchId,
    user_id: user.id,
    text,
    moderation_status: 'APPROVED',
  });

  const payload = {
    type: 'chat',
    id: saved.id,
    matchId,
    userId: user.id,
    userName: user.name,
    text: saved.text,
    createdAt: saved.created_at,
  };

  await OutboxEvent.create({
    event_type: 'chat',
    match_id: matchId,
    seq: null,
    payload: JSON.stringify(payload),
    published_at: new Date(),
  });

  await publishMatchEvent(matchId, 'chat', payload);

  res.status(201).json({ message: payload });
});

export default router;
