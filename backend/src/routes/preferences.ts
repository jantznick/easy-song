import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';
import { t } from '../middleware/i18n';

const router = Router();

// Same values as the column defaults in schema.prisma
export const DEFAULT_PREFERENCES = {
  playback: { autoplay: false, autoscroll: true, loop: false },
  display: { fontSize: 'medium', defaultTranslation: false, theme: 'dark' },
  language: { learning: 'Spanish', interface: 'English' },
};

/**
 * GET /api/user/preferences
 * Get user preferences
 */
router.get('/preferences', requireAuth, async (req: Request, res: Response) => {
  try {
    // Reading doesn't create the row: a missing row means "never saved", which the import relies on.
    const preferences = (await prisma.userPreferences.findUnique({
      where: { userId: req.userId! },
    })) ?? DEFAULT_PREFERENCES;

    res.json({
      playback: preferences.playback,
      display: preferences.display,
      language: preferences.language,
    });
  } catch (error) {
    console.error('Error fetching preferences:', error);
    res.status(500).json({ error: t('errors.preferences.failedToFetch') });
  }
});

/**
 * PUT /api/user/preferences
 * Update user preferences (supports partial updates)
 */
router.put('/preferences', requireAuth, async (req: Request, res: Response) => {
  try {
    const { playback, display, language } = req.body;

    // Get current preferences
    let currentPreferences = await prisma.userPreferences.findUnique({
      where: { userId: req.userId! },
    });

    if (!currentPreferences) {
      currentPreferences = await prisma.userPreferences.create({
        data: { userId: req.userId! },
      });
    }

    // Merge updates
    const updatedPreferences = {
      playback: playback !== undefined ? { ...currentPreferences.playback as object, ...playback } : currentPreferences.playback,
      display: display !== undefined ? { ...currentPreferences.display as object, ...display } : currentPreferences.display,
      language: language !== undefined ? { ...currentPreferences.language as object, ...language } : currentPreferences.language,
    };

    // Validate preferences structure
    if (updatedPreferences.playback) {
      const playbackPrefs = updatedPreferences.playback as any;
      if (playbackPrefs.autoplay !== undefined && typeof playbackPrefs.autoplay !== 'boolean') {
        return res.status(400).json({ error: t('errors.preferences.autoplayInvalid') });
      }
      if (playbackPrefs.autoscroll !== undefined && typeof playbackPrefs.autoscroll !== 'boolean') {
        return res.status(400).json({ error: t('errors.preferences.autoscrollInvalid') });
      }
      if (playbackPrefs.loop !== undefined && typeof playbackPrefs.loop !== 'boolean') {
        return res.status(400).json({ error: t('errors.preferences.loopInvalid') });
      }
    }

    if (updatedPreferences.display) {
      const displayPrefs = updatedPreferences.display as any;
      if (displayPrefs.fontSize !== undefined && !['small', 'medium', 'large'].includes(displayPrefs.fontSize)) {
        return res.status(400).json({ error: t('errors.preferences.fontSizeInvalid') });
      }
      if (displayPrefs.defaultTranslation !== undefined && typeof displayPrefs.defaultTranslation !== 'boolean') {
        return res.status(400).json({ error: t('errors.preferences.defaultTranslationInvalid') });
      }
      if (displayPrefs.theme !== undefined && !['light', 'dark', 'system'].includes(displayPrefs.theme)) {
        return res.status(400).json({ error: t('errors.preferences.themeInvalid') });
      }
    }

    if (updatedPreferences.language) {
      const languagePrefs = updatedPreferences.language as any;
      if (languagePrefs.learning !== undefined && typeof languagePrefs.learning !== 'string') {
        return res.status(400).json({ error: t('errors.preferences.learningLanguageInvalid') });
      }
      if (languagePrefs.interface !== undefined && typeof languagePrefs.interface !== 'string') {
        return res.status(400).json({ error: t('errors.preferences.interfaceLanguageInvalid') });
      }
    }

    // Update preferences
    const updated = await prisma.userPreferences.update({
      where: { userId: req.userId! },
      data: updatedPreferences,
    });

    res.json({
      playback: updated.playback,
      display: updated.display,
      language: updated.language,
    });
  } catch (error) {
    console.error('Error updating preferences:', error);
    res.status(500).json({ error: t('errors.preferences.failedToUpdate') });
  }
});

export default router;

