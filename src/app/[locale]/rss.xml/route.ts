import { NextResponse } from 'next/server';
import RSS from 'rss';
import fs from 'fs';
import path from 'path';
import { latestShieldedSupply } from '@/lib/chart/shieldedSupply';
import type { SupplyData } from '@/lib/chart/types';

const siteUrl = 'https://zechub.wiki';
// Spelled out one by one so the build packs all four files with this route.
const poolPaths = {
  sprout: path.join(process.cwd(), 'public/data/zcash/sprout_supply.json'),
  sapling: path.join(process.cwd(), 'public/data/zcash/sapling_supply.json'),
  orchard: path.join(process.cwd(), 'public/data/zcash/orchard_supply.json'),
  ironwood: path.join(process.cwd(), 'public/data/zcash/ironwood_supply.json'),
};

const readPool = (file: string): SupplyData[] =>
  JSON.parse(fs.readFileSync(file, 'utf8'));

export async function GET() {
  let latest: SupplyData | null = null;

  try {
    // Not shielded_supply.json: since NU8 that total has the development
    // lockbox in it.
    latest = latestShieldedSupply({
      sprout: readPool(poolPaths.sprout),
      sapling: readPool(poolPaths.sapling),
      orchard: readPool(poolPaths.orchard),
      ironwood: readPool(poolPaths.ironwood),
    });
  } catch (error) {
    console.error('Failed to read the shielded pool files:', error);
  }

  const feed = new RSS({
    title: 'ZecHub Dashboard - Shielded Supply',
    description: 'Latest Zcash shielded supply data from the official dataset',
    feed_url: `${siteUrl}/rss.xml`,
    site_url: siteUrl,
    language: 'en',
    pubDate: new Date().toUTCString(),
    ttl: 360,
    copyright: `© ${new Date().getFullYear()} ZecHub Community`,
  });

  if (latest) {
    feed.item({
      title: `Shielded Supply: ${latest.supply?.toLocaleString() || 'N/A'} ZEC`,
      description: `
        <strong>Date:</strong> ${latest.close || 'Unknown'}<br><br>
        <strong>Total Shielded Supply:</strong> ${latest.supply?.toLocaleString() || 'N/A'} ZEC<br>
        <strong>Updated:</strong> ${new Date().toLocaleString()}<br><br>
        This is the latest shielded supply figure from ZecHub's dataset.<br>
        View the full interactive dashboard for charts, history, and more metrics.
      `.trim(),
      url: `${siteUrl}/dashboard`,
      guid: `shielded-supply-${latest.close || Date.now()}`,
      date: latest.close ? new Date(latest.close) : new Date(),
    });
  } else {
    feed.item({
      title: 'ZecHub Dashboard',
      description: 'Live Zcash network analytics and visualizations.',
      url: `${siteUrl}/dashboard`,
      guid: `${siteUrl}/dashboard`,
      date: new Date(),
    });
  }

  const xml = feed.xml({ indent: true });

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}