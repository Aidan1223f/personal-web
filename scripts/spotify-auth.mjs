// Signs in to Spotify and saves a refresh token to .env.local.
// The token lasts 6 months, so run this again when it runs out: node scripts/spotify-auth.mjs
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { parseEnv } from 'node:util';

const ENV_FILE = new URL('../.env.local', import.meta.url);
const REDIRECT = 'http://127.0.0.1:8888/callback';
const SCOPES = 'user-read-currently-playing user-read-recently-played';

const env = readFileSync(ENV_FILE, 'utf8');
const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = parseEnv(env);
if (!id || !secret) {
  console.error('Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to .env.local first.');
  process.exit(1);
}

const state = randomBytes(16).toString('hex');

async function finish(params) {
  if (params.get('state') !== state) throw new Error('This sign-in link is from another run. Try again.');
  if (params.get('error')) throw new Error(`Spotify said no: ${params.get('error')}`);
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: params.get('code') ?? '', redirect_uri: REDIRECT }),
  });
  const body = await res.json();
  if (!res.ok || !body.refresh_token) throw new Error(`Token request failed: ${body.error_description ?? body.error ?? res.status}`);

  const line = `SPOTIFY_REFRESH_TOKEN=${body.refresh_token}`;
  const next = /^SPOTIFY_REFRESH_TOKEN=.*$/m.test(env)
    ? env.replace(/^SPOTIFY_REFRESH_TOKEN=.*$/m, () => line)
    : `${env.trimEnd()}\n${line}\n`;
  writeFileSync(ENV_FILE, next, { mode: 0o600 });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT);
  if (url.pathname !== '/callback') {
    res.writeHead(404).end();
    return;
  }
  let message = 'Saved the refresh token to .env.local. You can close this tab.';
  try {
    await finish(url.searchParams);
  } catch (error) {
    message = error.message;
    process.exitCode = 1;
  }
  console.log(message);
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' }).end(message);
  server.close();
});

server.listen(8888, '127.0.0.1', () => {
  const query = new URLSearchParams({ response_type: 'code', client_id: id, scope: SCOPES, redirect_uri: REDIRECT, state });
  console.log(`Open this in your browser:\n\nhttps://accounts.spotify.com/authorize?${query}\n`);
});
