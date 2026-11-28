#
# A Tailscale tile for the Vantage dashboard (luci-app-vantage), as a
# provider tile (docs/TILES.md of luci-theme-vantage), and a LuCI page
# with the peers and the controls.
#
# A small service (vantage-tailnet, ucode under procd) reads tailscaled's
# LocalAPI on its own timer and keeps the state in memory. It publishes
# vantage.tile.tailnet (status, read-only, for the dashboard) and tailnet
# (get; up, down, set for the page). rpcd runs nothing of this package and
# no program is started: changes go to the LocalAPI as well.
#
# This is free software, licensed under the GNU General Public License,
# version 3 or (at your option) any later version.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-vantage-tailscale
PKG_VERSION:=0.1.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0-or-later

LUCI_TITLE:=Tailscale tile and page for the Vantage dashboard
LUCI_DESCRIPTION:=Shows the router's tailnet on the Vantage dashboard \
	(state, address, exit node, routes, DERP region, peers online) and \
	adds a Tailscale page under VPN with the peers, Up and Down, and \
	Tailscale's settings.
LUCI_DEPENDS:=+luci-app-vantage +tailscale +ucode +ucode-mod-ubus \
	+ucode-mod-uloop +ucode-mod-socket
# provider tiles came with the dashboard's 1.2.0
LUCI_EXTRA_DEPENDS:=luci-app-vantage (>=1.2.0)
LUCI_PKGARCH:=all
LUCI_URL:=https://github.com/Vikk20/luci-app-vantage-tailscale

PKG_PO_VERSION:=$(PKG_VERSION)-r$(PKG_RELEASE)

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
