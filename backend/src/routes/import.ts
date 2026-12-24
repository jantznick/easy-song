import { Router, Request, Response } from 'express';
import { Prisma, SongMode } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { DEFAULT_PREFERENCES } from './preferences';

const router = Router();
const MAX_ITEMS = 500;

const isBoolean = (v: unknown) => typeof v === 'boolean';
const oneOf = (...allowed: string[]) => (v: unknown) => allowed.includes(v as string);
const RULES: Record<'playback' | 'display', Record<string, (v: unknown) => boolean>> = {
  playback: { autoplay: isBoolean, autoscroll: isBoolean, loop: isBoolean },
  display: { fontSize: oneOf('small', 'medium', 'large'), defaultTranslation: isBoolean, theme: oneOf('light', 'dark', 'system') },
};

/** The defaults, with every known and valid value from the browser on top. */
function pickPreferences(group: 'playback' | 'display', given: any): Prisma.InputJsonObject {
  const valid = Object.entries(RULES[group]).filter(([key, ok]) => ok(given?.[key])).map(([key]) => [key, given[key]]);
  return { ...DEFAULT_PREFERENCES[group], ...Object.fromEntries(valid) };
}

/**
 * POST /api/user/import
 * Brings what a browser saved before sign-in into the account: { preferences?, history?: [{ videoId, mode, at }] }.
 * Settings already saved on the account win. History is added to; sending the same items again adds nothing.
 */
router.post('/import', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.userId!;
    const { preferences } = req.body ?? {};
    const given: any[] = Array.isArray(req.body?.history) ? req.body.history.slice(0, MAX_ITEMS) : [];

    const result = await prisma.$transaction(async (tx) => {
      // One import at a time per person, so two at once can't both add the same items.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

      let preferencesImported = false;
      if (preferences && typeof preferences === 'object' && !(await tx.userPreferences.findUnique({ where: { userId } }))) {
        await tx.userPreferences.create({
          data: { userId, playback: pickPreferences('playback', preferences.playback), display: pickPreferences('display', preferences.display) },
        });
        preferencesImported = true;
      }

      const songs = await tx.song.findMany({
        where: { videoId: { in: given.map((i) => i?.videoId).filter((v): v is string => typeof v === 'string') } },
        select: { id: true, videoId: true },
      });
      const songIds = new Map(songs.map((s) => [s.videoId, s.id]));
      const existing = await tx.songHistory.findMany({ where: { userId }, select: { songId: true, mode: true, playedAt: true } });
      const keyOf = (e: { songId: string; mode: SongMode; playedAt: Date }) => `${e.songId}|${e.mode}|${e.playedAt.getTime()}`;
      const seen = new Set(existing.map(keyOf));

      const rows: Prisma.SongHistoryCreateManyInput[] = [];
      for (const item of given) {
        const songId = songIds.get(item?.videoId);
        const mode = item?.mode === 'Play Mode' ? SongMode.PLAY_MODE : item?.mode === 'Study Mode' ? SongMode.STUDY_MODE : null;
        const playedAt = new Date(typeof item?.at === 'string' ? item.at : NaN);
        if (!songId || !mode || !(playedAt.getTime() > 0) || playedAt.getTime() > Date.now() + 60_000) continue;
        const row = { userId, songId, mode, playedAt };
        if (seen.has(keyOf(row))) continue;
        seen.add(keyOf(row));
        rows.push(row);
      }
      if (rows.length) await tx.songHistory.createMany({ data: rows });
      return { preferencesImported, historyImported: rows.length };
    });

    res.json(result);
  } catch (error) {
    console.error('Error importing browser data:', error);
    res.status(500).json({ error: 'Failed to import' });
  }
});

export default router;
