import { Router, Request, Response } from 'express';
import { SubscriptionTier } from '@prisma/client';
import { config } from '../config';
import { prisma } from '../lib/prisma';
import { clearTransaction, finishSignIn, oidcEnabled, readTransaction, safeReturnPath, startSignIn } from '../lib/oidc';
import { requireAuth } from '../middleware/auth';

const router = Router();
const site = config.frontendUrl.replace(/\/+$/, '');

/** GET /api/auth/session: does this server want a sign-in, and who is signed in (null if nobody). */
router.get('/session', async (req: Request, res: Response) => {
  try {
    const user = req.session.userId
      ? await prisma.user.findUnique({ where: { id: req.session.userId }, select: { id: true, name: true, email: true } })
      : null;
    res.set('Cache-Control', 'no-store').json({ oidc: oidcEnabled, user });
  } catch (error) {
    console.error('Error reading session:', error);
    res.status(500).json({ error: 'Failed to read session' });
  }
});

/** GET /api/auth/check: 204 when signed in, 401 when not. For a reverse proxy (nginx auth_request). */
router.get('/check', requireAuth, (_req, res) => {
  res.status(204).end();
});

/** GET /api/auth/oidc/start?return=/path */
router.get('/oidc/start', async (req: Request, res: Response) => {
  if (!oidcEnabled) return res.status(404).json({ error: 'Sign-in is not configured' });
  try {
    res.redirect(await startSignIn(res, safeReturnPath(req.query.return)));
  } catch (error) {
    console.error('[oidc] start failed:', error instanceof Error ? error.message : error);
    res.redirect(`${site}/?signin=unavailable`);
  }
});

/** GET /api/auth/oidc/callback */
router.get('/oidc/callback', async (req: Request, res: Response) => {
  if (!oidcEnabled) return res.status(404).json({ error: 'Sign-in is not configured' });
  const fail = (reason: string) => {
    clearTransaction(res);
    res.redirect(`${site}/${req.session.userId ? '' : `?signin=${reason}`}`); // already signed in: just go home
  };
  try {
    const tx = readTransaction(req);
    if (!tx || tx.state !== req.query.state) return fail('expired');
    if (req.query.error) return fail('denied');

    const claims = await finishSignIn(req.originalUrl.slice(req.originalUrl.indexOf('?')), tx);
    const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
    const name = [claims.name, claims.preferred_username, email].find((v): v is string => typeof v === 'string' && v.trim() !== '');
    const key = { issuer: claims.iss, subject: claims.sub };

    const known = await prisma.oidcIdentity.findUnique({ where: { issuer_subject: key } });
    let userId = known?.userId;
    if (userId) {
      if (name) await prisma.user.update({ where: { id: userId }, data: { name } });
    } else {
      if (!email) return fail('no_email');
      const sameEmail = await prisma.user.findUnique({ where: { email }, include: { identities: true } });
      if (sameEmail) {
        // Adopt an earlier account only when both sides have proven the address and nobody else signs in to it.
        if (claims.email_verified !== true || !sameEmail.emailVerified || sameEmail.identities.length) return fail('email_taken');
        await prisma.oidcIdentity.create({ data: { ...key, userId: sameEmail.id } });
        userId = sameEmail.id;
      } else {
        const user = await prisma.user.create({
          data: {
            email,
            name: name || email,
            emailVerified: claims.email_verified === true,
            subscriptionTier: SubscriptionTier.PREMIUM_PLUS, // your own server: no paid tiers, so full history
            identities: { create: key },
          },
        });
        userId = user.id;
      }
    }

    clearTransaction(res);
    await new Promise<void>((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
    req.session.userId = userId;
    await new Promise<void>((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));
    res.redirect(site + tx.returnTo);
  } catch (error) {
    console.error('[oidc] callback failed:', error instanceof Error ? error.message : error);
    fail('failed');
  }
});

export default router;
