// Al Abrare Shop — gestion de l'atelier de couture
(() => {
  'use strict';

  // ---------- Réglages fixes ----------
  const MESURES = [
    ['cou', 'Tour de cou'],
    ['epaules', 'Épaules'],
    ['poitrine', 'Poitrine'],
    ['taille', 'Taille'],
    ['hanches', 'Hanches'],
    ['longueurManche', 'Longueur manche'],
    ['tourBras', 'Tour de bras'],
    ['poignet', 'Poignet'],
    ['longueurHaut', 'Longueur haut'],
    ['longueurRobe', 'Longueur robe / boubou'],
    ['tourCuisse', 'Tour de cuisse'],
    ['longueurPantalon', 'Longueur pantalon'],
    ['basPantalon', 'Bas du pantalon'],
  ];
  const STATUTS = {
    en_cours: { label: 'En cours', cls: 'st-encours' },
    pret: { label: 'Prêt', cls: 'st-pret' },
    livre: { label: 'Livré', cls: 'st-livre' },
  };

  // ---------- Petits outils ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const view = $('#view');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fcfa = n => new Intl.NumberFormat('fr-FR').format(Math.round(n || 0)) + ' FCFA';
  const today = () => new Date().toISOString().slice(0, 10);
  const dateFr = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const num = v => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };

  const paye = c => (c.paiements || []).reduce((s, p) => s + num(p.montant), 0);
  const reste = c => Math.max(0, num(c.prix) - paye(c));

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function telLink(tel) {
    if (!tel) return '';
    const clean = tel.replace(/[^\d+]/g, '');
    return `<a class="btn small ghost" href="tel:${esc(clean)}">📞 Appeler</a>
            <a class="btn small ghost" href="https://wa.me/${esc(clean.replace(/^\+/, ''))}" target="_blank" rel="noopener">💬 WhatsApp</a>`;
  }

  function statutBadge(s) {
    const st = STATUTS[s] || STATUTS.en_cours;
    return `<span class="badge ${st.cls}">${st.label}</span>`;
  }

  async function load() {
    const [clients, commandes] = await Promise.all([DB.all('clients'), DB.all('commandes')]);
    const byId = Object.fromEntries(clients.map(c => [c.id, c]));
    return { clients, commandes, byId };
  }

  // ---------- Écrans ----------
  async function accueil() {
    const { clients, commandes, byId } = await load();
    const actives = commandes.filter(c => c.statut !== 'livre');
    const prets = commandes.filter(c => c.statut === 'pret');
    const dette = commandes.reduce((s, c) => s + reste(c), 0);
    const t = today();
    const aLivrer = actives
      .filter(c => c.dateLivraison)
      .sort((a, b) => a.dateLivraison.localeCompare(b.dateLivraison))
      .slice(0, 8);

    view.innerHTML = `
      <h1>Bonjour 👋</h1>
      <div class="stats">
        <div class="stat"><b>${clients.length}</b><span>Clients</span></div>
        <div class="stat"><b>${actives.length}</b><span>Commandes en cours</span></div>
        <div class="stat"><b>${prets.length}</b><span>Prêtes à livrer</span></div>
        <div class="stat warn"><b>${fcfa(dette)}</b><span>Reste à encaisser</span></div>
      </div>
      <div class="row gap">
        <a class="btn" href="#/commandes/nouvelle">+ Nouvelle commande</a>
        <a class="btn ghost" href="#/clients/nouveau">+ Nouveau client</a>
      </div>
      <h2>Prochaines livraisons</h2>
      ${aLivrer.length ? `<ul class="list">${aLivrer.map(c => {
        const cl = byId[c.clientId];
        const late = c.dateLivraison < t;
        return `<li><a href="#/commandes/${c.id}">
          <div><b>${esc(c.modele || 'Commande')}</b><small>${esc(cl ? cl.nom : 'Client supprimé')}</small></div>
          <div class="right"><small class="${late ? 'late' : ''}">${late ? '⚠️ En retard · ' : ''}${dateFr(c.dateLivraison)}</small>${statutBadge(c.statut)}</div>
        </a></li>`;
      }).join('')}</ul>` : `<p class="empty">Aucune livraison prévue.</p>`}
    `;
  }

  async function listeClients() {
    const { clients, commandes } = await load();
    clients.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    view.innerHTML = `
      <div class="row between"><h1>Clients</h1><a class="btn" href="#/clients/nouveau">+ Nouveau</a></div>
      <input id="q" class="search" type="search" placeholder="Rechercher un nom ou un téléphone…" autocomplete="off">
      <ul class="list" id="liste"></ul>
    `;
    const render = q => {
      q = q.trim().toLowerCase();
      const items = clients.filter(c => !q || c.nom.toLowerCase().includes(q) || (c.telephone || '').includes(q));
      $('#liste').innerHTML = items.length ? items.map(c => {
        const cmd = commandes.filter(x => x.clientId === c.id);
        const d = cmd.reduce((s, x) => s + reste(x), 0);
        return `<li><a href="#/clients/${c.id}">
          <div><b>${esc(c.nom)}</b><small>${esc(c.telephone || 'Pas de téléphone')}</small></div>
          <div class="right"><small>${cmd.length} commande${cmd.length > 1 ? 's' : ''}</small>${d > 0 ? `<small class="late">Doit ${fcfa(d)}</small>` : ''}</div>
        </a></li>`;
      }).join('') : `<p class="empty">${clients.length ? 'Aucun résultat.' : 'Aucun client pour le moment.'}</p>`;
    };
    render('');
    $('#q').addEventListener('input', e => render(e.target.value));
  }

  async function ficheClient(id) {
    const client = await DB.get('clients', id);
    if (!client) return notFound();
    const commandes = (await DB.all('commandes')).filter(c => c.clientId === id)
      .sort((a, b) => (b.dateCommande || '').localeCompare(a.dateCommande || ''));
    const m = client.mesures || {};
    const mesuresRemplies = MESURES.filter(([k]) => m[k]);
    const dette = commandes.reduce((s, c) => s + reste(c), 0);

    view.innerHTML = `
      <a class="back" href="#/clients">← Clients</a>
      <div class="card">
        <div class="row between"><h1>${esc(client.nom)}</h1><a class="btn small ghost" href="#/clients/${id}/modifier">Modifier</a></div>
        ${client.telephone ? `<p>${esc(client.telephone)}</p>` : ''}
        ${client.adresse ? `<p class="muted">${esc(client.adresse)}</p>` : ''}
        <div class="row gap">${telLink(client.telephone)}</div>
        ${dette > 0 ? `<p class="late"><b>Reste à payer : ${fcfa(dette)}</b></p>` : ''}
      </div>
      <h2>Mesures <small class="muted">(cm)</small></h2>
      ${mesuresRemplies.length ? `<div class="mesures">${mesuresRemplies.map(([k, l]) => `<div><span>${l}</span><b>${esc(m[k])}</b></div>`).join('')}</div>` : `<p class="empty">Aucune mesure enregistrée.</p>`}
      ${client.notes ? `<p class="note">${esc(client.notes)}</p>` : ''}
      <div class="row between"><h2>Commandes</h2><a class="btn small" href="#/commandes/nouvelle?client=${id}">+ Commande</a></div>
      ${commandes.length ? `<ul class="list">${commandes.map(c => `<li><a href="#/commandes/${c.id}">
        <div><b>${esc(c.modele || 'Commande')}</b><small>${dateFr(c.dateCommande)} · ${fcfa(c.prix)}</small></div>
        <div class="right">${statutBadge(c.statut)}${reste(c) > 0 ? `<small class="late">Reste ${fcfa(reste(c))}</small>` : ''}</div>
      </a></li>`).join('')}</ul>` : `<p class="empty">Aucune commande.</p>`}
    `;
  }

  async function formClient(id) {
    const client = id ? await DB.get('clients', id) : { nom: '', telephone: '', adresse: '', notes: '', mesures: {} };
    if (!client) return notFound();
    const m = client.mesures || {};
    view.innerHTML = `
      <a class="back" href="${id ? '#/clients/' + id : '#/clients'}">← Retour</a>
      <h1>${id ? 'Modifier le client' : 'Nouveau client'}</h1>
      <form id="f" class="form">
        <label>Nom complet *<input name="nom" required value="${esc(client.nom)}" autocomplete="off"></label>
        <label>Téléphone<input name="telephone" type="tel" inputmode="tel" value="${esc(client.telephone)}" placeholder="+227 90 00 00 00"></label>
        <label>Adresse / quartier<input name="adresse" value="${esc(client.adresse)}"></label>
        <fieldset>
          <legend>Mesures (cm)</legend>
          <div class="grid2">
            ${MESURES.map(([k, l]) => `<label>${l}<input name="m_${k}" inputmode="decimal" value="${esc(m[k] || '')}"></label>`).join('')}
          </div>
        </fieldset>
        <label>Notes<textarea name="notes" rows="3" placeholder="Préférences, remarques…">${esc(client.notes)}</textarea></label>
        <div class="row gap">
          <button class="btn" type="submit">Enregistrer</button>
          ${id ? '<button class="btn danger ghost" type="button" id="suppr">Supprimer</button>' : ''}
        </div>
      </form>
    `;
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const mesures = {};
      MESURES.forEach(([k]) => { const v = fd.get('m_' + k).trim(); if (v) mesures[k] = v; });
      const obj = {
        ...client,
        id: id || DB.uid(),
        nom: fd.get('nom').trim(),
        telephone: fd.get('telephone').trim(),
        adresse: fd.get('adresse').trim(),
        notes: fd.get('notes').trim(),
        mesures,
        createdAt: client.createdAt || new Date().toISOString(),
      };
      await DB.put('clients', obj);
      toast('Client enregistré');
      location.hash = '#/clients/' + obj.id;
    });
    if (id) $('#suppr').addEventListener('click', async () => {
      const cmds = (await DB.all('commandes')).filter(c => c.clientId === id);
      const msg = cmds.length
        ? `Supprimer ${client.nom} et ses ${cmds.length} commande(s) ? Cette action est définitive.`
        : `Supprimer ${client.nom} ? Cette action est définitive.`;
      if (!confirm(msg)) return;
      for (const c of cmds) await DB.del('commandes', c.id);
      await DB.del('clients', id);
      toast('Client supprimé');
      location.hash = '#/clients';
    });
  }

  async function listeCommandes(filtre = 'actives') {
    const { commandes, byId } = await load();
    const filtres = {
      actives: ['En cours', c => c.statut !== 'livre'],
      pret: ['Prêtes', c => c.statut === 'pret'],
      dettes: ['Impayées', c => reste(c) > 0],
      toutes: ['Toutes', () => true],
    };
    const [, fn] = filtres[filtre] || filtres.actives;
    const items = commandes.filter(fn).sort((a, b) =>
      (a.dateLivraison || '9999').localeCompare(b.dateLivraison || '9999'));
    const t = today();
    view.innerHTML = `
      <div class="row between"><h1>Commandes</h1><a class="btn" href="#/commandes/nouvelle">+ Nouvelle</a></div>
      <div class="chips">${Object.entries(filtres).map(([k, [l]]) =>
        `<a class="chip ${k === filtre ? 'on' : ''}" href="#/commandes?f=${k}">${l}</a>`).join('')}</div>
      ${items.length ? `<ul class="list">${items.map(c => {
        const cl = byId[c.clientId];
        const late = c.statut !== 'livre' && c.dateLivraison && c.dateLivraison < t;
        return `<li><a href="#/commandes/${c.id}">
          <div><b>${esc(c.modele || 'Commande')}</b><small>${esc(cl ? cl.nom : 'Client supprimé')}</small>
            <small class="${late ? 'late' : ''}">Livraison : ${dateFr(c.dateLivraison)}</small></div>
          <div class="right">${statutBadge(c.statut)}<small>${fcfa(c.prix)}</small>${reste(c) > 0 ? `<small class="late">Reste ${fcfa(reste(c))}</small>` : '<small class="ok">Soldé</small>'}</div>
        </a></li>`;
      }).join('')}</ul>` : `<p class="empty">Aucune commande ici.</p>`}
    `;
  }

  async function ficheCommande(id) {
    const c = await DB.get('commandes', id);
    if (!c) return notFound();
    const cl = await DB.get('clients', c.clientId);
    const r = reste(c);
    view.innerHTML = `
      <a class="back" href="#/commandes">← Commandes</a>
      <div class="card">
        <div class="row between"><h1>${esc(c.modele || 'Commande')}</h1><a class="btn small ghost" href="#/commandes/${id}/modifier">Modifier</a></div>
        <p>${cl ? `<a href="#/clients/${cl.id}">👤 ${esc(cl.nom)}</a>` : 'Client supprimé'}</p>
        ${c.tissu ? `<p class="muted">Tissu : ${esc(c.tissu)}</p>` : ''}
        <p class="muted">Commandé le ${dateFr(c.dateCommande)} · Livraison ${dateFr(c.dateLivraison)}</p>
        <div class="statuts">${Object.entries(STATUTS).map(([k, s]) =>
          `<button class="chip ${c.statut === k ? 'on ' + s.cls : ''}" data-statut="${k}">${s.label}</button>`).join('')}</div>
      </div>
      <div class="stats three">
        <div class="stat"><b>${fcfa(c.prix)}</b><span>Prix</span></div>
        <div class="stat"><b>${fcfa(paye(c))}</b><span>Payé</span></div>
        <div class="stat ${r > 0 ? 'warn' : 'good'}"><b>${fcfa(r)}</b><span>Reste</span></div>
      </div>
      <h2>Paiements</h2>
      ${(c.paiements || []).length ? `<ul class="list compact">${c.paiements.map((p, i) => `<li><div>
        <div><b>${fcfa(p.montant)}</b><small>${dateFr(p.date)}${i === 0 ? ' · avance' : ''}</small></div>
        <button class="btn small ghost danger" data-delpay="${i}" aria-label="Supprimer ce paiement">✕</button>
      </div></li>`).join('')}</ul>` : `<p class="empty">Aucun paiement.</p>`}
      ${r > 0 ? `<form id="pay" class="row gap inline">
        <input name="montant" inputmode="numeric" placeholder="Montant reçu" required>
        <button class="btn" type="submit">+ Encaisser</button>
        <button class="btn ghost" type="button" id="solde">Tout payé (${fcfa(r)})</button>
      </form>` : ''}
      ${c.notes ? `<h2>Notes</h2><p class="note">${esc(c.notes)}</p>` : ''}
    `;
    const save = async msg => { await DB.put('commandes', c); toast(msg); ficheCommande(id); };
    view.querySelectorAll('[data-statut]').forEach(b => b.addEventListener('click', () => {
      c.statut = b.dataset.statut; save('Statut : ' + STATUTS[c.statut].label);
    }));
    view.querySelectorAll('[data-delpay]').forEach(b => b.addEventListener('click', () => {
      if (!confirm('Supprimer ce paiement ?')) return;
      c.paiements.splice(+b.dataset.delpay, 1); save('Paiement supprimé');
    }));
    const pay = $('#pay');
    if (pay) {
      pay.addEventListener('submit', e => {
        e.preventDefault();
        const m = num(new FormData(pay).get('montant'));
        if (m <= 0) return toast('Montant invalide');
        (c.paiements ||= []).push({ montant: m, date: today() });
        save('Paiement enregistré');
      });
      $('#solde').addEventListener('click', () => {
        (c.paiements ||= []).push({ montant: r, date: today() });
        save('Commande soldée');
      });
    }
  }

  async function formCommande(id, params) {
    const clients = (await DB.all('clients')).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    if (!clients.length) {
      view.innerHTML = `<h1>Nouvelle commande</h1><p class="empty">Ajoutez d'abord un client.</p>
        <a class="btn" href="#/clients/nouveau">+ Nouveau client</a>`;
      return;
    }
    const c = id ? await DB.get('commandes', id) : {
      clientId: params.get('client') || '', modele: '', tissu: '', prix: '',
      paiements: [], dateCommande: today(), dateLivraison: '', statut: 'en_cours', notes: '',
    };
    if (!c) return notFound();
    view.innerHTML = `
      <a class="back" href="${id ? '#/commandes/' + id : '#/commandes'}">← Retour</a>
      <h1>${id ? 'Modifier la commande' : 'Nouvelle commande'}</h1>
      <form id="f" class="form">
        <label>Client *<select name="clientId" required>
          <option value="">— Choisir —</option>
          ${clients.map(x => `<option value="${x.id}" ${x.id === c.clientId ? 'selected' : ''}>${esc(x.nom)}${x.telephone ? ' · ' + esc(x.telephone) : ''}</option>`).join('')}
        </select></label>
        <label>Modèle *<input name="modele" required value="${esc(c.modele)}" placeholder="Ex : Grand boubou, robe pagne…"></label>
        <label>Tissu<input name="tissu" value="${esc(c.tissu)}" placeholder="Ex : Bazin riche apporté par le client"></label>
        <div class="grid2">
          <label>Prix (FCFA) *<input name="prix" required inputmode="numeric" value="${esc(c.prix)}"></label>
          ${id ? '' : '<label>Avance payée (FCFA)<input name="avance" inputmode="numeric" placeholder="0"></label>'}
          <label>Date de commande<input name="dateCommande" type="date" value="${esc(c.dateCommande)}"></label>
          <label>Date de livraison<input name="dateLivraison" type="date" value="${esc(c.dateLivraison)}"></label>
        </div>
        <label>Notes<textarea name="notes" rows="3" placeholder="Détails du modèle, broderie…">${esc(c.notes)}</textarea></label>
        <div class="row gap">
          <button class="btn" type="submit">Enregistrer</button>
          ${id ? '<button class="btn danger ghost" type="button" id="suppr">Supprimer</button>' : ''}
        </div>
      </form>
    `;
    $('#f').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const obj = {
        ...c,
        id: id || DB.uid(),
        clientId: fd.get('clientId'),
        modele: fd.get('modele').trim(),
        tissu: fd.get('tissu').trim(),
        prix: num(fd.get('prix')),
        dateCommande: fd.get('dateCommande') || today(),
        dateLivraison: fd.get('dateLivraison'),
        notes: fd.get('notes').trim(),
        createdAt: c.createdAt || new Date().toISOString(),
      };
      if (!id) {
        const av = num(fd.get('avance'));
        obj.paiements = av > 0 ? [{ montant: av, date: obj.dateCommande }] : [];
      }
      await DB.put('commandes', obj);
      toast('Commande enregistrée');
      location.hash = '#/commandes/' + obj.id;
    });
    if (id) $('#suppr').addEventListener('click', async () => {
      if (!confirm('Supprimer cette commande ? Cette action est définitive.')) return;
      await DB.del('commandes', id);
      toast('Commande supprimée');
      location.hash = '#/commandes';
    });
  }

  async function reglages() {
    view.innerHTML = `
      <h1>Réglages</h1>
      <div class="card">
        <h2>Sauvegarde</h2>
        <p class="muted">Vos données sont enregistrées uniquement sur cet appareil. Faites une sauvegarde régulièrement et gardez le fichier en lieu sûr (WhatsApp, Google Drive, clé USB).</p>
        <div class="row gap">
          <button class="btn" id="exp">⬇️ Sauvegarder</button>
          <label class="btn ghost">⬆️ Restaurer<input type="file" id="imp" accept="application/json,.json" hidden></label>
        </div>
      </div>
      <div class="card">
        <h2>Installer l'application</h2>
        <p class="muted"><b>Android / PC (Chrome, Edge) :</b> bouton « Installer » en haut, ou menu ⋮ puis « Installer l'application ».<br>
        <b>iPhone (Safari) :</b> bouton Partager puis « Sur l'écran d'accueil ».</p>
      </div>
      <p class="muted small">Al Abrare Shop · version 0.1</p>
    `;
    $('#exp').addEventListener('click', async () => {
      const data = { app: 'al-abrare-shop', version: 1, date: new Date().toISOString() };
      for (const s of DB.STORES) data[s] = await DB.all(s);
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `al-abrare-sauvegarde-${today()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('Sauvegarde créée');
    });
    $('#imp').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data.app !== 'al-abrare-shop') throw new Error('format');
        const n = (data.clients || []).length, k = (data.commandes || []).length;
        if (!confirm(`Restaurer ${n} client(s) et ${k} commande(s) ? Les données actuelles seront remplacées.`)) return;
        for (const s of DB.STORES) {
          await DB.clear(s);
          for (const o of data[s] || []) await DB.put(s, o);
        }
        toast('Données restaurées');
        location.hash = '#/';
      } catch {
        toast('Fichier de sauvegarde invalide');
      } finally {
        e.target.value = '';
      }
    });
  }

  function notFound() {
    view.innerHTML = `<p class="empty">Élément introuvable.</p><a class="btn" href="#/">Retour à l'accueil</a>`;
  }

  // ---------- Navigation ----------
  async function route() {
    const [path, qs] = location.hash.slice(1).split('?');
    const params = new URLSearchParams(qs || '');
    const parts = (path || '/').split('/').filter(Boolean);
    const tab = { clients: 'clients', commandes: 'commandes', reglages: 'reglages' }[parts[0]] || 'accueil';
    document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
    try {
      if (parts[0] === 'clients') {
        if (!parts[1]) await listeClients();
        else if (parts[1] === 'nouveau') await formClient();
        else if (parts[2] === 'modifier') await formClient(parts[1]);
        else await ficheClient(parts[1]);
      } else if (parts[0] === 'commandes') {
        if (!parts[1]) await listeCommandes(params.get('f') || 'actives');
        else if (parts[1] === 'nouvelle') await formCommande(null, params);
        else if (parts[2] === 'modifier') await formCommande(parts[1], params);
        else await ficheCommande(parts[1]);
      } else if (parts[0] === 'reglages') {
        await reglages();
      } else {
        await accueil();
      }
    } catch (err) {
      console.error(err);
      view.innerHTML = `<p class="empty">Une erreur est survenue : ${esc(err.message)}</p>`;
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();

  // ---------- Installation (PWA) ----------
  let deferred;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e; $('#installBtn').hidden = false;
  });
  $('#installBtn').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt(); await deferred.userChoice; deferred = null; $('#installBtn').hidden = true;
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
