import {
  compareNetworkUpgradeVersions,
  normalizeNetworkUpgradeVersion,
  type WalletNetworkUpgrade,
} from "./walletFilterInfo";

// Keep in sync with scripts/check-wallet-filter-info.mjs.
function splitWalletValues(value: string): string[] {
  return value
    // Preserve compound labels that use a pipe inside the label itself.
    .replace(/Linux \(x86_64\s*\|\s*aarch64\)/gi, "Linux (x86_64 / aarch64)")
    .replace(/Bitcoin Core-style\s*\|\s*JSON-RPC/gi, "Bitcoin Core-style JSON-RPC")
    .split(/\s*\|\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function parseMarkdown(md: string) {
  const cleanedMd = md
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('\n');

  const items = cleanedMd.split('---').map((section: string) => {
    const lines = section.trim().split('\n');
    let title = '';
    let url = '';
    let imageUrl = '';
    let syncSpeed = '';
    let nu7 = '';
    let nymMixnet = '';
    let sourceCode = '';
    let source = '';

    // Deprecated wallets are listed separately.
    // Stage (e.g. Beta) is shown as a badge.
    let status = '';
    let statusReason = '';
    let stage = '';

    const devices: string[] = [];
    const pools: string[] = [];
    const features: string[] = [];
    const operatingSystem: string[] = [];
    const walletSupport: string[] = [];
    const networkUpgrades: WalletNetworkUpgrade[] = [];

    lines.forEach(line => {
      if (line.startsWith('## [')) {
        const match = line.match(/^## \[(.*?)\]\((.*?)\)/);
        if (match) {
          title = match[1];
          url = match[2];
        }
      }
      else if (line.includes('![logo]')) {
        const match = line.match(/!\[logo\]\((.*?) /);
        if (match) imageUrl = match[1];
      }
      else if (line.startsWith('- Devices:')) {
        const value = line.split(': ')[1];
        if (value) devices.push(...splitWalletValues(value));
      }
      else if (line.startsWith('- Operating System:')) {
        const value = line.split(': ')[1];
        if (value) operatingSystem.push(...splitWalletValues(value));
      }
      else if (line.startsWith('- Pools:')) {
        const value = line.split(': ')[1];
        if (value) pools.push(...splitWalletValues(value));
      }
      else if (line.startsWith('- Wallet Support:')) {
        const value = line.split(': ')[1];
        if (value) walletSupport.push(...splitWalletValues(value));
      }
      else if (line.startsWith('- Features:')) {
        const value = line.split(': ')[1];
        if (value) features.push(...splitWalletValues(value));
      }
      else if (/^- NU\d+(?:\.\d+)?:/i.test(line)) {
        const match = line.match(/^- (NU\d+(?:\.\d+)?):\s*(.+)$/i);
        if (match) {
          const version = normalizeNetworkUpgradeVersion(match[1]);
          const status = match[2].trim();
          if (status) {
            const existing = networkUpgrades.findIndex(
              (upgrade) => upgrade.version === version,
            );
            if (existing === -1) networkUpgrades.push({ version, status });
            else networkUpgrades[existing] = { version, status };
            if (version === "NU7") nu7 = status;
          }
        }
      }
      else if (line.startsWith('- Nym Mixnet:')) {
        const value = line.split(': ')[1];
        if (value) nymMixnet = value.trim();
      }
      else if (line.startsWith('- Source Code:')) {
        const value = line.split(': ')[1];
        if (value) sourceCode = value.trim();
      }
      else if (line.startsWith('- Source:')) {
        const value = line.split(': ')[1];
        if (value) source = value.trim();
      }
      else if (line.startsWith('- Status:')) {
        const at = line.indexOf(': ');
        if (at > -1) {
          const [value, ...reason] = line.slice(at + 2).split(' | ');
          status = value.trim();
          statusReason = reason.join(' | ').trim();
        }
      }
      else if (line.startsWith('- Stage:')) {
        const value = line.split(': ')[1];
        if (value) stage = value.trim();
      }
      else if (line.includes('![syncspeed]')) {
        const match = line.match(/!\[syncspeed\]\((.*?) /);
        if (match) syncSpeed = match[1];
      }
    });

    return {
      title,
      url,
      imageUrl,
      devices: [...new Set(devices)],
      pools: [...new Set(pools)],
      features: [...new Set(features)],
      operatingSystem: [...new Set(operatingSystem)],
      walletSupport: [...new Set(walletSupport)],
      syncSpeed,
      nu7,
      networkUpgrades: [...networkUpgrades].sort((a, b) =>
        compareNetworkUpgradeVersions(a.version, b.version),
      ),
      nymMixnet,
      sourceCode,
      source,
      status,
      statusReason,
      stage,
    };
  });

  return items.filter(item => item.title);
}
