// What Aidan is playing, straight from Spotify. Runs on Vercel, so the secret never reaches the browser.
// Answers with a song, or null when Spotify can't be reached and the page should look elsewhere.

interface Track {
  type: string;
  id: string;
  name: string;
  duration_ms: number;
  artists: { name: string }[];
  album: { images: { url: string }[] };
}

interface Playing {
  is_playing: boolean;
  progress_ms: number | null;
  item: Track | null;
}

interface Recent {
  items: { track: Track }[];
}

interface Token {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
}

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const PLAYER_URL = 'https://api.spotify.com/v1/me/player';

// These last as long as the server instance does.
let refreshToken = process.env.SPOTIFY_REFRESH_TOKEN;
let access: { token: string; expires: number } | undefined;
let blockedUntil = 0;

/** After a 429, Spotify says how many seconds to leave it alone. A used-up quota gets an hour if it doesn't say. */
function backOff(res: Response, reason?: string) {
  if (res.status !== 429) return;
  const fallback = reason === 'QUOTA_EXCEEDED' ? 3600 : 1;
  blockedUntil = Date.now() + (Number(res.headers.get('Retry-After')) || fallback) * 1000;
}

/** What to do about a failed player request, for the Vercel logs. */
function explain(status: number, reason?: string) {
  if (status === 401) return 'The access token was refused twice. Run scripts/spotify-auth.mjs again';
  if (status === 403) {
    return 'Check that the app owner has Premium, that the account is under User Management, and that both scopes were approved';
  }
  if (status === 429) return reason === 'QUOTA_EXCEEDED' ? 'The Spotify quota is used up' : 'Too many requests';
  return 'Spotify may be having trouble';
}

async function getAccessToken() {
  if (access && Date.now() < access.expires) return access.token;
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret || !refreshToken) throw new Error('Spotify environment variables are missing');

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  });
  if (!res.ok) {
    backOff(res);
    const { error } = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      error === 'invalid_grant'
        ? 'Spotify sign-in expired. Run `node scripts/spotify-auth.mjs` and update SPOTIFY_REFRESH_TOKEN on Vercel'
        : `Spotify token request failed (${res.status} ${error ?? ''})`,
    );
  }
  const body = (await res.json()) as Token;
  if (body.refresh_token && body.refresh_token !== refreshToken) {
    refreshToken = body.refresh_token;
    console.warn('Spotify replaced the refresh token. Run scripts/spotify-auth.mjs again and update Vercel');
  }
  access = { token: body.access_token, expires: Date.now() + (body.expires_in - 60) * 1000 };
  return access.token;
}

async function player<T>(path: string, retry = true): Promise<T | null> {
  const res = await fetch(`${PLAYER_URL}/${path}`, {
    headers: { Authorization: `Bearer ${await getAccessToken()}` },
  });
  if (res.status === 401 && retry) {
    access = undefined;
    return player<T>(path, false);
  }
  if (res.status === 204) return null;
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; reason?: string } };
    const { message, reason } = body.error ?? {};
    backOff(res, reason);
    throw new Error(`Spotify ${path} failed (${res.status} ${message ?? ''}). ${explain(res.status, reason)}`);
  }
  return (await res.json()) as T;
}

const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

// Preview links stop working after a while, so each one is only reused for 5 minutes.
let lastPreview: { trackId: string; url?: string; until: number } | undefined;

/** A 30 second clip from Deezer, since Spotify doesn't offer them. */
async function findPreview(track: Track) {
  if (lastPreview?.trackId === track.id && Date.now() < lastPreview.until) return lastPreview.url;
  let url: string | undefined;
  try {
    // Leave off "(feat. …)" and "- Remastered", which Deezer often words differently.
    const title = track.name.replace(/\s*(\((feat|ft|with)\b.*?\)|- .*)/gi, '') || track.name;
    const query = new URLSearchParams({ q: `${track.artists[0].name} ${title}`, limit: '10' });
    const res = await fetch(`https://api.deezer.com/search?${query}`, { signal: AbortSignal.timeout(3000) });
    const { data = [] } = (await res.json()) as { data?: { title: string; preview: string; artist: { name: string } }[] };
    url = data.find(
      (r) => r.preview && plain(r.artist.name) === plain(track.artists[0].name) && plain(r.title).startsWith(plain(title)),
    )?.preview;
  } catch {
    // The page tries iTunes when there's no preview here.
  }
  lastPreview = { trackId: track.id, url, until: Date.now() + 5 * 60 * 1000 };
  return url;
}

async function getSong() {
  if (Date.now() < blockedUntil) return null;
  const now = await player<Playing>('currently-playing');
  // Ads and podcasts come back without a track.
  let track = now?.item?.type === 'track' ? now.item : undefined;
  const isPlaying = !!track && !!now?.is_playing;
  track ??= (await player<Recent>('recently-played?limit=1'))?.items?.[0]?.track;
  if (!track) return null;

  const start = isPlaying ? Date.now() - (now?.progress_ms ?? 0) : undefined;
  return {
    isPlaying,
    song: track.name,
    artist: track.artists.map((a) => a.name).join('; '),
    trackId: track.id,
    albumArt: track.album.images[0]?.url,
    preview: await findPreview(track),
    start,
    end: start && start + track.duration_ms,
  };
}

export async function GET() {
  const song = await getSong().catch((error: Error) => {
    console.error(error.message);
    return null;
  });
  // Shared by every visitor for 30 seconds. Failures are a 200 too, because Vercel doesn't cache errors.
  return Response.json(song, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30' } });
}
