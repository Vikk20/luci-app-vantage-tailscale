# luci-app-vantage-tailscale

A Tailscale tile for the [Vantage](https://github.com/anothaDev/luci-theme-vantage)
dashboard, plus a Tailscale page in LuCI with the peers and the controls.
It is built as a [provider tile](https://github.com/anothaDev/luci-theme-vantage/blob/main/docs/TILES.md)
(see [#174](https://github.com/anothaDev/luci-theme-vantage/issues/174)).

**Experimental.** The provider tile contract can still change, so this package may need updating when Vantage does.

## What it shows

**The dashboard tile** (`tailnet`) lists the devices themselves, not only a count (8 items at most, which is the most a tile can show):

| Item | From |
|---|---|
| State | `BackendState` (Running, Stopped, NeedsLogin …) |
| Address | the router's tailnet IPv4 |
| Exit node | `Using <peer>`, `Offered` or `Off` |
| one item per peer | its host name and tailnet IPv4; green when online, grey when offline (active and online peers first) |
| More peers | `+n (m online)` when the peers don't fit |

Health warnings show as the tile's note.
The dot is green when Tailscale is running without warnings, amber when there are warnings or a login is needed, and grey when it is stopped. The tile links to the page.

**The page** (VPN → Tailscale) shows:

- the state, tailnet, MagicDNS name, IPv4 and IPv6, DERP region, version
- the login link when a login is needed, and the health warnings
- the peers: name, address, OS, online / active, direct or relayed, traffic
- **Up** and **Down**
- the settings: accept DNS, accept routes, offer as exit node, advertised routes, use exit node (chosen from the peers that offer one), LAN access through the exit node, shields up, hostname

## How it works

```
tailscaled ──LocalAPI (unix socket)──▶ vantage-tailnet (ucode, procd)
                                          │  keeps the state in memory,
                                          │  refreshes every 10 s
                                          ├─ ubus vantage.tile.tailnet status ─▶ dashboard tile
                                          └─ ubus tailnet get / up / down / set ─▶ LuCI page
```

- No rpcd plugin. rpcd only checks the ACLs and forwards the call, and `status` is answered from memory.
- No program is started. Both reads and writes go to tailscaled's LocalAPI (`/localapi/v0/status`, `/localapi/v0/prefs`, `PATCH /localapi/v0/prefs`, `login-interactive`).
- There are two ACL groups:
  - `vantage-tile-tailnet` grants only `vantage.tile.tailnet` `status` (read). This is what the dashboard needs.
  - `luci-app-vantage-tailscale` grants `tailnet` `get` (read) and `up` / `down` / `set` (write). This is for the page.
- The service validates the inputs to `set`: routes must be CIDRs, the exit node must be a peer that offers one, and the hostname may contain only `[A-Za-z0-9-]`.

## Install

The package needs `luci-app-vantage` ≥ 1.2.0, `tailscale`, `ucode-mod-ubus`, `ucode-mod-uloop` and `ucode-mod-socket`.

To build it in an OpenWrt tree with the LuCI feed:

```sh
git clone https://github.com/Vikk20/luci-app-vantage-tailscale package/luci-app-vantage-tailscale
make package/luci-app-vantage-tailscale/compile
```

Installing the package enables and starts the `vantage-tailnet` service and reloads rpcd. Open or reload the dashboard after that to see the tile.

## Checking the tile on a router

```sh
ubus call vantage.tile.tailnet status
ubus call tailnet get
```

## Feedback on the 8-item contract

Eight items are enough for a summary. The peer list does not fit, so it lives on the page. A peer list would need a list or row item type in the contract.

## License

GPL-3.0-or-later.
