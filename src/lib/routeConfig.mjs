export const redirects = [
  {
    "source": "/guides/raspberry-pi-4-zebra-node",
    "destination": "/guides/raspberry-pi-4-full-node",
    "permanent": false
  },
  {
    "source": "/:locale/guides/raspberry-pi-4-zebra-node",
    "destination": "/:locale/guides/raspberry-pi-4-full-node",
    "permanent": false
  },
  {
    "source": "/guides/free2z-livestreaming",
    "destination": "/guides/free2z-live",
    "permanent": true
  },
  {
    "source": "/:locale/guides/free2z-livestreaming",
    "destination": "/:locale/guides/free2z-live",
    "permanent": true
  },
  {
    "source": "/using-zcash/centralizedswaps",
    "destination": "/using-zcash/centralized-swaps",
    "permanent": true
  },
  {
    "source": "/:locale/using-zcash/centralizedswaps",
    "destination": "/:locale/using-zcash/centralized-swaps",
    "permanent": true
  },
  {
    "source": "/zcash-social-media",
    "destination": "/zero-to-zero-knowledge",
    "permanent": true
  },
  {
    "source": "/zcash-social-media/:path*",
    "destination": "/zero-to-zero-knowledge/:path*",
    "permanent": true
  },
  {
    "source": "/:locale/zcash-social-media",
    "destination": "/:locale/zero-to-zero-knowledge",
    "permanent": true
  },
  {
    "source": "/:locale/zcash-social-media/:path*",
    "destination": "/:locale/zero-to-zero-knowledge/:path*",
    "permanent": true
  },
  {
    "source": "/protocol-parameters",
    "destination": "https://namada.zechub.wiki",
    "permanent": false
  },
  {
    "source": "/:locale/protocol-parameters",
    "destination": "https://namada.zechub.wiki",
    "permanent": false
  }
];

export const rewrites = [
  {
    "source": "/start-here/network-upgrades",
    "destination": "/zcash-evolution"
  },
  {
    "source": "/rss.xml",
    "destination": "/en/rss.xml"
  },
  {
    "source": "/:path(.*)\\.md",
    "destination": "/api/content-md"
  }
];
