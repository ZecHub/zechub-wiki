<a href="https://github.com/zechub/zechub/edit/main/site/Privacy_Tools/Tor_and_I2P.md" target="_blank">
  <img src="https://img.shields.io/badge/Edit-blue" alt="Edit Page"/>
</a>



# Tor and I2P

Tor and I2P are two networks that hide where your traffic comes from. This page explains how they differ, how to route a Zcash wallet through Tor, and what is not possible today for Zcash nodes.

> **Short answer.** Tor is the practical choice for anonymising a wallet connection or browsing. No current Zcash node speaks I2P. Running a node over Tor is not supported right now: zcashd reached end of support on 18 July 2026, and Zebra's Tor feature is still disabled upstream. Tor hides *where you are*, not *what you do on-chain*, so transparent transactions stay public.

## Tor and I2P compared

| | Tor | I2P |
| --- | --- | --- |
| What it is | A network that routes your traffic through three relays | A fully encrypted peer-to-peer overlay network |
| Reaches the normal web | Yes, and onion services | No, it is built for services inside I2P (email, chat, torrents) |
| Zcash support | Wallets can connect through it; see below | No current Zcash node supports it |
| Best used for | Anonymising wallet connections and browsing | Reaching sites and services without revealing your address |

For a detailed comparison see the [I2P project's comparison with Tor](https://geti2p.net/en/comparison/tor), and the [Privacy Guides page on Tor](https://www.privacyguides.org/en/tor/).

## Tor

[Tor](https://www.torproject.org/) is a proxy network. Applications connect through it, and their traffic is routed through the Tor network, which hides the user's IP address from the sites and servers they talk to.

### Route a mobile wallet through Tor with Orbot

Orbot is a no-cost virtual private network (VPN) designed for smartphones that directs traffic from all applications on your device through the Tor network.

Follow these instructions to route a Zcash wallet through Tor. Note that YWallet, which earlier versions of this guide used, is no longer maintained and will not follow the network after Ironwood, so pick a maintained wallet from the [Wallets](/using-zcash/wallets) page.

<PointList>

<PointItem n="1" title="Install Orbot">

Download and install*Orbot* from the app store.

</PointItem>

<PointItem n="2" title="Open Tor Enabled Apps">

After installation, a greetings message will appear. Continue to the *Orbot* home page and click on *'Tor Enabled Apps'.*

</PointItem>

<PointItem n="3" title="Select your wallet">

This will prompt a page on the screen showing the Tor-compatible applications. Find your Zcash wallet in the list and make sure it is selected.

</PointItem>

<PointItem n="4" title="Approve the VPN request">

A connection request to set up a VPN will appear, which will allow *Orbot* to monitor the network traffic. *Orbot* will Initialise once this permission has been approved.

</PointItem>

<PointItem n="5" title="Check the connection">

Check the taskbar or the Orbot homepage to verify that Tor is running, this is confirmed when you see 'Connected to the Tor network'.

</PointItem>

</PointList>

*Note: If Tor is blocked by your mobile network, you may use a Bridge Server as an alternative way to connect.*

### Install Tor on a computer

* Tor browser can be downloaded from the official website, you can access the link [here](https://download.torproject.org/).

 The most convenient way for installing Tor is through the Tor Browser Bundle. If you prefer headless installations, you may opt to install the Tor daemon separately. 

*Note: By default, the Tor Browser bundle exposes a SOCKS listener on tcp/9150 and the Tor daemon exposes the SOCKS listener on tcp/9050.*

* Refer to the installation [instructions](https://support.torproject.org/little-t-tor/getting-started/installing/) specific to your operating system as provided by the Tor Project.

## I2P

The [Invisible Internet Project](https://geti2p.net/en/about/intro) hides the contents, the source and the destination of messages from observers.

### Install I2P

There are two implementations. The original [Java I2P](https://geti2p.net/en/download) runs on Windows, macOS, Linux and Android. [i2pd](https://i2pd.website/), written in C++, is lighter and is the usual choice on a server or a low-powered machine.

Once it is running, I2P exposes a local console on `127.0.0.1:7657` and proxies on `127.0.0.1:4444` (HTTP) and `127.0.0.1:4447` (SOCKS). Expect it to take several minutes on first start: I2P has to build tunnels through the network before anything works, and it gets faster the longer it stays online.

### I2P and Zcash

Be aware that **no current Zcash node speaks I2P natively.** Zebra has no I2P support, and neither did zcashd. If you see a guide claiming to run a Zcash node over I2P, it is describing something the software does not do.

What I2P is genuinely useful for here is everything around the wallet: reaching a site, a forum or a service without revealing your address. For anonymising the wallet connection itself, Tor is the practical option today, and the sections below cover it.

## Run a node over Tor

This is the part that has changed most, and the honest answer is that it is currently harder than it was.

**zcashd is gone.** It reached end of support and halted on 18 July 2026 at block 3,417,100. It will not restart, its download page returns a 404, and the apt repository is no longer served. Any instruction telling you to run `zcashd -proxy=127.0.0.1:9050` no longer applies to anything.

**Zebra cannot do it yet either.** Zebra is the maintained node, and its network crate does contain isolated-connection code for Tor, but the feature is commented out in `zebra-network/Cargo.toml`:

```
# tor = ["arti-client", "tor-rtcompat"]
```

The crate documentation says the same thing plainly: *"Tor connections are currently disabled until `arti-client`'s dependency `x25519-dalek v1.2.0` is updated."* The `connect_isolated_tor` function is commented out along with it. So there is no supported way to run a Zcash node over Tor today.

If you need node-level anonymity now, the workable approach is to put the whole machine behind Tor or a VPN at the operating-system level rather than configuring the node itself. That protects your network location without relying on node features that are not built.

## What you can still do today

- **Route your wallet through Tor** with Orbot on mobile, as described above. This is the practical option for most people, and it hides your IP from the lightwalletd server your wallet talks to
- **Use Tor Browser** for block explorers, forums and anything else where you would rather not be linked by address
- **Remember what Tor does not hide.** It anonymises your network location, not your on-chain activity. Sending from a transparent address is still public, and value crossing between shielded pools still publishes the amount. See [Shielded Pools](/using-zcash/shielded-pools) for what stays visible

## Related pages

- [VPN and DVPN](/privacy-tools/vpn-and-dvpn): VPN alternatives and how they compare
- [Web Browsers](/privacy-tools/web-browsers): browser hardening for everyday privacy
- [Arti](/privacy-tools/arti-tor): the Tor Project's Rust client
- [Secure Messengers](/privacy-tools/secure-messengers): private communication tools
- [What a Block Explorer Can See](/zcash-tech/what-a-block-explorer-can-see): what network-level privacy does and does not protect
- [Shielded Pools](/using-zcash/shielded-pools): what stays visible on-chain even with network-layer anonymity
