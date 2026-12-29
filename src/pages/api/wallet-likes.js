// pages/api/wallet-likes.js
import { Pool } from 'pg';
import crypto from 'crypto';
import net from 'net';
import { getKnownWalletTitles } from '../../lib/walletTitles';

// Valid payloads are tiny JSON objects ({ title, delta }, < 100 bytes). Cap
// body buffering at the Pages Router layer instead of the 1 MB default.
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '4kb',
    },
  },
};

const dailyLimit4WalletVotes = 5;

// Upper bound on a wallet title. Real wallet names are short; anything longer is
// junk and would otherwise be inserted verbatim into three tables.
const MAX_TITLE_LENGTH = 64;

// A title is accepted only when it is a short, single-line, control-char-free
// string. This bounds the size of inserted rows and blocks log/term injection.
const isValidTitle = (title) =>
  typeof title === 'string' &&
  title.length >= 1 &&
  title.length <= MAX_TITLE_LENGTH &&
  !/[\u0000-\u001F\u007F]/.test(title);

// Number of trusted reverse-proxy hops in front of this route (default: 1, e.g.
// Vercel edge or a single reverse proxy). Set TRUSTED_PROXY_HOPS=0 when exposed
// directly with no proxy so forwarded headers are ignored.
function getTrustedProxyHops() {
  const raw = process.env.TRUSTED_PROXY_HOPS;
  if (raw === undefined || raw.trim() === '') return 1;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return 1;
  return Number.parseInt(trimmed, 10);
}

// Canonicalize and validate a single IP literal (IPv4 or IPv6), stripping
// optional ports, IPv6 brackets, zone indices, and ::ffff: IPv4-mapped prefixes.
// Returns null for non-IP strings so spoofed/garbage header values cannot mask
// fallback sources or hash as fake identities.
function normalizeIp(raw) {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim();
  if (!candidate) return null;

  if (candidate.startsWith('[')) {
    const closeIdx = candidate.indexOf(']');
    if (closeIdx === -1) return null;
    const portPart = candidate.slice(closeIdx + 1);
    if (portPart) {
      if (!/^:\d{1,5}$/.test(portPart) || Number(portPart.slice(1)) > 65535) {
        return null;
      }
    }
    candidate = candidate.slice(1, closeIdx);
  } else {
    const firstColon = candidate.indexOf(':');
    if (firstColon !== -1 && candidate.indexOf(':', firstColon + 1) === -1) {
      const portPart = candidate.slice(firstColon + 1);
      if (!/^\d{1,5}$/.test(portPart) || Number(portPart) > 65535) {
        return null;
      }
      candidate = candidate.slice(0, firstColon);
    }
  }

  const zoneIdx = candidate.indexOf('%');
  if (zoneIdx !== -1) {
    candidate = candidate.slice(0, zoneIdx);
  }

  candidate = candidate.toLowerCase();

  if (candidate.startsWith('::ffff:')) {
    const mapped = candidate.slice(7);
    if (net.isIP(mapped) === 4) {
      candidate = mapped;
    }
  }

  // Handle localhost IPv6 address (preserve existing canonicalization).
  if (candidate === '::1') {
    candidate = '127.0.0.1';
  }

  return net.isIP(candidate) !== 0 ? candidate : null;
}

// Parse a comma-separated forwarded header (or string[] header array) and pick
// the entry added by our trusted proxy (trustedHops from the right) rather than
// caller-controlled leftmost entries or the raw unsplit string.
function extractForwardedIp(headerValue, trustedHops) {
  if (headerValue === undefined || headerValue === null) return null;
  const rawList = Array.isArray(headerValue) ? headerValue : [headerValue];
  const entries = [];
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    for (const part of item.split(',')) {
      const trimmed = part.trim();
      if (trimmed) entries.push(trimmed);
    }
  }
  if (entries.length === 0) return null;
  const index = Math.max(0, entries.length - trustedHops);
  return normalizeIp(entries[index]);
}

function getClientIp(req) {
  const headers =
    req && typeof req.headers === 'object' && req.headers !== null
      ? req.headers
      : {};
  const trustedHops = getTrustedProxyHops();

  // On Vercel, x-vercel-forwarded-for is populated by the edge network and
  // cannot be spoofed by external callers. Outside Vercel, ignore it so an
  // untrusted caller cannot forge it to bypass proxy-appended headers.
  if (process.env.VERCEL && trustedHops > 0) {
    const vercelIp = extractForwardedIp(headers['x-vercel-forwarded-for'], 1);
    if (vercelIp) return vercelIp;
  }

  if (trustedHops > 0) {
    const forwardedIp = extractForwardedIp(headers['x-forwarded-for'], trustedHops);
    if (forwardedIp) return forwardedIp;

    const realIp = extractForwardedIp(headers['x-real-ip'], 1);
    if (realIp) return realIp;
  }

  const remoteAddress =
    req?.socket?.remoteAddress || req?.connection?.remoteAddress;
  return normalizeIp(remoteAddress);
}

// A single shared connection pool, created lazily and reused across invocations
// (including warm serverless instances). The previous code opened a brand-new
// client per request with no pool, so a burst of requests could exhaust the
// database's connection slots and take ratings down site-wide.
let pool;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.POSTGRES_URL,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
    });
    // Without a handler an unexpected idle-client error crashes the process.
    pool.on('error', (err) => console.error('[wallet-likes] idle pool client error:', err));
  }
  return pool;
}

// Function to hash text using SHA-1
const hashSHA1 = (text) => {
  return crypto.createHash('sha1').update(text).digest('hex');
};

// Class id keeps wallet-likes locks out of the database-wide bigint namespace.
const LOCK_CLASS = 0x5aec1115;

// Signed int4 key for one wallet title. pg_advisory_xact_lock(int, int) takes both.
const titleLockKey = (title) =>
  BigInt.asIntN(
    32,
    BigInt('0x' + crypto.createHash('sha256').update(`wallet_likes:${title}`).digest('hex').slice(0, 8)),
  ).toString();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: `Method ${req.method} not allowed` });
  }

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ message: 'Invalid request body' });
  }

  const { title, delta } = req.body;

  // Tally reads (delta === 0) are called by the frontend with title: "".
  // Votes require a valid title and a delta of ±1.
  const isTally = delta === 0;
  if (!isTally && (!isValidTitle(title) || (delta !== 1 && delta !== -1))) {
    return res.status(400).json({ message: 'Invalid request body' });
  }

  // Only vote writes need a verified client IP for deduplication; tally reads
  // never touch wallet_likes_proofs and must still succeed without IP headers.
  let hashedIpTitleKey = null;
  if (!isTally) {
    const ip = getClientIp(req);
    if (!ip) {
      return res.status(400).json({ message: 'Unable to determine client IP' });
    }

    // Salt the IP hash with a server-only secret. Without a salt an unsalted
    // sha1(ip) is trivially brute-forceable (the IPv4 space is tiny), which would
    // make the stored value reversible to a visitor's IP. Set WALLET_LIKES_SALT
    // in the deploy env; if unset this falls back to the prior unsalted behaviour
    // (dedup still works, but the /privacy "not tied to your identity" claim then
    // holds only once the salt is configured).
    // When a salt is configured, prefix it; when it isn't, the key is byte-for-byte
    // identical to the previous scheme, so existing dedup proofs stay valid (no
    // accidental one-free-revote reset on deploy).
    const salt = process.env.WALLET_LIKES_SALT || '';
    const ipTitleKey = salt ? `${salt}:${ip}_${title}` : `${ip}_${title}`;
    hashedIpTitleKey = hashSHA1(ipTitleKey);
  }

  // Without a database (e.g. local development) ratings are simply unavailable:
  // reads return an empty list and votes get a clear message, instead of a 500.
  const unavailable = () =>
    isTally
      ? res.status(200).json({})
      : res.status(503).json({ message: 'Ratings are temporarily unavailable.' });

  if (!process.env.POSTGRES_URL || !process.env.POSTGRES_URL.trim()) {
    return unavailable();
  }

  // Vote path: reject titles that are not currently listed on /wallets
  // before opening any database connection.
  if (!isTally) {
    const listed = await getKnownWalletTitles();
    if (!listed) {
      return res.status(503).json({ message: 'Ratings are temporarily unavailable.' });
    }
    if (!listed.has(title)) {
      return res.status(400).json({ message: 'Unknown wallet' });
    }
  }

  const pool = getPool();

  // Read path: no transaction needed, so use the pool directly.
  // Filter to titles that currently exist on /wallets.
  if (isTally) {
    try {
      const resLikes = await pool.query('SELECT title, likes FROM wallet_likes');
      // Rows stored before the allow-list existed (probe titles, "", a
      // 200-char string) stay in the table but are no longer sent to every
      // visitor. If the list can't be read, return the tally unfiltered as before.
      const listed = await getKnownWalletTitles();
      const likesData = resLikes.rows.reduce((acc, row) => {
        if (listed && !listed.has(row.title)) return acc;
        Object.defineProperty(acc, row.title, {
          value: row.likes,
          enumerable: true,
          configurable: true,
          writable: true,
        });
        return acc;
      }, {});
      return res.status(200).json(likesData);
    } catch (error) {
      console.error('Error reading likes:', error);
      return unavailable();
    }
  }

  // Vote path: hold one pooled client for the serialized transaction.
  let client;
  try {
    client = await pool.connect();
  } catch (error) {
    console.error('Error connecting to the ratings database:', error);
    return unavailable();
  }

  let inTransaction = false;
  let destroyClient = false;

  try {
    const today = new Date().toISOString().split('T')[0];

    await client.query('BEGIN');
    inTransaction = true;

    // A stuck holder would block later same-title votes until the platform
    // killed the request. Die with this transaction; the tally read never sets it.
    await client.query("SET LOCAL lock_timeout = '2s'");

    // Every check below reads a value and then writes based on it, so two
    // concurrent votes for the same wallet could both pass: the daily cap was
    // exceeded, one reviewer counted twice, and a wallet's first likes landed
    // in separate rows. Serialize votes per title with a lock held until this
    // transaction ends; votes for different wallets still run in parallel.
    await client.query('SELECT pg_advisory_xact_lock($1::int, $2::int)', [LOCK_CLASS, titleLockKey(title)]);

    // Check if the user has already voted for this title
    const resIp = await client.query('SELECT EXISTS (SELECT 1 FROM wallet_likes_proofs WHERE hash = $1)', [hashedIpTitleKey]);

    if (resIp.rows[0]?.exists) {
      inTransaction = false;
      await client.query('ROLLBACK');
      return res.status(429).json({ message: 'You reviewed this in the past.' });
    }

    // Check the vote limit
    const resLimit = await client.query('SELECT votes FROM wallet_likes_limits WHERE title = $1 AND day = $2', [title, today]);

    let currentVotes = 0;
    if (resLimit.rows.length > 0) {
      currentVotes = Number(resLimit.rows[0].votes);
    }

    if (currentVotes >= dailyLimit4WalletVotes) {
      inTransaction = false;
      await client.query('ROLLBACK');
      return res.status(429).json({ message: '' });
    }

    // Update the votes limit table
    if (resLimit.rows.length === 0) {
      await client.query('INSERT INTO wallet_likes_limits (title, day, votes) VALUES ($1, $2, $3)', [title, today, 1]);
    } else {
      await client.query('UPDATE wallet_likes_limits SET votes = votes + 1 WHERE title = $1 AND day = $2', [title, today]);
    }

    // Update the likes count
    const resLikes = await client.query('SELECT likes FROM wallet_likes WHERE title = $1', [title]);
    let newLikes = delta > 0 ? 1 : -1;

    if (resLikes.rows.length === 0) {
      await client.query('INSERT INTO wallet_likes (title, likes) VALUES ($1, $2)', [title, newLikes]);
    } else {
      newLikes = Number(resLikes.rows[0].likes) + newLikes;
      await client.query('UPDATE wallet_likes SET likes = $1 WHERE title = $2', [newLikes, title]);
    }

    await client.query('INSERT INTO wallet_likes_proofs (hash) VALUES ($1)', [hashedIpTitleKey]);

    inTransaction = false;
    await client.query('COMMIT');

    return res.status(200).json({ message: 'Like updated successfully', likes: newLikes });
  } catch (error) {
    if (inTransaction) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        destroyClient = true;
        console.error('Error rolling back:', rollbackError);
      }
    } else {
      // BEGIN/COMMIT/ROLLBACK itself failed: evict the client from the pool so
      // a broken or mid-transaction connection cannot poison subsequent requests.
      destroyClient = true;
    }
    console.error('Error updating likes:', error);
    if (error && error.code === '55P03') {
      return res.status(503).json({ message: 'Ratings are temporarily unavailable.' });
    }
    return res.status(500).json({ message: 'Internal server error' });
  } finally {
    if (destroyClient) {
      client.release(true);
    } else {
      client.release();
    }
  }
}
