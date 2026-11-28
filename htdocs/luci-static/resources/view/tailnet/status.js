'use strict';
'require view';
'require rpc';
'require ui';
'require poll';

// The Tailscale page: everything the dashboard tile has no room for
// (the peers, the health warnings, the login link) and the controls.
// It talks to the vantage-tailnet service only (ubus object `tailnet`).

const callGet = rpc.declare({ object: 'tailnet', method: 'get' });
const callUp = rpc.declare({ object: 'tailnet', method: 'up' });
const callDown = rpc.declare({ object: 'tailnet', method: 'down' });
const callSet = rpc.declare({
	object: 'tailnet', method: 'set',
	params: [ 'acceptDns', 'acceptRoutes', 'advertiseExitNode', 'advertiseRoutes',
		'exitNode', 'exitNodeAllowLan', 'shieldsUp', 'hostname' ]
});

function bytes(n) {
	return (n > 0) ? '%1024.2mB'.format(n) : '-';
}

function row(label, value) {
	return E('tr', { 'class': 'tr' }, [
		E('td', { 'class': 'td left', 'width': '33%' }, label),
		E('td', { 'class': 'td left' }, value)
	]);
}

return view.extend({
	load: function() {
		return callGet().catch(() => null);
	},

	result: function(r) {
		if (r && r.ok === false)
			ui.addNotification(null, E('p', _('Tailscale: %s').format(r.error || _('failed'))), 'danger');
		return callGet().then((d) => this.update(d));
	},

	act: function(fn, btn) {
		btn.disabled = true;
		return fn().then((r) => this.result(r))
			.catch((e) => ui.addNotification(null, E('p', e.message), 'danger'))
			.finally(() => { btn.disabled = false; });
	},

	renderStatus: function(d) {
		if (!d || !d.ok)
			return E('p', { 'class': 'alert-message warning' },
				_('tailscaled does not answer: %s').format(d ? d.error : _('the vantage-tailnet service is not running')));

		const rows = [
			row(_('State'), d.state),
			row(_('Tailnet'), d.tailnet || '-'),
			row(_('MagicDNS name'), d.dnsName || '-'),
			row(_('IPv4'), d.ip4 || '-'),
			row(_('IPv6'), d.ip6 || '-'),
			row(_('Home DERP region'), d.relay || '-'),
			row(_('Advertised routes'), d.prefs.advertiseRoutes || _('None')),
			row(_('Offers exit node'), d.prefs.advertiseExitNode ? _('Yes') : _('No')),
			row(_('Version'), d.version || '-')
		];

		const out = [ E('table', { 'class': 'table' }, rows) ];

		if (d.authURL)
			out.push(E('p', { 'class': 'alert-message notice' }, [
				_('Log in to finish: '),
				E('a', { 'href': d.authURL, 'target': '_blank', 'rel': 'noopener noreferrer' }, d.authURL)
			]));

		(d.health || []).forEach((h) =>
			out.push(E('p', { 'class': 'alert-message warning' }, h)));

		return E('div', out);
	},

	renderPeers: function(d) {
		const t = E('table', { 'class': 'table' }, [
			E('tr', { 'class': 'tr table-titles' }, [
				E('th', { 'class': 'th' }, _('Name')),
				E('th', { 'class': 'th' }, _('Address')),
				E('th', { 'class': 'th' }, _('OS')),
				E('th', { 'class': 'th' }, _('Status')),
				E('th', { 'class': 'th' }, _('Connection')),
				E('th', { 'class': 'th' }, _('Received')),
				E('th', { 'class': 'th' }, _('Sent'))
			])
		]);

		((d && d.peers) || []).forEach((p) => {
			let st = p.online ? (p.active ? _('Active') : _('Online')) : _('Offline');
			if (p.exitNode)
				st += ', ' + _('exit node in use');
			else if (p.exitNodeOption)
				st += ', ' + _('offers exit node');

			t.appendChild(E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td', 'title': p.dnsName }, p.name),
				E('td', { 'class': 'td' }, p.ip),
				E('td', { 'class': 'td' }, p.os),
				E('td', { 'class': 'td' }, st),
				E('td', { 'class': 'td' }, p.curAddr ? _('direct %s').format(p.curAddr) : (p.relay ? _('relay %s').format(p.relay) : '-')),
				E('td', { 'class': 'td' }, bytes(p.rxBytes)),
				E('td', { 'class': 'td' }, bytes(p.txBytes))
			]));
		});

		if (!d || !d.peers || !d.peers.length)
			t.appendChild(E('tr', { 'class': 'tr placeholder' }, E('td', { 'class': 'td' }, _('No peers'))));

		return t;
	},

	renderForm: function(d) {
		const p = (d && d.prefs) || {};
		const check = (id, on, label) => E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title', 'for': id }, label),
			E('div', { 'class': 'cbi-value-field' },
				E('input', { 'type': 'checkbox', 'id': id, 'checked': on ? '' : null }))
		]);
		const text = (id, value, label, hint) => E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title', 'for': id }, label),
			E('div', { 'class': 'cbi-value-field' }, [
				E('input', { 'type': 'text', 'class': 'cbi-input-text', 'id': id, 'value': value || '', 'placeholder': hint || '' })
			])
		]);

		const exits = [ E('option', { 'value': '' }, _('None')) ];
		((d && d.peers) || []).filter((x) => x.exitNodeOption).forEach((x) =>
			exits.push(E('option', { 'value': x.id, 'selected': (x.id == p.exitNode) ? '' : null }, x.name)));

		return E('div', { 'class': 'cbi-section-node' }, [
			check('ts-dns', p.acceptDns, _('Accept DNS')),
			check('ts-routes', p.acceptRoutes, _('Accept routes')),
			check('ts-exit', p.advertiseExitNode, _('Offer as exit node')),
			text('ts-adv', p.advertiseRoutes, _('Advertised routes'), '192.168.1.0/24,…'),
			E('div', { 'class': 'cbi-value' }, [
				E('label', { 'class': 'cbi-value-title', 'for': 'ts-use' }, _('Use exit node')),
				E('div', { 'class': 'cbi-value-field' }, E('select', { 'id': 'ts-use', 'class': 'cbi-input-select' }, exits))
			]),
			check('ts-lan', p.exitNodeAllowLan, _('LAN access through the exit node')),
			check('ts-shields', p.shieldsUp, _('Shields up')),
			text('ts-host', p.hostname, _('Hostname'), _('the system hostname'))
		]);
	},

	save: function(btn) {
		const v = (id) => document.getElementById(id);
		return this.act(() => callSet(
			v('ts-dns').checked, v('ts-routes').checked, v('ts-exit').checked,
			v('ts-adv').value, v('ts-use').value, v('ts-lan').checked,
			v('ts-shields').checked, v('ts-host').value.trim()), btn);
	},

	update: function(d) {
		const s = document.getElementById('ts-status'), pr = document.getElementById('ts-peers');
		if (s) s.replaceChildren(this.renderStatus(d));
		if (pr) pr.replaceChildren(this.renderPeers(d));
		const up = document.getElementById('ts-up'), down = document.getElementById('ts-down');
		if (up && d) up.disabled = !d.ok || d.state == 'Running';
		if (down && d) down.disabled = !d.ok || d.state == 'Stopped';
	},

	render: function(d) {
		const btnUp = E('button', { 'id': 'ts-up', 'class': 'btn cbi-button cbi-button-apply' }, _('Up'));
		const btnDown = E('button', { 'id': 'ts-down', 'class': 'btn cbi-button cbi-button-reset' }, _('Down'));
		const btnSave = E('button', { 'class': 'btn cbi-button cbi-button-save' }, _('Save'));
		btnUp.addEventListener('click', () => this.act(callUp, btnUp));
		btnDown.addEventListener('click', () => this.act(callDown, btnDown));
		btnSave.addEventListener('click', () => this.save(btnSave));

		const page = E('div', { 'class': 'cbi-map' }, [
			E('h2', _('Tailscale')),
			E('div', { 'class': 'cbi-map-descr' }, _('The router\'s tailnet, read from tailscaled. The Vantage dashboard shows a summary as a tile.')),
			E('div', { 'class': 'cbi-section' }, [
				E('div', { 'id': 'ts-status' }, this.renderStatus(d)),
				E('div', { 'class': 'right' }, [ btnUp, ' ', btnDown ])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', _('Peers')),
				E('div', { 'id': 'ts-peers' }, this.renderPeers(d))
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', _('Settings')),
				this.renderForm(d),
				E('div', { 'class': 'right' }, btnSave)
			])
		]);

		poll.add(() => callGet().then((x) => this.update(x)), 10);
		requestAnimationFrame(() => this.update(d));
		return page;
	},

	handleSave: null,
	handleSaveApply: null,
	handleReset: null
});
