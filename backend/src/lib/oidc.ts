import crypto from 'crypto';
import type { Request, Response } from 'express';
import * as client from 'openid-client';
import { config } from '../config';

const { issuerUrl, clientId, clientSecret, redirectUri, allowInsecureHttp } = config.oidc;

export const oidcEnabled = Boolean(issuerUrl && clientId && clientSecret && redirectUri);

let discovered: Promise<client.Configuration> | null = null;

/** The provider's settings, fetched once. A failed fetch is retried on the next sign-in. */
function getConfiguration(): Promise<client.Configuration> {
  discovered ??= client
    .discovery(new URL(issuerUrl), clientId, clientSecret, undefined, allowInsecureHttp ? { execute: [client.allowInsecureRequests] } : undefined)
    .catch((err) => {
      discovered = null;
      throw err;
    });
  return discovered;
}

// --- The sign-in in progress: a short-lived signed cookie, so it survives the trip to the provider ---

const TX_COOKIE = 'easysong.oidc';
const TX_MAX_AGE_MS = 10 * 60 * 1000;
const txCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: config.nodeEnv === 'production',
  path: '/api/auth/oidc',
};

interface Transaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  createdAt: number;
}

const sign = (body: string) => crypto.createHmac('sha256', config.sessionSecret).update(`oidc-tx:${body}`).digest('base64url');

export function clearTransaction(res: Response): void {
  res.clearCookie(TX_COOKIE, txCookieOptions);
}

export function readTransaction(req: Request): Transaction | null {
  const raw = (req.headers.cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${TX_COOKIE}=`));
  const [body, signature] = raw ? raw.slice(TX_COOKIE.length + 1).split('.') : [];
  if (!body || !signature) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(body));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const tx = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Transaction;
    return Date.now() - tx.createdAt < TX_MAX_AGE_MS ? tx : null;
  } catch {
    return null;
  }
}

/** Only paths on this site, so a sign-in link can't send someone elsewhere. */
export function safeReturnPath(value: unknown): string {
  return typeof value === 'string' && value.length < 500 && /^\/(?![/\\])[^\\\x00-\x1f]*$/.test(value) ? value : '/';
}

/** Starts a sign-in: remembers it in the cookie and returns the provider's address to send the browser to. */
export async function startSignIn(res: Response, returnTo: string): Promise<string> {
  const configuration = await getConfiguration();
  const tx: Transaction = {
    state: client.randomState(),
    nonce: client.randomNonce(),
    codeVerifier: client.randomPKCECodeVerifier(),
    returnTo,
    createdAt: Date.now(),
  };
  const body = Buffer.from(JSON.stringify(tx)).toString('base64url');
  res.cookie(TX_COOKIE, `${body}.${sign(body)}`, { ...txCookieOptions, maxAge: TX_MAX_AGE_MS });
  return client.buildAuthorizationUrl(configuration, {
    redirect_uri: redirectUri,
    scope: 'openid profile email',
    state: tx.state,
    nonce: tx.nonce,
    code_challenge: await client.calculatePKCECodeChallenge(tx.codeVerifier),
    code_challenge_method: 'S256',
  }).href;
}

/** Trades the code for a checked ID token (signature, issuer, audience, expiry, state, nonce, PKCE). */
export async function finishSignIn(query: string, tx: Transaction): Promise<client.IDToken> {
  const tokens = await client.authorizationCodeGrant(await getConfiguration(), new URL(redirectUri + query), {
    pkceCodeVerifier: tx.codeVerifier,
    expectedState: tx.state,
    expectedNonce: tx.nonce,
    idTokenExpected: true,
  });
  return tokens.claims()!;
}
