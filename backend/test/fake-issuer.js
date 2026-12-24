// A tiny OpenID Connect provider for tests: signs in whoever `next` says, or shows a chooser when run by hand.
const http = require('node:http');
const crypto = require('node:crypto');
const { exportJWK, generateKeyPair, SignJWT } = require('jose');

async function startFakeIssuer({ port = 0, publicUrl, people = {}, clientId = 'test', clientSecret = 'test-secret' } = {}) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k', alg: 'RS256', use: 'sig' };
  const codes = new Map();
  const issuer = { next: null, tamper: {}, audience: null, lastAuthorize: null };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, issuer.url);
    const json = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (url.pathname === '/.well-known/openid-configuration') {
      return json(200, {
        issuer: issuer.url, authorization_endpoint: `${issuer.url}/authorize`, token_endpoint: `${issuer.url}/token`, jwks_uri: `${issuer.url}/jwks`,
        response_types_supported: ['code'], id_token_signing_alg_values_supported: ['RS256'], subject_types_supported: ['public'],
      });
    }
    if (url.pathname === '/jwks') return json(200, { keys: [jwk] });
    if (url.pathname === '/authorize') {
      const q = Object.fromEntries(url.searchParams);
      issuer.lastAuthorize = q;
      const person = people[q.as] || issuer.next;
      if (!person) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        return res.end(Object.keys(people).map((p) => `<a id="${p}" href="${req.url.replace(/"/g, '')}&as=${p}">${p}</a>`).join(' '));
      }
      const code = crypto.randomUUID();
      codes.set(code, { q, person });
      const back = new URL(q.redirect_uri);
      back.searchParams.set('code', code);
      back.searchParams.set('state', q.state);
      res.writeHead(302, { Location: back.href });
      return res.end();
    }
    if (url.pathname === '/token') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const form = Object.fromEntries(new URLSearchParams(raw));
      const grant = codes.get(form.code);
      codes.delete(form.code);
      const challenge = crypto.createHash('sha256').update(form.code_verifier || '').digest('base64url');
      if (form.client_id !== clientId || form.client_secret !== clientSecret) return json(401, { error: 'invalid_client' });
      if (!grant || grant.q.code_challenge_method !== 'S256' || grant.q.code_challenge !== challenge) return json(400, { error: 'invalid_grant' });
      const id_token = await new SignJWT({ nonce: grant.q.nonce, ...grant.person, ...issuer.tamper })
        .setProtectedHeader({ alg: 'RS256', kid: 'k' }).setIssuer(issuer.url).setAudience(issuer.audience || clientId).setIssuedAt().setExpirationTime('5m').sign(privateKey);
      return json(200, { access_token: 'x', token_type: 'Bearer', expires_in: 300, id_token });
    }
    json(404, {});
  });
  await new Promise((ok) => server.listen(port, ok));
  issuer.url = publicUrl || `http://127.0.0.1:${server.address().port}`;
  issuer.close = () => server.close();
  return issuer;
}

module.exports = { startFakeIssuer };
