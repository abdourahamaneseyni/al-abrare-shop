// Al Abrare Shop — gestion de l'atelier de couture
(() => {
  'use strict';

  // ================= Données fixes =================
  // Mesures : [clé, libellé, pour qui] — 'F' femme, 'H' homme, '' les deux
  const MESURES = [
    ['cou', 'Tour de cou', ''],
    ['epaules', 'Carrure épaules', ''],
    ['poitrine', 'Tour de poitrine', ''],
    ['sousPoitrine', 'Sous-poitrine', 'F'],
    ['hauteurPoitrine', 'Hauteur de poitrine', 'F'],
    ['ecartPoitrine', 'Écart de poitrine', 'F'],
    ['taille', 'Tour de taille', ''],
    ['ventre', 'Tour de ventre', 'H'],
    ['hanches', 'Tour de hanches', ''],
    ['longueurManche', 'Longueur manche', ''],
    ['tourBras', 'Tour de bras', ''],
    ['poignet', 'Tour de poignet', ''],
    ['longueurHaut', 'Longueur haut / chemise', ''],
    ['longueurRobe', 'Longueur robe', 'F'],
    ['longueurJupe', 'Longueur jupe / pagne', 'F'],
    ['longueurBoubou', 'Longueur boubou', ''],
    ['tourCuisse', 'Tour de cuisse', ''],
    ['longueurPantalon', 'Longueur pantalon', ''],
    ['basPantalon', 'Bas du pantalon', 'H'],
  ];
  const SEXES = { F: 'Femme', H: 'Homme' };
  const MODELES = {
    F: ['Robe', 'Robe pagne', 'Ensemble pagne', 'Jupe et haut', 'Grand boubou femme', 'Kaftan femme', 'Robe de soirée', 'Tenue de mariage', 'Camisole'],
    H: ['Grand boubou', 'Boubou trois pièces', 'Kaftan', 'Ensemble chemise et pantalon', 'Tenue traditionnelle', 'Chemise', 'Pantalon', 'Costume', 'Tenue de mariage'],
  };
  const mesuresPour = sexe => MESURES.filter(([, , g]) => !g || !sexe || g === sexe);
  const STATUTS = [
    ['en_cours', 'En cours', 'scissors'],
    ['pret', 'Prêt', 'package'],
    ['livre', 'Livré', 'circle-check'],
  ];
  const STATUT = Object.fromEntries(STATUTS.map(([k, l, i]) => [k, { label: l, icon: i }]));

  // ================= Outils =================
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const view = $('#view');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('fr-FR');
  const money = n => nf.format(Math.round(n || 0));
  const fcfa = n => `${money(n)} <small class="cur">FCFA</small>`;
  const fcfaTxt = n => `${money(n)} FCFA`;
  const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10); };
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const dateFr = (d, opt = { day: 'numeric', month: 'short' }) => d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', opt) : '—';
  const dateLong = d => dateFr(d, { weekday: 'long', day: 'numeric', month: 'long' });
  const num = v => { const n = parseFloat(String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
  const paye = c => (c.paiements || []).reduce((s, p) => s + num(p.montant), 0);
  const reste = c => Math.max(0, num(c.prix) - paye(c));
  const pct = c => num(c.prix) > 0 ? Math.min(100, Math.round(paye(c) / num(c.prix) * 100)) : 100;
  const initials = n => (n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const avClass = id => 'av' + ([...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % 6);
  const avatar = (c, lg) => `<span class="avatar ${avClass(c?.id || 'x')} ${lg ? 'lg' : ''}">${esc(initials(c?.nom))}</span>`;
  const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);

  function relDay(d) {
    if (!d) return 'Sans date';
    const n = daysBetween(today(), d);
    if (n === 0) return "Aujourd'hui";
    if (n === 1) return 'Demain';
    if (n === -1) return 'Hier';
    if (n < 0) return `Retard de ${-n} j`;
    if (n < 7) return dateFr(d, { weekday: 'long' });
    return dateFr(d);
  }
  function relPast(d) {
    if (!d) return '';
    const n = daysBetween(d, today());
    if (n <= 0) return "Aujourd'hui";
    if (n === 1) return 'Hier';
    if (n < 7) return `Il y a ${n} jours`;
    return dateFr(d);
  }
  const isLate = c => c.statut !== 'livre' && c.dateLivraison && c.dateLivraison < today();

  function toast(msg, ic = 'circle-check') {
    const t = $('#toast');
    t.innerHTML = icon(ic) + esc(msg);
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2400);
  }

  const pill = s => `<span class="pill ${s}">${STATUT[s]?.label || ''}</span>`;
  const empty = (ic, title, text, cta = '') =>
    `<div class="empty"><div class="ill">${icon(ic)}</div><b>${title}</b><p>${text}</p>${cta}</div>`;

  async function load() {
    const [clients, commandes, mouvements] = await Promise.all([DB.all('clients'), DB.all('commandes'), DB.all('mouvements')]);
    const byId = Object.fromEntries(clients.map(c => [c.id, c]));
    return { clients, commandes, mouvements, byId };
  }

  // ================= Fenêtres =================
  function sheet(html, onMount) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grip"></div>${html}</div>`;
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    const close = () => {
      if (ov.classList.contains('out')) return;
      ov.classList.add('out');
      document.body.style.overflow = '';
      setTimeout(() => ov.remove(), 200);
      document.removeEventListener('keydown', onKey);
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
    onMount?.(ov.firstElementChild, close);
    const f = ov.querySelector('[autofocus]');
    if (f) setTimeout(() => f.focus(), 250);
    return close;
  }

  function confirmBox(title, text, okLabel = 'Supprimer') {
    return new Promise(resolve => {
      let done = false;
      const close = sheet(`
        <h3>${esc(title)}</h3><p>${esc(text)}</p>
        <div class="actions">
          <button class="btn secondary" data-close>Annuler</button>
          <button class="btn danger" id="ok">${icon('trash-2')}${esc(okLabel)}</button>
        </div>`, (el, cl) => {
        $('#ok', el).addEventListener('click', () => { done = true; resolve(true); cl(); });
      });
      const obs = new MutationObserver(() => {
        if (!document.body.contains($('#ok'))) { obs.disconnect(); if (!done) resolve(false); }
      });
      obs.observe(document.body, { childList: true });
      return close;
    });
  }

  function quickAdd() {
    sheet(`
      <h3>Que voulez-vous ajouter ?</h3>
      <div class="action-list">
        <a href="#/commandes/nouvelle" data-close><span class="thumb tone-brand">${icon('scissors')}</span><span>Nouvelle commande<small>Modèle, prix, avance, livraison</small></span></a>
        <a href="#/clients/nouveau" data-close><span class="thumb tone-gold">${icon('user')}</span><span>Nouveau client<small>Coordonnées et mesures</small></span></a>
        <a href="#/commandes?f=dettes" data-close><span class="thumb tone-good">${icon('hand-coins')}</span><span>Encaisser un paiement<small>Choisir une commande impayée</small></span></a>
        <button type="button" id="qaDep"><span class="thumb tone-danger">${icon('arrow-up-right')}</span><span>Ajouter une dépense<small>Tissu, loyer, électricité…</small></span></button>
      </div>`, (el, close) => {
      $('#qaDep', el).addEventListener('click', () => {
        close();
        setTimeout(() => mouvementSheet({ type: 'depense', date: today() }, () => route()), 220);
      });
    });
  }

  function paySheet(c, after) {
    const r = reste(c);
    const presets = [...new Set([r, Math.round(r / 2 / 500) * 500, 5000, 10000].filter(v => v > 0 && v <= r))].slice(0, 4);
    sheet(`
      <h3>Encaisser un paiement</h3>
      <p>${esc(c.modele)} · reste ${fcfaTxt(r)}</p>
      <form id="pf">
        <label class="field"><span class="sr-only">Montant</span>
          <input class="amount-input" name="m" inputmode="numeric" placeholder="0" autocomplete="off" autofocus>
        </label>
        <div class="chips-q">${presets.map(v => `<button type="button" data-v="${v}">${v === r ? 'Tout : ' : ''}${money(v)}</button>`).join('')}</div>
        <div class="actions">
          <button class="btn secondary" type="button" data-close>Annuler</button>
          <button class="btn" type="submit">${icon('check')}Encaisser</button>
        </div>
      </form>`, (el, close) => {
      const inp = $('input', el);
      inp.addEventListener('input', () => {
        const v = num(inp.value);
        inp.value = v ? money(v) : '';
      });
      $$('[data-v]', el).forEach(b => b.addEventListener('click', () => { inp.value = money(+b.dataset.v); inp.focus(); }));
      $('#pf', el).addEventListener('submit', async e => {
        e.preventDefault();
        const m = num(inp.value);
        if (m <= 0) { inp.focus(); return toast('Saisissez un montant', 'triangle-alert'); }
        (c.paiements ||= []).push({ montant: m, date: today() });
        await DB.put('commandes', c);
        close();
        toast(reste(c) === 0 ? 'Commande soldée' : `${fcfaTxt(m)} encaissés`);
        after?.();
      });
    });
  }

  // ================= Graphique =================
  function monthlyChart(commandes) {
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, d, total: 0 });
    }
    const idx = Object.fromEntries(months.map((m, i) => [m.key, i]));
    commandes.forEach(c => (c.paiements || []).forEach(p => {
      const k = (p.date || '').slice(0, 7);
      if (k in idx) months[idx[k]].total += num(p.montant);
    }));
    return months;
  }

  function chartSvg(months) {
    const W = 600, H = 100, pad = 0, gap = 18;
    const max = Math.max(1, ...months.map(m => m.total));
    const bw = (W - gap * (months.length - 1)) / months.length;
    const bars = months.map((m, i) => {
      const h = m.total > 0 ? Math.max(6, (m.total / max) * (H - pad - 8)) : 3;
      const x = i * (bw + gap), y = H - pad - h, r = Math.min(6, h / 2);
      const path = `M${x},${H - pad} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H - pad} Z`;
      return `<g data-i="${i}">
        <path class="bar ${i === months.length - 1 ? 'cur' : ''}" d="${path}"/>
        <rect class="bar-hit" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H}"/>
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Encaissements des 6 derniers mois">
      <line class="base" x1="0" x2="${W}" y1="${H}" y2="${H}"/>${bars}</svg>
      <div class="chart-lbls">${months.map(m => `<span>${m.d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span>`).join('')}</div>`;
  }

  function bindChart(root, months) {
    const tip = $('.tip', root), svg = $('svg', root);
    const show = g => {
      $$('.bar', svg).forEach(b => b.classList.remove('hl'));
      const i = +g.dataset.i, m = months[i];
      $('.bar', g).classList.add('hl');
      const bb = $('.bar', g).getBoundingClientRect(), rb = root.getBoundingClientRect();
      tip.innerHTML = `<small>${m.d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small>${fcfaTxt(m.total)}`;
      tip.style.left = Math.min(Math.max(bb.left - rb.left + bb.width / 2, 60), rb.width - 60) + 'px';
      tip.style.top = (bb.top - rb.top) + 'px';
      tip.classList.add('show');
    };
    $$('g[data-i]', svg).forEach(g => {
      g.addEventListener('pointerenter', () => show(g));
      g.addEventListener('click', () => show(g));
    });
    svg.addEventListener('pointerleave', () => { tip.classList.remove('show'); $$('.bar', svg).forEach(b => b.classList.remove('hl')); });
  }

  // ================= Tableau de bord =================
  async function accueil() {
    const { clients, commandes, mouvements, byId } = await load();
    const t = today();
    const actives = commandes.filter(c => c.statut !== 'livre');
    const prets = commandes.filter(c => c.statut === 'pret');
    const late = actives.filter(isLate);
    const dette = commandes.reduce((s, c) => s + reste(c), 0);
    const months = monthlyChart(commandes);
    const mtot = totals(journal(commandes, mouvements, byId, t.slice(0, 7)));
    const cur = months[5].total, prev = months[4].total;
    const delta = prev > 0 ? Math.round((cur - prev) / prev * 100) : null;
    const h = new Date().getHours();
    const hello = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';

    const groups = [
      ['En retard', 'late', actives.filter(c => c.dateLivraison && c.dateLivraison < t)],
      ["Aujourd'hui", '', actives.filter(c => c.dateLivraison === t)],
      ['Cette semaine', '', actives.filter(c => c.dateLivraison > t && c.dateLivraison <= addDays(t, 7))],
    ].filter(g => g[2].length);

    const payments = commandes.flatMap(c => (c.paiements || []).map(p => ({ ...p, c })))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5);

    const orderRow = c => {
      const cl = byId[c.clientId];
      return `<a class="rowi" href="#/commandes/${c.id}">
        ${avatar(cl)}
        <span class="body"><span class="t">${esc(c.modele)}</span><span class="s">${esc(cl?.nom || 'Client supprimé')}</span></span>
        <span class="end">${pill(c.statut)}<span class="s ${isLate(c) ? 'late-txt' : ''}">${relDay(c.dateLivraison)}</span></span>
      </a>`;
    };

    view.innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">${esc(dateLong(t))}</div><h1>${hello} 👋</h1></div>
        <div class="actions desk-only">
          <a class="btn secondary" href="#/clients/nouveau">${icon('user')}Nouveau client</a>
          <a class="btn" href="#/commandes/nouvelle">${icon('plus')}Nouvelle commande</a>
        </div>
      </div>

      <div class="grid dash">
        <div>
          <section class="hero">
            ${BRAND.logo ? `<img class="hero-mono" src="${esc(BRAND.logo)}" alt="">` : ''}
            <div class="eyebrow">Encaissé ce mois</div>
            <div class="hero-amount num">${money(cur)}<span>FCFA</span></div>
            <div class="hero-sub">
              ${delta !== null ? `<span class="trend ${delta < 0 ? 'down' : ''}">${icon('trending-up')}${delta > 0 ? '+' : ''}${delta} %</span><span>par rapport au mois dernier</span>` : `<span>Mois dernier : ${fcfaTxt(prev)}</span>`}
            </div>
            <div class="chart">${chartSvg(months)}<div class="tip"></div></div>
            <div class="hero-split">
              <div><small>Reste à encaisser</small><b class="num">${fcfaTxt(dette)}</b></div>
              <a href="#/finances"><small>Bénéfice du mois ${icon('chevron-right')}</small><b class="num">${mtot.benefice < 0 ? '−' : ''}${fcfaTxt(Math.abs(mtot.benefice))}</b></a>
            </div>
          </section>

          <div class="kpis">
            <a class="kpi" href="#/commandes?f=actives"><span class="ico tone-info">${icon('scissors')}</span><b>${actives.length - prets.length}</b><span>En confection</span></a>
            <a class="kpi" href="#/commandes?f=pret"><span class="ico tone-good">${icon('package')}</span><b>${prets.length}</b><span>Prêtes à livrer</span></a>
            <a class="kpi" href="#/commandes?f=retard"><span class="ico tone-danger">${icon('triangle-alert')}</span><b>${late.length}</b><span>En retard</span></a>
            <a class="kpi" href="#/clients"><span class="ico tone-brand">${icon('users')}</span><b>${clients.length}</b><span>Clients</span></a>
          </div>
        </div>

        <div class="grid">
          <section class="card">
            <div class="card-head"><h2>Livraisons à venir</h2><a href="#/commandes">Tout voir ${icon('chevron-right')}</a></div>
            ${groups.length ? groups.map(([l, cls, items]) => `
              <div class="group-label ${cls}">${cls ? icon('triangle-alert') : ''}${l} · ${items.length}</div>
              <div class="rows">${items.sort((a, b) => a.dateLivraison.localeCompare(b.dateLivraison)).slice(0, 5).map(orderRow).join('')}</div>`).join('')
              : `<div class="empty sm">${icon('calendar-clock')}<p>Aucune livraison prévue cette semaine.</p></div>`}
          </section>
          <section class="card">
            <div class="card-head"><h2>Derniers paiements</h2></div>
            ${payments.length ? `<div class="rows">${payments.map(p => `
              <a class="rowi" href="#/commandes/${p.c.id}">
                <span class="thumb tone-good">${icon('banknote')}</span>
                <span class="body"><span class="t">${esc(byId[p.c.clientId]?.nom || 'Client')}</span><span class="s">${esc(p.c.modele)} · ${relPast(p.date)}</span></span>
                <span class="end"><span class="amt num">+${money(p.montant)}</span></span>
              </a>`).join('')}</div>` : `<div class="empty sm"><p>Les paiements reçus apparaîtront ici.</p></div>`}
          </section>
        </div>
      </div>
    `;
    bindChart($('.chart', view), months);
  }

  // ================= Clients =================
  async function listeClients() {
    const { clients, commandes } = await load();
    clients.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    view.innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">Carnet</div><h1>Clients</h1><p>${clients.length} client${clients.length > 1 ? 's' : ''} enregistré${clients.length > 1 ? 's' : ''}</p></div>
        <div class="actions desk-only"><a class="btn" href="#/clients/nouveau">${icon('plus')}Nouveau client</a></div>
      </div>
      ${clients.length ? `
        <div class="toolbar">
          <label class="search">${icon('search')}<input id="q" type="search" placeholder="Rechercher un nom ou un téléphone" autocomplete="off"></label>
          <div class="seg" id="sx">
            <a href="#" data-sx="" class="on">Tous<span class="c">${clients.length}</span></a>
            <a href="#" data-sx="F">Femmes<span class="c">${clients.filter(c => c.sexe === 'F').length}</span></a>
            <a href="#" data-sx="H">Hommes<span class="c">${clients.filter(c => c.sexe === 'H').length}</span></a>
          </div>
        </div>
        <div class="client-grid" id="liste"></div>`
        : empty('users', 'Votre carnet est vide', 'Ajoutez votre premier client avec ses mesures.', `<a class="btn" href="#/clients/nouveau">${icon('plus')}Ajouter un client</a>`)}
    `;
    if (!clients.length) return;
    let sx = '';
    const render = q => {
      q = q.trim().toLowerCase();
      const items = clients.filter(c => (!sx || c.sexe === sx) && (!q || c.nom.toLowerCase().includes(q) || (c.telephone || '').replace(/\s/g, '').includes(q.replace(/\s/g, ''))));
      $('#liste').innerHTML = items.length ? items.map(c => {
        const cmd = commandes.filter(x => x.clientId === c.id);
        const d = cmd.reduce((s, x) => s + reste(x), 0);
        return `<a class="client-card" href="#/clients/${c.id}">
          ${avatar(c)}
          <span class="body"><span class="t">${esc(c.nom)}</span>
            <span class="s">${c.sexe ? `<span class="sx sx-${c.sexe}">${SEXES[c.sexe]}</span>` : ''}<span>${esc(c.telephone || 'Sans téléphone')}</span></span></span>
          <span class="end" style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">
            ${d > 0 ? `<span class="pill due plain num">${money(d)}</span>` : ''}
            <span class="muted" style="font-size:12.5px">${cmd.length} commande${cmd.length > 1 ? "s" : ""}</span>
          </span>
        </a>`;
      }).join('') : `<div class="empty sm" style="grid-column:1/-1"><p>Aucun client ne correspond à « ${esc(q)} ».</p></div>`;
    };
    render('');
    $('#q').addEventListener('input', e => render(e.target.value));
    $$('#sx a').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      sx = a.dataset.sx;
      $$('#sx a').forEach(x => x.classList.toggle('on', x === a));
      render($('#q').value);
    }));
  }

  async function ficheClient(id) {
    const client = await DB.get('clients', id);
    if (!client) return notFound();
    const commandes = (await DB.all('commandes')).filter(c => c.clientId === id)
      .sort((a, b) => (b.dateCommande || '').localeCompare(a.dateCommande || ''));
    const m = client.mesures || {};
    const filled = MESURES.filter(([k]) => m[k]);
    const dette = commandes.reduce((s, c) => s + reste(c), 0);
    const total = commandes.reduce((s, c) => s + num(c.prix), 0);
    const tel = (client.telephone || '').replace(/[^\d+]/g, '');

    view.innerHTML = `
      <a class="back" href="#/clients">${icon('chevron-left')}Clients</a>
      <div class="grid detail">
        <div class="grid">
          <section class="card">
            <div class="profile">
              ${avatar(client, true)}
              <div style="flex:1;min-width:0">
                <h1>${esc(client.nom)}</h1>
                ${client.sexe ? `<span class="sx sx-${client.sexe}" style="margin-top:6px">${SEXES[client.sexe]}</span>` : ''}
                ${client.telephone ? `<p>${icon('phone')}${esc(client.telephone)}</p>` : ''}
                ${client.adresse ? `<p>${icon('map-pin')}${esc(client.adresse)}</p>` : ''}
              </div>
            </div>
            <div class="quick">
              ${tel ? `<a href="tel:${esc(tel)}">${icon('phone')}Appeler</a>
              <a href="https://wa.me/${esc(tel.replace(/^\+/, ''))}" target="_blank" rel="noopener">${icon('message-circle')}WhatsApp</a>` : ''}
              <a href="#/clients/${id}/modifier">${icon('pencil')}Modifier</a>
            </div>
            ${dette > 0 ? `<div class="debt-banner">${icon('wallet')}Reste à payer<b class="num">${fcfaTxt(dette)}</b></div>` : ''}
          </section>
          <section class="card">
            <div class="card-head"><h2>Mesures</h2><a href="#/clients/${id}/modifier#mesures">${icon('ruler')} Modifier</a></div>
            ${filled.length ? `<div class="measures">${filled.map(([k, l]) => `<div class="measure"><span>${l}</span><b class="num">${esc(m[k])}<small>cm</small></b></div>`).join('')}</div>`
              : `<div class="empty sm"><p>Aucune mesure enregistrée.</p><a class="btn sm secondary" href="#/clients/${id}/modifier#mesures">${icon('ruler')}Prendre les mesures</a></div>`}
            ${client.notes ? `<div class="note">${icon('sticky-note')}<span>${esc(client.notes)}</span></div>` : ''}
          </section>
        </div>
        <section class="card">
          <div class="card-head"><h2>Commandes <span class="muted" style="font:600 14px var(--font)">· ${commandes.length} · ${fcfaTxt(total)}</span></h2>
            <a class="btn sm" style="color:var(--on-brand)" href="#/commandes/nouvelle?client=${id}">${icon('plus')}Commande</a></div>
          ${commandes.length ? `<div class="rows">${commandes.map(c => `
            <a class="rowi" href="#/commandes/${c.id}">
              <span class="thumb tone-${c.statut === 'livre' ? 'good' : c.statut === 'pret' ? 'gold' : 'brand'}">${icon(STATUT[c.statut]?.icon || 'scissors')}</span>
              <span class="body"><span class="t">${esc(c.modele)}</span><span class="s">Commandé le ${dateFr(c.dateCommande)} · ${fcfaTxt(c.prix)}</span></span>
              <span class="end">${pill(c.statut)}${reste(c) > 0 ? `<span class="s late-txt num" style="color:var(--warn)">Reste ${money(reste(c))}</span>` : ''}</span>
            </a>`).join('')}</div>`
            : `<div class="empty sm"><p>Pas encore de commande pour ce client.</p></div>`}
        </section>
      </div>
    `;
  }

  async function formClient(id) {
    const client = id ? await DB.get('clients', id) : { nom: '', sexe: '', telephone: '', adresse: '', notes: '', mesures: {} };
    if (!client) return notFound();
    const m = client.mesures || {};
    view.innerHTML = `
      <a class="back" href="${id ? '#/clients/' + id : '#/clients'}">${icon('chevron-left')}Retour</a>
      <div class="page-head"><div><div class="eyebrow">${id ? 'Modifier le client' : 'Clients'}</div><h1>${id ? esc(client.nom) : 'Nouveau client'}</h1></div></div>
      <form id="f" class="form" novalidate>
        <section class="card">
          <h2>${icon('user')}Coordonnées</h2>
          <label class="field"><span>Nom complet <em>*</em></span><input name="nom" required value="${esc(client.nom)}" autocomplete="off" placeholder="Ex : Aïchatou Moussa"></label>
          <div class="field"><span>Sexe <em>*</em></span>
            <div class="gender" role="radiogroup" aria-label="Sexe">
              <label><input type="radio" name="sexe" value="F" ${client.sexe === 'F' ? 'checked' : ''}><span>${icon('user')}Femme</span></label>
              <label><input type="radio" name="sexe" value="H" ${client.sexe === 'H' ? 'checked' : ''}><span>${icon('user')}Homme</span></label>
            </div>
          </div>
          <div class="cols">
            <label class="field"><span>Téléphone</span><input name="telephone" type="tel" inputmode="tel" value="${esc(client.telephone)}" placeholder="${esc(BRAND.phonePrefix)} 90 00 00 00"></label>
            <label class="field"><span>Quartier / adresse</span><input name="adresse" value="${esc(client.adresse)}" placeholder="Ex : Plateau"></label>
          </div>
        </section>
        <section class="card" id="mesures">
          <h2>${icon('ruler')}Mesures</h2>
          <p class="hint" id="mhint">En centimètres. Remplissez seulement celles dont vous avez besoin.</p>
          <div class="cols three">
            ${MESURES.map(([k, l, g]) => `<label class="field" data-g="${g}"><span>${l}</span><span class="unit" data-unit="cm"><input name="m_${k}" inputmode="decimal" value="${esc(m[k] || '')}"></span></label>`).join('')}
          </div>
        </section>
        <section class="card">
          <h2>${icon('sticky-note')}Notes</h2>
          <label class="field"><span class="sr-only">Notes</span><textarea name="notes" placeholder="Préférences, style, remarques…">${esc(client.notes)}</textarea></label>
        </section>
        <div class="savebar">
          ${id ? `<button class="btn danger" type="button" id="suppr" aria-label="Supprimer">${icon('trash-2')}</button>` : ''}
          <a class="btn secondary" href="${id ? '#/clients/' + id : '#/clients'}">Annuler</a>
          <button class="btn" type="submit">${icon('check')}Enregistrer</button>
        </div>
      </form>
    `;
    const syncSexe = () => {
      const sx = ($('input[name=sexe]:checked') || {}).value || '';
      $$('[data-g]', view).forEach(el => {
        const g = el.dataset.g;
        const hasValue = $('input', el).value.trim() !== '';
        el.hidden = !!(g && sx && g !== sx && !hasValue);
      });
      $('#mhint').textContent = sx
        ? `Mesures ${sx === 'F' ? 'femme' : 'homme'}, en centimètres. Remplissez seulement celles dont vous avez besoin.`
        : 'Choisissez le sexe pour afficher les mesures adaptées. En centimètres.';
    };
    $$('input[name=sexe]').forEach(r => r.addEventListener('change', syncSexe));
    syncSexe();
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nom = fd.get('nom').trim();
      if (!nom) { e.target.nom.focus(); return toast('Le nom est obligatoire', 'triangle-alert'); }
      const sexe = fd.get('sexe') || '';
      if (!sexe) { $('.gender').scrollIntoView({ behavior: 'smooth', block: 'center' }); return toast('Choisissez Femme ou Homme', 'triangle-alert'); }
      const mesures = {};
      MESURES.forEach(([k]) => { const v = fd.get('m_' + k).trim(); if (v) mesures[k] = v; });
      const obj = {
        ...client, id: id || DB.uid(), nom, sexe,
        telephone: fd.get('telephone').trim(), adresse: fd.get('adresse').trim(),
        notes: fd.get('notes').trim(), mesures,
        createdAt: client.createdAt || new Date().toISOString(),
      };
      await DB.put('clients', obj);
      toast(id ? 'Client mis à jour' : 'Client ajouté');
      location.hash = '#/clients/' + obj.id;
    });
    if (id) $('#suppr').addEventListener('click', async () => {
      const cmds = (await DB.all('commandes')).filter(c => c.clientId === id);
      const ok = await confirmBox(`Supprimer ${client.nom} ?`,
        cmds.length ? `Ses ${cmds.length} commande(s) seront aussi supprimées. Cette action est définitive.` : 'Cette action est définitive.');
      if (!ok) return;
      for (const c of cmds) await DB.del('commandes', c.id);
      await DB.del('clients', id);
      toast('Client supprimé', 'trash-2');
      location.hash = '#/clients';
    });
  }

  // ================= Commandes =================
  async function listeCommandes(filtre = 'actives') {
    const { commandes, byId } = await load();
    const filtres = {
      actives: ['En cours', c => c.statut !== 'livre'],
      pret: ['Prêtes', c => c.statut === 'pret'],
      retard: ['En retard', isLate],
      dettes: ['Impayées', c => reste(c) > 0],
      toutes: ['Toutes', () => true],
    };
    const fn = (filtres[filtre] || filtres.actives)[1];
    const items = commandes.filter(fn).sort((a, b) => (a.dateLivraison || '9999').localeCompare(b.dateLivraison || '9999'));
    view.innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">Atelier</div><h1>Commandes</h1></div>
        <div class="actions desk-only"><a class="btn" href="#/commandes/nouvelle">${icon('plus')}Nouvelle commande</a></div>
      </div>
      <div class="toolbar"><div class="seg">${Object.entries(filtres).map(([k, [l, f]]) =>
        `<a class="${k === filtre ? 'on' : ''}" href="#/commandes?f=${k}">${l}<span class="c">${commandes.filter(f).length}</span></a>`).join('')}</div></div>
      ${items.length ? `<div class="order-list">${items.map(c => {
        const cl = byId[c.clientId], r = reste(c), late = isLate(c);
        return `<a class="order-card" href="#/commandes/${c.id}">
          <div class="top">${avatar(cl)}
            <span class="body"><span class="t">${esc(c.modele)}</span><span class="s">${esc(cl?.nom || 'Client supprimé')}</span></span>
            ${pill(c.statut)}</div>
          <div class="meta">
            <span class="${late ? 'late' : ''}">${icon(late ? 'triangle-alert' : 'calendar')}${relDay(c.dateLivraison)}</span>
            <span class="num"><b>${money(c.prix)}</b>&nbsp;FCFA</span>
          </div>
          <div><div class="progress ${r === 0 ? 'done' : ''}"><i style="width:${pct(c)}%"></i></div>
            <div class="progress-row"><span>Payé ${money(paye(c))}</span><span style="${r ? 'color:var(--warn)' : 'color:var(--good)'}">${r ? 'Reste ' + money(r) : 'Soldé'}</span></div></div>
        </a>`;
      }).join('')}</div>`
        : commandes.length ? empty('sparkles', 'Rien ici', 'Aucune commande dans cette catégorie.')
          : empty('scissors', 'Aucune commande', 'Enregistrez votre première commande pour suivre la confection et les paiements.',
            `<a class="btn" href="#/commandes/nouvelle">${icon('plus')}Nouvelle commande</a>`)}
    `;
  }

  async function ficheCommande(id) {
    const c = await DB.get('commandes', id);
    if (!c) return notFound();
    const cl = await DB.get('clients', c.clientId);
    const r = reste(c), late = isLate(c);
    const si = STATUTS.findIndex(([k]) => k === c.statut);

    view.innerHTML = `
      <a class="back" href="#/commandes">${icon('chevron-left')}Commandes</a>
      <div class="grid detail">
        <section class="card">
          <div class="order-hero">
            <span class="thumb tone-brand" style="width:54px;height:54px;border-radius:18px">${icon('shirt')}</span>
            <div style="flex:1;min-width:0">
              <h1>${esc(c.modele)}</h1>
              ${cl ? `<a class="client-link" href="#/clients/${cl.id}">${avatar(cl)}<span>${esc(cl.nom)}</span></a>` : '<p class="muted">Client supprimé</p>'}
              ${cl ? `<div><button class="btn sm wa" id="waBtn" style="margin-top:12px">${icon('message-circle')}Prévenir sur WhatsApp</button></div>` : ''}
            </div>
            <a class="icon-btn" href="#/commandes/${id}/modifier" aria-label="Modifier">${icon('pencil')}</a>
          </div>
          <div class="stepper" role="group" aria-label="Statut">
            ${STATUTS.map(([k, l, ic], i) => `<button class="step ${i <= si ? 'done' : ''} ${i === si ? 'cur' : ''}" data-statut="${k}" aria-pressed="${i === si}">
              <span class="dot">${icon(i <= si ? 'check' : ic)}</span>${l}</button>`).join('')}
          </div>
          <div class="facts">
            <div class="fact"><span>${icon('calendar')}Commandé le</span><b>${dateFr(c.dateCommande, { day: 'numeric', month: 'long', year: 'numeric' })}</b></div>
            <div class="fact"><span>${icon('calendar-clock')}Livraison</span><b class="${late ? 'late-txt' : ''}">${c.dateLivraison ? dateFr(c.dateLivraison, { day: 'numeric', month: 'long' }) : '—'}${late ? ' · en retard' : ''}</b></div>
            ${c.tissu ? `<div class="fact" style="grid-column:1/-1"><span>${icon('shirt')}Tissu</span><b>${esc(c.tissu)}</b></div>` : ''}
          </div>
          ${c.notes ? `<div class="note">${icon('sticky-note')}<span>${esc(c.notes)}</span></div>` : ''}
        </section>

        <section class="card">
          <div class="card-head"><h2>Paiements</h2>${r > 0 ? `<button class="btn sm" id="payBtn">${icon('hand-coins')}Encaisser</button>` : '<span class="pill paid">Soldé</span>'}</div>
          <div class="pay-summary">
            <div><span>Prix</span><b class="num">${money(c.prix)}</b></div>
            <div class="${r === 0 ? 'ok' : ''}"><span>Payé</span><b class="num">${money(paye(c))}</b></div>
            <div class="${r > 0 ? 'due' : 'ok'}"><span>Reste</span><b class="num">${money(r)}</b></div>
          </div>
          <div style="margin:14px 0 6px"><div class="progress ${r === 0 ? 'done' : ''}"><i style="width:${pct(c)}%"></i></div>
            <div class="progress-row"><span>${pct(c)} % payé</span><span>FCFA</span></div></div>
          ${(c.paiements || []).length ? `<div class="rows">${c.paiements.map((p, i) => `
            <div class="rowi">
              <span class="thumb tone-good">${icon('banknote')}</span>
              <span class="body"><span class="t num">${fcfaTxt(p.montant)}</span><span class="s">${dateFr(p.date, { day: 'numeric', month: 'long', year: 'numeric' })}${i === 0 ? ' · avance' : ''}</span></span>
              <button class="icon-btn" style="width:36px;height:36px;box-shadow:none" data-delpay="${i}" aria-label="Supprimer ce paiement">${icon('x')}</button>
            </div>`).join('')}</div>` : `<div class="empty sm"><p>Aucun paiement reçu.</p></div>`}
        </section>
      </div>
    `;
    const refresh = () => ficheCommande(id);
    $$('[data-statut]').forEach(b => b.addEventListener('click', async () => {
      if (c.statut === b.dataset.statut) return;
      c.statut = b.dataset.statut;
      await DB.put('commandes', c);
      toast('Statut : ' + STATUT[c.statut].label);
      if (c.statut === 'pret' || c.statut === 'livre') pendingWa = { id, kind: c.statut };
      refresh();
    }));
    $$('[data-delpay]').forEach(b => b.addEventListener('click', async () => {
      const p = c.paiements[+b.dataset.delpay];
      if (!await confirmBox('Supprimer ce paiement ?', `${fcfaTxt(p.montant)} du ${dateFr(p.date)}.`)) return;
      c.paiements.splice(+b.dataset.delpay, 1);
      await DB.put('commandes', c);
      toast('Paiement supprimé', 'trash-2');
      refresh();
    }));
    $('#payBtn')?.addEventListener('click', () => paySheet(c, () => { pendingWa = { id, kind: 'paiement' }; refresh(); }));
    const defKind = c.statut === 'pret' ? 'pret' : c.statut === 'livre' ? 'livre' : 'commande';
    $('#waBtn')?.addEventListener('click', () => waSheet(defKind, c, cl));
    if (pendingWa && pendingWa.id === id) {
      const k = pendingWa.kind; pendingWa = null;
      setTimeout(() => waSheet(k, c, cl), 350);
    }
  }

  async function formCommande(id, params) {
    const clients = (await DB.all('clients')).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    if (!clients.length) {
      view.innerHTML = `<div class="page-head"><div><h1>Nouvelle commande</h1></div></div>
        ${empty('user', "Ajoutez d'abord un client", 'Chaque commande est liée à un client.', `<a class="btn" href="#/clients/nouveau">${icon('plus')}Nouveau client</a>`)}`;
      return;
    }
    const c = id ? await DB.get('commandes', id) : {
      clientId: params.get('client') || '', modele: '', tissu: '', prix: '',
      paiements: [], dateCommande: today(), dateLivraison: '', statut: 'en_cours', notes: '',
    };
    if (!c) return notFound();
    view.innerHTML = `
      <a class="back" href="${id ? '#/commandes/' + id : '#/commandes'}">${icon('chevron-left')}Retour</a>
      <div class="page-head"><div><div class="eyebrow">${id ? 'Modifier la commande' : 'Commandes'}</div><h1>${id ? esc(c.modele) : 'Nouvelle commande'}</h1></div></div>
      <form id="f" class="form" novalidate>
        <section class="card">
          <h2>${icon('user')}Client</h2>
          <label class="field"><span>Client <em>*</em></span><select name="clientId">
            <option value="">Choisir un client…</option>
            ${clients.map(x => `<option value="${x.id}" ${x.id === c.clientId ? 'selected' : ''}>${esc(x.nom)}${x.telephone ? ' · ' + esc(x.telephone) : ''}</option>`).join('')}
          </select></label>
          <a href="#/clients/nouveau" class="hint" style="color:var(--brand);font-weight:700">+ Nouveau client</a>
        </section>
        <section class="card">
          <h2>${icon('shirt')}Modèle</h2>
          <label class="field"><span>Modèle <em>*</em></span><input name="modele" value="${esc(c.modele)}" placeholder="Ex : Grand boubou brodé" autocomplete="off"></label>
          <div class="model-picks" id="picks"></div>
          <label class="field"><span>Tissu</span><input name="tissu" value="${esc(c.tissu)}" placeholder="Ex : Bazin riche apporté par le client"></label>
          <label class="field"><span>Détails</span><textarea name="notes" placeholder="Broderie, coupe, finitions…">${esc(c.notes)}</textarea></label>
        </section>
        <section class="card">
          <h2>${icon('wallet')}Prix et dates</h2>
          <div class="cols">
            <label class="field"><span>Prix <em>*</em></span><span class="unit" data-unit="FCFA"><input name="prix" inputmode="numeric" value="${c.prix ? money(c.prix) : ''}" data-money></span></label>
            ${id ? '' : `<label class="field"><span>Avance reçue</span><span class="unit" data-unit="FCFA"><input name="avance" inputmode="numeric" placeholder="0" data-money></span></label>`}
            <label class="field"><span>Date de commande</span><input name="dateCommande" type="date" value="${esc(c.dateCommande)}"></label>
            <label class="field"><span>Date de livraison</span><input name="dateLivraison" type="date" value="${esc(c.dateLivraison)}"></label>
          </div>
        </section>
        <div class="savebar">
          ${id ? `<button class="btn danger" type="button" id="suppr" aria-label="Supprimer">${icon('trash-2')}</button>` : ''}
          <a class="btn secondary" href="${id ? '#/commandes/' + id : '#/commandes'}">Annuler</a>
          <button class="btn" type="submit">${icon('check')}Enregistrer</button>
        </div>
      </form>
    `;
    $$('[data-money]').forEach(inp => inp.addEventListener('input', () => {
      const v = num(inp.value); inp.value = v ? money(v) : '';
    }));
    const byId = Object.fromEntries(clients.map(x => [x.id, x]));
    const renderPicks = () => {
      const cl = byId[$('select[name=clientId]').value];
      const sx = cl?.sexe;
      const list = sx ? MODELES[sx] : [...new Set([...MODELES.F, ...MODELES.H])];
      $('#picks').innerHTML = `<span class="picks-label">${sx ? `Modèles ${sx === 'F' ? 'femme' : 'homme'}` : 'Modèles courants'}</span>` +
        list.map(mo => `<button type="button" class="pick">${esc(mo)}</button>`).join('');
      $$('#picks .pick').forEach(b => b.addEventListener('click', () => {
        const inp = $('input[name=modele]');
        inp.value = b.textContent;
        $$('#picks .pick').forEach(x => x.classList.toggle('on', x === b));
        inp.focus();
      }));
    };
    $('select[name=clientId]').addEventListener('change', renderPicks);
    renderPicks();
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, fd = new FormData(f);
      if (!fd.get('clientId')) { f.clientId.focus(); return toast('Choisissez un client', 'triangle-alert'); }
      if (!fd.get('modele').trim()) { f.modele.focus(); return toast('Indiquez le modèle', 'triangle-alert'); }
      if (num(fd.get('prix')) <= 0) { f.prix.focus(); return toast('Indiquez le prix', 'triangle-alert'); }
      const obj = {
        ...c, id: id || DB.uid(),
        clientId: fd.get('clientId'), modele: fd.get('modele').trim(), tissu: fd.get('tissu').trim(),
        prix: num(fd.get('prix')), dateCommande: fd.get('dateCommande') || today(),
        dateLivraison: fd.get('dateLivraison'), notes: fd.get('notes').trim(),
        createdAt: c.createdAt || new Date().toISOString(),
      };
      if (!id) {
        const av = Math.min(num(fd.get('avance')), obj.prix);
        obj.paiements = av > 0 ? [{ montant: av, date: obj.dateCommande }] : [];
      }
      await DB.put('commandes', obj);
      toast(id ? 'Commande mise à jour' : 'Commande enregistrée');
      if (!id) pendingWa = { id: obj.id, kind: 'commande' };
      location.hash = '#/commandes/' + obj.id;
    });
    if (id) $('#suppr').addEventListener('click', async () => {
      if (!await confirmBox('Supprimer cette commande ?', 'Ses paiements seront aussi supprimés. Cette action est définitive.')) return;
      await DB.del('commandes', id);
      toast('Commande supprimée', 'trash-2');
      location.hash = '#/commandes';
    });
  }



  // ================= WhatsApp =================
  // Numéro au format international sans « + » (ex : 22790123456)
  function waNumber(tel) {
    let d = String(tel || '').replace(/[^\d+]/g, '');
    if (d.startsWith('+')) d = d.slice(1);
    else if (d.startsWith('00')) d = d.slice(2);
    else if (d && d.length <= 8) d = String(BRAND.phonePrefix || '').replace(/\D/g, '') + d;
    return d.length >= 8 ? d : '';
  }
  const WA_TYPES = [
    ['commande', 'Commande enregistrée'],
    ['pret', 'Tenue prête'],
    ['paiement', 'Paiement reçu'],
    ['livre', 'Livrée / merci'],
  ];
  function waText(kind, c, cl) {
    const nom = (cl?.nom || '').trim().split(/\s+/)[0] || '';
    const shop = BRAND.name;
    const r = reste(c), pay = paye(c);
    const liv = c.dateLivraison ? dateFr(c.dateLivraison, { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    const resteLigne = r > 0 ? `Reste à payer : ${fcfaTxt(r)}` : 'Commande entièrement payée ✅';
    if (kind === 'pret') return `Bonjour ${nom},\n\nBonne nouvelle : votre tenue *${c.modele}* est prête ✨\nVous pouvez passer la récupérer à l'atelier ${shop}.\n\n${resteLigne}\n\nÀ très bientôt !`;
    if (kind === 'paiement') {
      const last = (c.paiements || []).slice(-1)[0];
      return `Bonjour ${nom},\n\nNous avons bien reçu votre paiement${last ? ` de *${fcfaTxt(last.montant)}*` : ''} pour votre *${c.modele}*. Merci !\n\nTotal payé : ${fcfaTxt(pay)} sur ${fcfaTxt(c.prix)}\n${resteLigne}\n\n${shop}`;
    }
    if (kind === 'livre') return `Bonjour ${nom},\n\nMerci d'avoir choisi ${shop} pour votre tenue *${c.modele}* 🙏\nNous espérons qu'elle vous plaît. N'hésitez pas à nous recommander à vos proches !\n\n${shop} · ${BRAND.tagline}`;
    return `Bonjour ${nom},\n\nMerci pour votre commande chez ${shop} ✂️\n\n🧵 Modèle : ${c.modele}${c.tissu ? `\n🎨 Tissu : ${c.tissu}` : ''}\n💰 Prix : ${fcfaTxt(c.prix)}\n✅ Avance reçue : ${fcfaTxt(pay)}\n⏳ ${resteLigne}${liv ? `\n📅 Livraison prévue : ${liv}` : ''}\n\nNous vous prévenons dès que votre tenue est prête. Merci de votre confiance !`;
  }

  function waSheet(kind, c, cl) {
    const num = waNumber(cl?.telephone);
    if (!num) {
      sheet(`
        <h3>Prévenir le client</h3>
        <p>${cl ? `${esc(cl.nom)} n'a pas de numéro de téléphone enregistré.` : 'Ce client a été supprimé.'} Ajoutez son numéro pour lui envoyer un message WhatsApp.</p>
        <div class="actions">
          <button class="btn secondary" data-close>Plus tard</button>
          ${cl ? `<a class="btn" href="#/clients/${cl.id}/modifier">${icon('pencil')}Ajouter le numéro</a>` : ''}
        </div>`);
      return;
    }
    sheet(`
      <h3>${icon('message-circle', 'wa-ico')}Prévenir ${esc((cl.nom || '').split(' ')[0])} sur WhatsApp</h3>
      <p class="muted" style="margin-bottom:10px">${esc(cl.telephone)}</p>
      <div class="cat-chips" id="waTypes">${WA_TYPES.map(([k, l]) => `<button type="button" class="cat-chip ${k === kind ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
      <label class="field" style="margin-top:12px"><span>Message (vous pouvez le modifier)</span>
        <textarea id="waMsg" class="wa-msg" rows="9">${esc(waText(kind, c, cl))}</textarea></label>
      <div class="actions">
        <button class="btn secondary" data-close>Plus tard</button>
        <a class="btn wa" id="waGo" target="_blank" rel="noopener">${icon('message-circle')}Ouvrir WhatsApp</a>
      </div>
      <p class="hint" style="margin-top:10px">WhatsApp s'ouvre avec le message prêt : il ne reste qu'à appuyer sur Envoyer.</p>`, (el, close) => {
      const ta = $('#waMsg', el), go = $('#waGo', el);
      const sync = () => { go.href = `https://wa.me/${num}?text=${encodeURIComponent(ta.value)}`; };
      sync();
      ta.addEventListener('input', sync);
      $$('[data-k]', el).forEach(b => b.addEventListener('click', () => {
        $$('[data-k]', el).forEach(x => x.classList.toggle('on', x === b));
        ta.value = waText(b.dataset.k, c, cl); sync();
      }));
      go.addEventListener('click', () => setTimeout(close, 300));
    });
  }
  let pendingWa = null;

  // ================= Finances =================
  const CAT_DEP = [
    ['tissu', 'Tissus', 'shirt'],
    ['fournitures', 'Fournitures (fil, boutons…)', 'scissors'],
    ['loyer', 'Loyer', 'house'],
    ['energie', 'Électricité et eau', 'zap'],
    ['transport', 'Transport', 'bus'],
    ['entretien', 'Entretien des machines', 'wrench'],
    ['communication', 'Téléphone et internet', 'phone'],
    ['publicite', 'Publicité', 'megaphone'],
    ['autre', 'Autre dépense', 'circle-ellipsis'],
  ];
  const CAT_ENT = [
    ['retouche', 'Retouche', 'scissors'],
    ['vente', 'Vente (tissu, accessoires)', 'shopping-bag'],
    ['apport', 'Apport personnel', 'piggy-bank'],
    ['autre', 'Autre entrée', 'circle-ellipsis'],
  ];
  const catOf = (type, k) => (type === 'depense' ? CAT_DEP : CAT_ENT).find(c => c[0] === k) || ['autre', 'Autre', 'circle-ellipsis'];
  const monthKey = d => d.slice(0, 7);
  const monthLabel = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
  const shiftMonth = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

  // Tous les mouvements de caisse d'un mois : paiements des commandes + entrées + dépenses
  function journal(commandes, mouvements, byId, mk) {
    const rows = [];
    commandes.forEach(c => (c.paiements || []).forEach(p => {
      if ((p.date || '').startsWith(mk)) rows.push({
        kind: 'paiement', type: 'entree', montant: num(p.montant), date: p.date,
        titre: byId[c.clientId]?.nom || 'Client', sous: c.modele, href: '#/commandes/' + c.id,
      });
    }));
    mouvements.forEach(m => {
      if ((m.date || '').startsWith(mk)) rows.push({ kind: 'manuel', ...m, montant: num(m.montant) });
    });
    return rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
  }

  function totals(rows) {
    const paiements = rows.filter(r => r.kind === 'paiement').reduce((s, r) => s + r.montant, 0);
    const autres = rows.filter(r => r.kind === 'manuel' && r.type === 'entree').reduce((s, r) => s + r.montant, 0);
    const depenses = rows.filter(r => r.type === 'depense').reduce((s, r) => s + r.montant, 0);
    return { paiements, autres, entrees: paiements + autres, depenses, benefice: paiements + autres - depenses };
  }

  function finChartSvg(months) {
    const W = 600, H = 100, gapG = 22, gapB = 4;
    const max = Math.max(1, ...months.flatMap(m => [m.inn, m.out]));
    const gw = (W - gapG * (months.length - 1)) / months.length, bw = (gw - gapB) / 2;
    const bar = (x, v, cls) => {
      const h = v > 0 ? Math.max(5, v / max * (H - 6)) : 2, y = H - h, r = Math.min(5, h / 2);
      return `<path class="${cls}" d="M${x},${H} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${H} Z"/>`;
    };
    const g = months.map((m, i) => {
      const x = i * (gw + gapG);
      return `<g data-i="${i}">${bar(x, m.inn, 'bar in')}${bar(x + bw + gapB, m.out, 'bar out')}
        <rect class="bar-hit" x="${x - gapG / 2}" y="0" width="${gw + gapG}" height="${H}"/></g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Entrées et dépenses des 6 derniers mois">
      <line class="base" x1="0" x2="${W}" y1="${H}" y2="${H}"/>${g}</svg>
      <div class="chart-lbls">${months.map(m => `<span>${m.d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span>`).join('')}</div>`;
  }

  function bindFinChart(root, months) {
    const tip = $('.tip', root), svg = $('svg', root);
    const show = g => {
      const m = months[+g.dataset.i];
      $$('g[data-i]', svg).forEach(x => x.classList.toggle('hl', x === g));
      const bb = g.getBoundingClientRect(), rb = root.getBoundingClientRect();
      tip.innerHTML = `<small>${m.d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</small>
        <span class="tip-row"><i class="sw in"></i>Entrées ${fcfaTxt(m.inn)}</span>
        <span class="tip-row"><i class="sw out"></i>Dépenses ${fcfaTxt(m.out)}</span>`;
      tip.style.left = Math.min(Math.max(bb.left - rb.left + bb.width / 2, 90), rb.width - 90) + 'px';
      tip.style.top = '0px';
      tip.classList.add('show');
    };
    $$('g[data-i]', svg).forEach(g => { g.addEventListener('pointerenter', () => show(g)); g.addEventListener('click', () => show(g)); });
    svg.addEventListener('pointerleave', () => { tip.classList.remove('show'); $$('g[data-i]', svg).forEach(x => x.classList.remove('hl')); });
  }

  function monthsSeries(commandes, mouvements, byId, mk, n = 6) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const k = shiftMonth(mk, -i);
      const t = totals(journal(commandes, mouvements, byId, k));
      const [y, m] = k.split('-').map(Number);
      out.push({ key: k, d: new Date(y, m - 1, 1), inn: t.entrees, out: t.depenses });
    }
    return out;
  }

  async function finances(params) {
    const { commandes, mouvements, byId } = await load();
    const mk = /^\d{4}-\d{2}$/.test(params.get('m') || '') ? params.get('m') : today().slice(0, 7);
    const curMk = today().slice(0, 7);
    const rows = journal(commandes, mouvements, byId, mk);
    const t = totals(rows);
    const prev = totals(journal(commandes, mouvements, byId, shiftMonth(mk, -1)));
    const months = monthsSeries(commandes, mouvements, byId, mk);
    const dette = commandes.reduce((s, c) => s + reste(c), 0);
    const filtre = params.get('f') || 'tout';

    // Dépenses par catégorie
    const parCat = {};
    rows.filter(r => r.type === 'depense').forEach(r => { parCat[r.categorie] = (parCat[r.categorie] || 0) + r.montant; });
    const cats = Object.entries(parCat).sort((a, b) => b[1] - a[1]);
    const maxCat = Math.max(1, ...cats.map(c => c[1]));

    const shown = rows.filter(r => filtre === 'tout' || (filtre === 'entrees' ? r.type === 'entree' : r.type === 'depense'));
    const byDay = {};
    shown.forEach(r => (byDay[r.date] ||= []).push(r));

    const delta = prev.benefice !== 0 ? Math.round((t.benefice - prev.benefice) / Math.abs(prev.benefice) * 100) : null;
    const q = f => `#/finances?m=${mk}${f && f !== 'tout' ? '&f=' + f : ''}`;

    const row = r => {
      const isIn = r.type === 'entree';
      if (r.kind === 'paiement') return `<a class="rowi" href="${r.href}">
          <span class="thumb tone-good">${icon('banknote')}</span>
          <span class="body"><span class="t">${esc(r.titre)}</span><span class="s">Paiement · ${esc(r.sous)}</span></span>
          <span class="end"><span class="amt num in">+${money(r.montant)}</span></span></a>`;
      const [, lab, ic] = catOf(r.type, r.categorie);
      return `<button class="rowi" data-edit="${r.id}">
          <span class="thumb ${isIn ? 'tone-good' : 'tone-danger'}">${icon(ic)}</span>
          <span class="body"><span class="t">${esc(r.libelle || lab)}</span><span class="s">${esc(lab)}${r.note ? ' · ' + esc(r.note) : ''}</span></span>
          <span class="end"><span class="amt num ${isIn ? 'in' : 'out'}">${isIn ? '+' : '−'}${money(r.montant)}</span></span></button>`;
    };

    view.innerHTML = `
      <div class="page-head">
        <div><div class="eyebrow">Caisse</div><h1>Finances</h1></div>
        <div class="actions">
          <button class="btn secondary" data-add="entree">${icon('arrow-down-left')}Entrée</button>
          <button class="btn" data-add="depense">${icon('arrow-up-right')}Dépense</button>
        </div>
      </div>

      <div class="month-nav">
        <a class="icon-btn" href="#/finances?m=${shiftMonth(mk, -1)}" aria-label="Mois précédent">${icon('chevron-left')}</a>
        <b>${monthLabel(mk)}</b>
        ${mk < curMk ? `<a class="icon-btn" href="#/finances?m=${shiftMonth(mk, 1)}" aria-label="Mois suivant">${icon('chevron-right')}</a>` : '<span class="icon-btn ghost-btn" aria-hidden="true"></span>'}
      </div>

      <div class="grid dash">
        <div>
          <section class="hero">
            ${BRAND.logo ? `<img class="hero-mono" src="${esc(BRAND.logo)}" alt="">` : ''}
            <div class="eyebrow">Bénéfice ${mk === curMk ? 'du mois' : 'de ' + monthLabel(mk)}</div>
            <div class="hero-amount num ${t.benefice < 0 ? 'neg' : ''}">${t.benefice < 0 ? '−' : ''}${money(Math.abs(t.benefice))}<span>FCFA</span></div>
            <div class="hero-sub">
              ${delta !== null ? `<span class="trend ${delta < 0 ? 'down' : ''}">${icon('trending-up')}${delta > 0 ? '+' : ''}${delta} %</span><span>par rapport au mois précédent</span>` : '<span>Entrées moins dépenses</span>'}
            </div>
            <div class="chart">${finChartSvg(months)}<div class="tip"></div></div>
            <div class="legend"><span><i class="sw in"></i>Entrées</span><span><i class="sw out"></i>Dépenses</span></div>
            <div class="hero-split">
              <div><small>Entrées</small><b class="num">${fcfaTxt(t.entrees)}</b></div>
              <div><small>Dépenses</small><b class="num">${fcfaTxt(t.depenses)}</b></div>
            </div>
          </section>

          <div class="kpis three">
            <div class="kpi"><span class="ico tone-good">${icon('banknote')}</span><b class="num sm">${money(t.paiements)}</b><span>Paiements des commandes</span></div>
            <div class="kpi"><span class="ico tone-info">${icon('arrow-down-left')}</span><b class="num sm">${money(t.autres)}</b><span>Autres entrées</span></div>
            <a class="kpi" href="#/commandes?f=dettes"><span class="ico tone-gold">${icon('hand-coins')}</span><b class="num sm">${money(dette)}</b><span>Reste à encaisser (clients)</span></a>
          </div>

          <section class="card" style="margin-top:14px">
            <div class="card-head"><h2>Dépenses par catégorie</h2></div>
            ${cats.length ? `<div class="cat-bars">${cats.map(([k, v]) => {
              const [, lab, ic] = catOf('depense', k);
              return `<div class="cat-bar"><span class="thumb tone-danger">${icon(ic)}</span>
                <div class="body"><div class="row-top"><span>${esc(lab)}</span><b class="num">${fcfaTxt(v)}</b></div>
                <div class="bar-track"><i style="width:${Math.round(v / maxCat * 100)}%"></i></div>
                <small>${Math.round(v / Math.max(1, t.depenses) * 100)} % des dépenses</small></div></div>`;
            }).join('')}</div>` : `<div class="empty sm"><p>Aucune dépense enregistrée ce mois-ci.</p><button class="btn sm secondary" data-add="depense">${icon('plus')}Ajouter une dépense</button></div>`}
          </section>
        </div>

        <section class="card">
          <div class="card-head"><h2>Journal de caisse</h2></div>
          <div class="seg" style="margin-bottom:10px">
            <a class="${filtre === 'tout' ? 'on' : ''}" href="${q('tout')}">Tout<span class="c">${rows.length}</span></a>
            <a class="${filtre === 'entrees' ? 'on' : ''}" href="${q('entrees')}">Entrées<span class="c">${rows.filter(r => r.type === 'entree').length}</span></a>
            <a class="${filtre === 'depenses' ? 'on' : ''}" href="${q('depenses')}">Dépenses<span class="c">${rows.filter(r => r.type === 'depense').length}</span></a>
          </div>
          ${shown.length ? Object.entries(byDay).map(([d, list]) => `
            <div class="group-label">${esc(dateFr(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</div>
            <div class="rows">${list.map(row).join('')}</div>`).join('')
            : `<div class="empty sm"><p>Aucun mouvement pour cette période.</p></div>`}
        </section>
      </div>
    `;
    $$('[data-add]').forEach(b => b.addEventListener('click', () => mouvementSheet({ type: b.dataset.add, date: mk === curMk ? today() : mk + '-01' }, () => finances(params))));
    $$('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const m = mouvements.find(x => x.id === b.dataset.edit);
      if (m) mouvementSheet(m, () => finances(params));
    }));
    bindFinChart($('.chart', view), months);
  }

  function mouvementSheet(m, after) {
    const isNew = !m.id;
    let type = m.type || 'depense';
    const draw = () => (type === 'depense' ? CAT_DEP : CAT_ENT).map(([k, l, ic]) =>
      `<button type="button" class="cat-chip ${k === (m.categorie || '') ? 'on' : ''}" data-cat="${k}">${icon(ic)}<span>${esc(l)}</span></button>`).join('');
    sheet(`
      <h3>${isNew ? (type === 'depense' ? 'Nouvelle dépense' : 'Nouvelle entrée') : 'Modifier le mouvement'}</h3>
      <form id="mf" class="mv-form" novalidate>
        <div class="type-switch" role="radiogroup" aria-label="Type">
          <button type="button" data-type="depense" class="${type === 'depense' ? 'on' : ''}">${icon('arrow-up-right')}Dépense</button>
          <button type="button" data-type="entree" class="${type === 'entree' ? 'on' : ''}">${icon('arrow-down-left')}Entrée</button>
        </div>
        <label class="field"><span class="sr-only">Montant</span>
          <input class="amount-input" name="montant" inputmode="numeric" placeholder="0" autocomplete="off" value="${m.montant ? money(m.montant) : ''}" autofocus>
        </label>
        <div class="field"><span>Catégorie</span><div class="cat-chips" id="cats">${draw()}</div></div>
        <div class="cols">
          <label class="field"><span>Libellé</span><input name="libelle" value="${esc(m.libelle || '')}" placeholder="Ex : 3 m de bazin" autocomplete="off"></label>
          <label class="field"><span>Date</span><input name="date" type="date" value="${esc(m.date || today())}"></label>
        </div>
        <label class="field"><span>Note</span><input name="note" value="${esc(m.note || '')}" placeholder="Facultatif" autocomplete="off"></label>
        <div class="actions">
          ${isNew ? '<button class="btn secondary" type="button" data-close>Annuler</button>' : `<button class="btn danger" type="button" id="mdel">${icon('trash-2')}Supprimer</button>`}
          <button class="btn" type="submit">${icon('check')}Enregistrer</button>
        </div>
      </form>`, (el, close) => {
      const inp = $('input[name=montant]', el);
      inp.addEventListener('input', () => { const v = num(inp.value); inp.value = v ? money(v) : ''; });
      const bindCats = () => $$('[data-cat]', el).forEach(b => b.addEventListener('click', () => {
        m.categorie = b.dataset.cat;
        $$('[data-cat]', el).forEach(x => x.classList.toggle('on', x === b));
      }));
      bindCats();
      $$('[data-type]', el).forEach(b => b.addEventListener('click', () => {
        if (type === b.dataset.type) return;
        type = b.dataset.type; m.categorie = '';
        $$('[data-type]', el).forEach(x => x.classList.toggle('on', x === b));
        $('#cats', el).innerHTML = draw(); bindCats();
        $('h3', el).textContent = isNew ? (type === 'depense' ? 'Nouvelle dépense' : 'Nouvelle entrée') : 'Modifier le mouvement';
      }));
      $('#mf', el).addEventListener('submit', async e => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const montant = num(fd.get('montant'));
        if (montant <= 0) { inp.focus(); return toast('Saisissez un montant', 'triangle-alert'); }
        if (!m.categorie) return toast('Choisissez une catégorie', 'triangle-alert');
        const obj = {
          id: m.id || DB.uid(), type, categorie: m.categorie, montant,
          libelle: fd.get('libelle').trim(), note: fd.get('note').trim(),
          date: fd.get('date') || today(), createdAt: m.createdAt || new Date().toISOString(),
        };
        await DB.put('mouvements', obj);
        close();
        toast(type === 'depense' ? 'Dépense enregistrée' : 'Entrée enregistrée');
        after?.();
      });
      $('#mdel', el)?.addEventListener('click', async () => {
        await DB.del('mouvements', m.id);
        close();
        toast('Mouvement supprimé', 'trash-2');
        after?.();
      });
    });
  }

  // ================= Réglages =================
  const lastBackup = () => { try { return localStorage.getItem('lastBackup'); } catch { return null; } };

  async function backupBlob() {
    const data = { app: 'al-abrare-shop', version: 2, date: new Date().toISOString() };
    for (const s of DB.STORES) data[s] = await DB.all(s);
    return new Blob([JSON.stringify(data)], { type: 'application/json' });
  }
  const backupName = () => `al-abrare-sauvegarde-${today()}.json`;
  const canShareFiles = () => {
    try { return !!navigator.canShare && navigator.canShare({ files: [new File(['{}'], 'test.json', { type: 'application/json' })] }); }
    catch { return false; }
  };

  // Envoyer la sauvegarde vers une autre application (WhatsApp, e-mail, Drive…)
  async function shareData() {
    const file = new File([await backupBlob()], backupName(), { type: 'application/json' });
    try {
      await navigator.share({ files: [file], title: 'Sauvegarde Al Abrare Shop', text: 'Sauvegarde Al Abrare Shop du ' + dateFr(today(), { day: 'numeric', month: 'long', year: 'numeric' }) });
      try { localStorage.setItem('lastBackup', today()); } catch {}
      renderSideBackup();
      toast('Sauvegarde envoyée');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      toast("L'envoi n'a pas marché : téléchargez le fichier à la place", 'triangle-alert');
    }
  }

  async function exportData() {
    const blob = await backupBlob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = backupName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    try { localStorage.setItem('lastBackup', today()); } catch {}
    renderSideBackup();
    toast('Sauvegarde téléchargée', 'download');
  }

  function renderSideBackup() {
    const lb = lastBackup();
    $('#sideBackup').innerHTML = `<b>${icon('shield-check', '')} Sauvegarde</b>
      <p>${lb ? 'Dernière : ' + dateFr(lb, { day: 'numeric', month: 'long' }) : 'Aucune sauvegarde pour le moment'}</p>
      <button class="btn sm" id="sideExp">${icon('download')}Sauvegarder</button>`;
    $('#sideExp').addEventListener('click', exportData);
    $('#sideBackup .i').style.cssText = 'width:16px;height:16px;vertical-align:-3px;color:var(--gold)';
  }

  async function reglages() {
    const theme = document.documentElement.dataset.theme || 'auto';
    const lb = lastBackup();
    view.innerHTML = `
      <div class="page-head"><div><div class="eyebrow">Application</div><h1>Réglages</h1></div></div>
      ${BRAND.logoFull ? `<section class="card logo-card" style="margin-bottom:20px"><img src="${esc(BRAND.logoFull)}" alt="Logo ${esc(BRAND.name)}"><div><b>${esc(BRAND.name)}</b><span>${esc(BRAND.tagline)}</span></div></section>` : ''}
      <div class="grid two">
        <section class="card">
          <div class="card-head"><h2>Sauvegarde des données</h2></div>
          <p class="muted" style="margin:0 0 16px">Vos données sont enregistrées uniquement sur cet appareil. Sauvegardez régulièrement et gardez le fichier en lieu sûr (WhatsApp, Google Drive, clé USB).</p>
          <div class="settings-row"><span class="thumb tone-good">${icon('download')}</span>
            <span class="body"><b>Sauvegarder</b><span>${lb ? 'Dernière sauvegarde : ' + dateFr(lb, { day: 'numeric', month: 'long', year: 'numeric' }) : 'Jamais sauvegardé'}</span></span>
            <span class="btn-pair">${canShareFiles() ? `<button class="btn sm secondary" id="shr">${icon('message-circle')}Envoyer</button>` : ''}<button class="btn sm" id="exp">Télécharger</button></span></div>
          <div class="transfer-tip">${icon('smartphone')}<span><b>Passer du PC au téléphone (ou l'inverse)</b> : sur le premier appareil, ${canShareFiles() ? '<b>Envoyer</b> la sauvegarde par WhatsApp à vous-même' : '<b>Télécharger</b> la sauvegarde puis envoyez-vous le fichier par WhatsApp'}. Sur l'autre appareil, ouvrez l'application puis <b>Restaurer</b> et choisissez ce fichier.</span></div>
          <div class="settings-row"><span class="thumb tone-info">${icon('upload')}</span>
            <span class="body"><b>Restaurer</b><span>Remplace les données par celles d'un fichier</span></span>
            <label class="btn sm secondary">Choisir<input type="file" id="imp" accept="application/json,.json" hidden></label></div>
        </section>
        <section class="card">
          <div class="card-head"><h2>Affichage</h2></div>
          <div class="settings-row"><span class="thumb tone-brand">${icon('sun')}</span>
            <span class="body"><b>Thème</b><span>Clair, sombre ou automatique</span></span>
            <div class="theme-switch">
              <button data-theme="light" class="${theme === 'light' ? 'on' : ''}" aria-label="Clair">${icon('sun')}</button>
              <button data-theme="auto" class="${theme === 'auto' ? 'on' : ''}" aria-label="Automatique">${icon('smartphone')}</button>
              <button data-theme="dark" class="${theme === 'dark' ? 'on' : ''}" aria-label="Sombre">${icon('moon')}</button>
            </div></div>
          <div class="settings-row"><span class="thumb tone-gold">${icon('smartphone')}</span>
            <span class="body"><b>Installer l'application</b><span>Android, PC : menu ⋮ puis « Installer ». iPhone : Partager puis « Sur l'écran d'accueil ».</span></span>
            <button class="btn sm secondary" id="inst">${isStandalone() ? 'Installée' : 'Installer'}</button></div>
        </section>
      </div>
      <p class="muted" style="text-align:center;margin-top:28px;font-size:13px">${esc(BRAND.name)} · version 0.6</p>
    `;
    $('#exp').addEventListener('click', async () => { await exportData(); reglages(); });
    $('#shr')?.addEventListener('click', async () => { await shareData(); reglages(); });
    $$('[data-theme]', view).forEach(b => b.addEventListener('click', () => {
      const t = b.dataset.theme;
      if (t === 'auto') { delete document.documentElement.dataset.theme; try { localStorage.removeItem('theme'); } catch {} }
      else { document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch {} }
      reglages();
    }));
    $('#inst')?.addEventListener('click', () => { if (!isStandalone()) promptInstall(); });
    $('#imp').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data.app !== 'al-abrare-shop') throw new Error('format');
        const n = (data.clients || []).length, k = (data.commandes || []).length;
        if (!await confirmBox('Restaurer cette sauvegarde ?', `${n} client(s) et ${k} commande(s). Les données actuelles seront remplacées.`, 'Restaurer')) return;
        for (const s of DB.STORES) { await DB.clear(s); for (const o of data[s] || []) await DB.put(s, o); }
        toast('Données restaurées');
        location.hash = '#/';
      } catch { toast('Fichier de sauvegarde invalide', 'triangle-alert'); }
      finally { e.target.value = ''; }
    });
  }

  function notFound() {
    view.innerHTML = empty('search', 'Introuvable', "Cet élément n'existe plus.", `<a class="btn" href="#/">Retour à l'accueil</a>`);
  }

  // ================= Navigation =================
  async function route() {
    const [path, qs] = location.hash.slice(1).split('?');
    const params = new URLSearchParams(qs || '');
    const parts = (path || '/').split('/').filter(Boolean);
    $$('.overlay').forEach(o => o.remove());
    document.body.style.overflow = '';
    const tab = { clients: 'clients', commandes: 'commandes', finances: 'finances', reglages: 'reglages' }[parts[0]] || 'accueil';
    $$('[data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
    document.body.classList.toggle('is-form', /^(nouveau|nouvelle)$/.test(parts[1] || '') || (parts[2] || '').startsWith('modifier'));
    try {
      if (parts[0] === 'clients') {
        if (!parts[1]) await listeClients();
        else if (parts[1] === 'nouveau') await formClient();
        else if (parts[2]?.startsWith('modifier')) await formClient(parts[1]);
        else await ficheClient(parts[1]);
      } else if (parts[0] === 'commandes') {
        if (!parts[1]) await listeCommandes(params.get('f') || 'actives');
        else if (parts[1] === 'nouvelle') await formCommande(null, params);
        else if (parts[2] === 'modifier') await formCommande(parts[1], params);
        else await ficheCommande(parts[1]);
      } else if (parts[0] === 'finances') await finances(params);
      else if (parts[0] === 'reglages') await reglages();
      else await accueil();
    } catch (err) {
      console.error(err);
      view.innerHTML = empty('triangle-alert', 'Une erreur est survenue', esc(err.message));
    }
    view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter');
    if (location.hash.includes('#mesures')) $('#mesures')?.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo(0, 0);
  }

  // ================= Démarrage =================
  function boot() {
    const mark = BRAND.logo
      ? `<span class="brand-mark has-logo"><img src="${esc(BRAND.logo)}" alt=""></span>`
      : `<span class="brand-mark">${esc(BRAND.monogram)}</span>`;
    $$('[data-brand]').forEach(el => {
      el.innerHTML = `${mark}<span class="brand-name"><b>${esc(BRAND.name)}</b><small>${esc(BRAND.tagline)}</small></span>`;
    });
    $$('[data-icon]').forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
    $('#fab').addEventListener('click', quickAdd);
    const bar = $('#appbar');
    addEventListener('scroll', () => bar.classList.toggle('scrolled', scrollY > 4), { passive: true });
    renderSideBackup();
    renderSideInstall();
    $('#sideInstall')?.addEventListener('click', promptInstall);
    addEventListener('hashchange', route);
    route();
  }

  let deferredInstall = null;
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; renderSideInstall(); });
  addEventListener('appinstalled', () => { deferredInstall = null; renderSideInstall(); toast('Application installée'); });

  async function promptInstall() {
    if (deferredInstall) {
      deferredInstall.prompt();
      const { outcome } = await deferredInstall.userChoice;
      deferredInstall = null;
      if (outcome === 'accepted') return;
    }
    installGuide();
  }

  function installGuide() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua);
    const android = /Android/.test(ua);
    const firefox = /Firefox\//.test(ua);
    const edge = /Edg\//.test(ua);
    const safariMac = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\//.test(ua);
    let steps;
    if (ios) steps = ['Ouvrez ce site dans <b>Safari</b>.', 'Touchez le bouton <b>Partager</b> (carré avec une flèche vers le haut).', 'Choisissez <b>Sur l\'écran d\'accueil</b>, puis <b>Ajouter</b>.'];
    else if (android) steps = ['Ouvrez ce site dans <b>Chrome</b>.', 'Touchez le menu <b>⋮</b> en haut à droite.', 'Choisissez <b>Installer l\'application</b> (ou « Ajouter à l\'écran d\'accueil »).'];
    else if (firefox) steps = ['Firefox ne sait pas installer les applications sur ordinateur.', 'Ouvrez ce même lien dans <b>Google Chrome</b> ou <b>Microsoft Edge</b> (déjà présent sur Windows).', 'Puis revenez dans Réglages et cliquez <b>Installer</b>.'];
    else if (safariMac) steps = ['Dans Safari, ouvrez le menu <b>Fichier</b>.', 'Choisissez <b>Ajouter au Dock</b>.'];
    else if (edge) steps = ['Cliquez le menu <b>…</b> en haut à droite d\'Edge.', 'Allez dans <b>Applications</b>.', 'Cliquez <b>Installer ce site en tant qu\'application</b>, puis <b>Installer</b>.'];
    else steps = ['Regardez à droite de la barre d\'adresse de Chrome : si une petite icône <b>écran avec une flèche</b> apparaît, cliquez dessus puis <b>Installer</b>.', 'Sinon, cliquez le menu <b>⋮</b> en haut à droite, puis <b>Caster, enregistrer et partager</b>.', 'Cliquez <b>Installer la page en tant qu\'application…</b>, puis <b>Installer</b>.'];
    sheet(`
      <h3>Installer l'application</h3>
      <p>Suivez ces étapes. L'application apparaîtra ensuite sur votre bureau ou votre écran d'accueil et fonctionnera sans internet.</p>
      <ol class="steps">${steps.map(t => `<li><span>${t}</span></li>`).join('')}</ol>
      <div class="actions"><button class="btn" data-close>J'ai compris</button></div>`);
  }

  function renderSideInstall() {
    const el = $('#sideInstall');
    if (!el) return;
    el.hidden = isStandalone();
    el.innerHTML = `${icon('download')}<span>Installer l'application</span>`;
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});

  boot();
})();
