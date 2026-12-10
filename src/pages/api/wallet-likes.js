// pages/api/wallet-likes.js
import { Pool } from 'pg';
import crypto from 'crypto';
import { getKnownWalletTitles, MAX_WALLET_TITLE_LENGTH } from '../../lib/walletTitles';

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
  // eslint-disable-next-line no-control-regex
  !/[\u0000-\u001F\u007F]/.test(title);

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
  if (req.method === "POST") {
    const { title, delta } = req.body;
    if (!isValidTitle(title) || (delta !== 0 && delta !== 1 && delta !== -1)) {
      return res.status(400).json({ message: "Invalid request body" });
    }

    // Only the wallets listed on /wallets can be voted for (see
    // src/lib/walletTitles.ts). Checked before any database work, so an
    // arbitrary title can no longer add rows. The tally read (delta 0, sent
    // with title "") skips this and is filtered below instead.
    let knownTitles = null;
    if (delta !== 0) {
      if (title.length === 0 || title.length > MAX_WALLET_TITLE_LENGTH) {
        return res.status(400).json({ message: "Unknown wallet" });
      }
      knownTitles = await getKnownWalletTitles();
      if (!knownTitles) {
        return res.status(503).json({ message: "Voting is temporarily unavailable" });
      }
      if (!knownTitles.has(title)) {
        return res.status(400).json({ message: "Unknown wallet" });
      }
    }

    let ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    // Handle localhost IPv6 address
    if (ip === "::1") {
      ip = "127.0.0.1";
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
    const salt = process.env.WALLET_LIKES_SALT || "";
    const ipTitleKey = salt ? `${salt}:${ip}_${title}` : `${ip}_${title}`;
    const hashedIpTitleKey = hashSHA1(ipTitleKey);

    // Without a database (e.g. local development) ratings are simply unavailable:
    // reads return an empty list and votes get a clear message, instead of a 500.
    const unavailable = () =>
      delta === 0
        ? res.status(200).json({})
        : res.status(503).json({ message: "Ratings are temporarily unavailable." });

    if (!process.env.POSTGRES_URL) {
      return unavailable();
    }

    const pool = getPool();

    // Read path: no transaction needed, so use the pool directly.
    // Filter to titles that currently exist on /wallets (from #1220).
    if (delta === 0) {
      try {
        const resLikes = await pool.query('SELECT title, likes FROM wallet_likes');
        // Rows stored before the allow-list existed (probe titles, "", a
        // 200-char string) stay in the table but are no longer sent to every
        // visitor. If the list can't be read, return the tally unfiltered as before.
        const listed = await getKnownWalletTitles();
        const likesData = resLikes.rows.reduce((acc, row) => {
          if (listed && !listed.has(row.title)) return acc;
          acc[row.title] = row.likes;
          return acc;
        }, {});
        return res.status(200).json(likesData);
      } catch (error) {
        console.error('Error reading likes:', error);
        return unavailable();
      }
    }

    // Vote path: reject titles that are not currently listed on /wallets.
    const listed = await getKnownWalletTitles();
    if (!listed) {
      return res.status(503).json({ message: "Ratings are temporarily unavailable." });
    }
    if (!listed.has(title)) {
      return res.status(400).json({ message: "Unknown wallet" });
    }

    // Vote path: hold one pooled client for the serialized transaction.
    let client;
    try {
      client = await pool.connect();
    } catch (error) {
      console.error('Error connecting to the ratings database:', error);
      return unavailable();
    }

    try {
    // Read path: no transaction needed, so use the pool directly.
    // Filter to titles that currently exist on /wallets.
    if (delta === 0) {
      try {
        const resLikes = await pool.query('SELECT title, likes FROM wallet_likes');
        // Rows stored before the allow-list existed (probe titles, "", a
        // 200-char string) stay in the table but are no longer sent to every
        // visitor. If the list can't be read, return the tally unfiltered as before.
        const listed = await getKnownWalletTitles();
        const likesData = resLikes.rows.reduce((acc, row) => {
          if (listed && !listed.has(row.title)) return acc;
          acc[row.title] = row.likes;
          return acc;
        }, {});
        return res.status(200).json(likesData);
      } catch (error) {
        console.error('Error reading likes:', error);
        return unavailable();
      }
    } else {
        const today = new Date().toISOString().split('T')[0];

        await client.query('BEGIN');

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

        if (resIp.rows[0].exists) {
          await client.query('ROLLBACK');
          return res.status(429).json({ message: "You reviewed this in the past." });
        }

        // Check the vote limit
        const resLimit = await client.query('SELECT votes FROM wallet_likes_limits WHERE title = $1 AND day = $2', [title, today]);

        let currentVotes = 0;
        if (resLimit.rows.length > 0) {
          currentVotes = resLimit.rows[0].votes;
        }

        if (currentVotes >= dailyLimit4WalletVotes) {
          await client.query('ROLLBACK');
          return res.status(429).json({ message: "" });
        }

        // Update the votes limit table
        if (resLimit.rows.length === 0) {
          await client.query('INSERT INTO wallet_likes_limits (title, day, votes) VALUES ($1, $2, $3)', [title, today, 1]);
        } else {
          await client.query('UPDATE wallet_likes_limits SET votes = votes + 1 WHERE title = $1 AND day = $2', [title, today]);
        }

        // Update the likes count
        const resLikes = await client.query('SELECT likes FROM wallet_likes WHERE title = $1', [title]);
        let newLikes;
        
        if (delta > 0)
          newLikes = 1;
        else
          newLikes = -1;

        if (resLikes.rows.length === 0) {
          await client.query('INSERT INTO wallet_likes (title, likes) VALUES ($1, $2)', [title, newLikes]);
        } else {
          newLikes = resLikes.rows[0].likes + newLikes;
          await client.query('UPDATE wallet_likes SET likes = $1 WHERE title = $2', [newLikes, title]);
        }

        await client.query('INSERT INTO wallet_likes_proofs (hash) VALUES ($1)', [hashedIpTitleKey]);

        await client.query('COMMIT');

        return res.status(200).json({ message: "Like updated successfully", likes: newLikes });
      }
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Error rolling back:', rollbackError);
      }
      console.error('Error updating likes:', error);
      return res.status(500).json({ message: "Internal server error" });
    } finally {
      client.release();
    }
  } else {
    res.setHeader('Allow', ['POST']);
    res.status(405).json({ message: `Method ${req.method} not allowed` });
  }
}
