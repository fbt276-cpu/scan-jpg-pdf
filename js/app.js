// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/app.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.5.0
// Date de création  : 2026-12-19 12:15
// Langage           : JavaScript (ES2020)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Écran : photos, commentaires, brouillon, génération, partage, paramètres
// ------------------------------------------------------------
// Historique des versions :
//   v1.5.0 - 2026-12-23 22:19 - Version Pro : identité (nom, adresse, SIREN/SIRET, téléphone), aucun logo, place selon la formule ;
//                               date toujours celle du jour (demande de François du 2026-12-23), plus gardée dans le brouillon
//   v1.4.0 - 2026-12-23 21:59 - Clé de l'appareil (identifiant, copie) ; version Pro ouverte aux clés valables, vente fermée
//                               (NXT.VENTE_OUVERTE) : achat et prix masqués ; la demande de clé contient la clé de l'appareil
//   v1.3.2 - 2026-12-21 21:45 - Mise à jour signalée (bannière, roue dentée), installée seulement au bouton
//   v1.3.1 - 2026-12-21 21:30 - Version Pro grisée (NXT.VERSION_PRO) ; clé payante : demande du tarif dans le message
//   v1.3.0 - 2026-12-21 20:55 - Paramètres, notice, version Pro (logo par licence), 1 photo par page par défaut,
//                               demande de clé par e-mail, iPhone et iPad exclus (avertissement)
//   v1.2.0 - 2026-12-19 13:58 - Messagerie aussi sur téléphone, échec du partage signalé
//   v1.1.0 - 2026-12-19 13:37 - Choix de la messagerie (Gmail par défaut)
//   v1.0.0 - 2026-12-19 12:15 - Création
// ============================================================
self.NXT = self.NXT || {};
(() => {
  const $ = (id) => document.getElementById(id);
  const CHAMPS = ['titre', 'auteur', 'commentaire'];   // la date n'est plus saisie : toujours celle du jour
  const photos = [];          // { id, nom, commentaire, largeur, hauteur, octets, url }
  let occupe = false, stockageActif = true, minuterie = null, urlPdf = null, fichierPdf = null;

  console.info(`NEXXAT - SCAN JPG PDF\n${NXT.STATUT}`);
  $('version').textContent = NXT.VERSION;
  $('statut').textContent = NXT.STATUT;
  // iPhone et iPad exclus (décision du 2026-12-21) : avertissement permanent, l'application reste utilisable
  // (l'iPad récent se présente comme un Mac : on le reconnaît à son écran tactile)
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) $('non-pris').hidden = false;

  // ---------- Messages ----------
  let finMessage = null;
  function message(texte, duree = 6000) {
    // Une fenêtre ouverte couvre toute la page : le message doit être placé dedans pour être vu
    (document.querySelector('dialog[open]') || document.body).append($('message'));
    $('message').textContent = texte;
    $('message').hidden = false;
    clearTimeout(finMessage);
    finMessage = setTimeout(() => { $('message').hidden = true; }, duree);
  }

  function confirmer(titre, texte, action) {
    $('t-confirmer').textContent = titre;
    $('p-confirmer').textContent = texte;
    $('b-oui').textContent = action;
    const d = $('d-confirmer');
    d.returnValue = 'non';
    d.showModal();
    return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'oui'), { once: true }));
  }

  function aujourdhui() {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  // Date affichée : celle du jour, remise à jour quand l'application revient à l'écran (passage de minuit)
  const afficherDate = () => { $('date').textContent = aujourdhui().split('-').reverse().join('/'); };
  afficherDate();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) afficherDate(); });

  // ---------- Brouillon ----------
  function lireFormulaire() {
    const r = { format: Number(document.querySelector('input[name=format]:checked').value) };
    for (const c of CHAMPS) r[c] = $(c).value;
    r.date = aujourdhui();                    // date du PDF : le jour où il est fabriqué
    return r;
  }

  function erreurStockage(e) {
    console.error(e);
    if (stockageActif) message("Le brouillon ne peut pas être enregistré (mémoire pleine ou navigation privée). Génère le PDF avant de fermer la page.", 12000);
    stockageActif = false;
  }

  async function enregistrer() {
    clearTimeout(minuterie);
    minuterie = null;
    if (!stockageActif) return;
    const rapport = lireFormulaire();
    rapport.photos = photos.map(({ id, nom, commentaire, largeur, hauteur }) => ({ id, nom, commentaire, largeur, hauteur }));
    try { await NXT.stockage.ecrireRapport(rapport); } catch (e) { erreurStockage(e); }
  }

  function modifie() {
    actualiser();
    clearTimeout(minuterie);
    minuterie = setTimeout(enregistrer, 400);
  }

  // Android peut fermer la page pendant la prise de vue : on enregistre avant de la quitter
  document.addEventListener('visibilitychange', () => { if (document.hidden && minuterie) enregistrer(); });
  window.addEventListener('pagehide', () => { if (minuterie) enregistrer(); });

  // ---------- Affichage ----------
  function actualiser() {
    const n = photos.length;
    $('compteur').textContent = n ? `(${n})` : '';
    const vide = !n && !$('commentaire').value.trim();
    $('b-generer').disabled = occupe || vide;
    for (const id of ['b-prendre', 'b-choisir', 'b-nouveau']) $(id).disabled = occupe;
    if (!occupe) $('etat').textContent = vide ? 'Ajoute une photo ou un commentaire pour commencer.' : '';
    [...$('photos').children].forEach((li, i) => {
      li.querySelector('.numero').textContent = `Photo ${i + 1}`;
      li.querySelector('img').alt = `Photo ${i + 1}`;
      li.querySelectorAll('button').forEach((b) => { b.disabled = occupe; });
      li.querySelector('[data-action=monter]').disabled = occupe || i === 0;
      li.querySelector('[data-action=descendre]').disabled = occupe || i === n - 1;
    });
  }

  function apercu(p, img) {
    if (p.url) URL.revokeObjectURL(p.url);
    p.url = URL.createObjectURL(new Blob([p.octets], { type: 'image/jpeg' }));
    img.src = p.url;
  }

  function afficherPhoto(p) {
    const li = $('modele-photo').content.firstElementChild.cloneNode(true);
    li.dataset.id = p.id;
    const zone = li.querySelector('textarea');
    zone.value = p.commentaire;
    zone.addEventListener('input', () => { p.commentaire = zone.value; modifie(); });
    apercu(p, li.querySelector('img'));
    $('photos').append(li);
  }

  // ---------- Photos ----------
  async function travail(action) {
    if (occupe) return;
    occupe = true;
    actualiser();
    try { await action(); } finally { occupe = false; actualiser(); }
  }

  const ajouter = (fichiers) => travail(async () => {
    const refus = [];
    for (let i = 0; i < fichiers.length; i++) {
      $('etat').textContent = `Préparation de la photo ${i + 1} sur ${fichiers.length}…`;
      const f = fichiers[i];
      let image;
      try { image = await NXT.images.preparer(f); } catch (e) { console.warn(f.name, e); refus.push(f.name); continue; }
      const p = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, nom: f.name, commentaire: '', ...image };
      if (stockageActif) {
        try { await NXT.stockage.ecrireImage(p.id, p.octets); } catch (e) { erreurStockage(e); }
      }
      photos.push(p);
      afficherPhoto(p);
      await enregistrer();
    }
    if (refus.length) message(`Format non lu par ce navigateur, photo non ajoutée : ${refus.join(', ')}. Utilise du JPG ou du PNG.`, 12000);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  });

  $('photos').addEventListener('click', async (e) => {
    const bouton = e.target.closest('button[data-action]');
    if (!bouton || occupe) return;
    const li = bouton.closest('li');
    const i = photos.findIndex((p) => p.id === li.dataset.id);
    const p = photos[i];
    switch (bouton.dataset.action) {
      case 'monter':
      case 'descendre': {
        const j = bouton.dataset.action === 'monter' ? i - 1 : i + 1;
        if (!photos[j]) return;
        [photos[i], photos[j]] = [photos[j], photos[i]];
        if (j < i) li.previousElementSibling.before(li); else li.nextElementSibling.after(li);
        modifie();
        if (!bouton.disabled) bouton.focus();
        li.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'tourner':
        await travail(async () => {
          try { Object.assign(p, await NXT.images.tourner(p.octets)); } catch (err) { console.error(err); message("La photo n'a pas pu être tournée."); return; }
          apercu(p, li.querySelector('img'));
          if (stockageActif) {
            try { await NXT.stockage.ecrireImage(p.id, p.octets); } catch (err) { erreurStockage(err); }
          }
          await enregistrer();
        });
        break;
      case 'supprimer':
        if (!await confirmer(`Supprimer la photo ${i + 1} ?`, 'La photo et son commentaire seront retirés du document.', 'Supprimer')) return;
        photos.splice(photos.indexOf(p), 1);
        URL.revokeObjectURL(p.url);
        li.remove();
        modifie();
        await enregistrer();
        if (stockageActif) NXT.stockage.supprimerImage(p.id).catch(erreurStockage);
        break;
    }
  });

  for (const [bouton, champ] of [['b-prendre', 'f-prendre'], ['b-choisir', 'f-choisir']]) {
    $(bouton).addEventListener('click', () => $(champ).click());
    $(champ).addEventListener('change', () => {
      const fichiers = [...$(champ).files];
      $(champ).value = '';      // permet de reprendre le même fichier
      if (fichiers.length) ajouter(fichiers);
    });
  }

  // Dépôt accepté sur toute la page : un fichier lâché à côté n'ouvre pas la photo à la place de l'application
  document.addEventListener('dragover', (e) => {
    if (![...e.dataTransfer.types].includes('Files')) return;
    e.preventDefault();
    $('depot').classList.add('survol');
  });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('depot').classList.remove('survol'); });
  document.addEventListener('drop', (e) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    $('depot').classList.remove('survol');
    ajouter([...e.dataTransfer.files]);
  });

  // ---------- PDF ----------
  $('b-generer').addEventListener('click', () => travail(async () => {
    $('etat').textContent = 'Fabrication du PDF…';
    let r;
    // Version Pro : logo et identité de l'utilisateur seulement si la licence est valable aujourd'hui, sur cet appareil
    const licence = NXT.licence.etat();
    const pro = NXT.licence.pourPdf(licence);
    try {
      r = await NXT.pdf.generer(lireFormulaire(), photos, (i, n) => { $('etat').textContent = `Fabrication du PDF : photo ${i} sur ${n}…`; }, pro);
    } catch (e) {
      console.error(e);
      message("Le PDF n'a pas pu être fabriqué. Essaie avec moins de photos.", 12000);
      return;
    }
    if (urlPdf) URL.revokeObjectURL(urlPdf);
    fichierPdf = new File([r.blob], r.nom, { type: 'application/pdf' });
    urlPdf = URL.createObjectURL(fichierPdf);
    $('a-telecharger').href = $('a-ouvrir').href = urlPdf;
    $('a-telecharger').download = r.nom;
    const taille = r.blob.size / 1048576;
    $('resume').textContent = `${r.nom} : ${r.pages} page${r.pages > 1 ? 's' : ''}, ${taille.toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} Mo.`;
    const avis = [];
    if (r.retires) avis.push(`${r.retires} caractère${r.retires > 1 ? 's' : ''} non imprimable${r.retires > 1 ? 's' : ''} (émojis) : absent${r.retires > 1 ? 's' : ''} du PDF.`);
    if (!licence.valide && licence.d && NXT.licence.logo()) avis.push(`${licence.raison} Le PDF porte le logo NEXXAT.`);
    $('avis').hidden = !avis.length;
    $('avis').textContent = avis.join(' ');
    const partage = Boolean(navigator.canShare && navigator.canShare({ files: [fichierPdf] }));
    $('b-partager').hidden = !partage;
    $('d-pdf').showModal();
  }));

  $('b-partager').addEventListener('click', async () => {
    const debut = Date.now();
    const secours = 'Utilise « Préparer un e-mail » ou « Télécharger ».';
    // Certains navigateurs ne répondent rien : la page garde alors l'écran, aucun menu de partage n'est ouvert
    const attente = setTimeout(() => {
      if (!document.hidden && document.hasFocus()) message(`Le menu de partage ne s'est pas ouvert. ${secours}`, 15000);
    }, 4000);
    try { await navigator.share({ files: [fichierPdf] }); } catch (e) {
      console.warn('Partage', e);
      // Une annulation par l'utilisateur prend du temps ; un refus immédiat est une panne du navigateur
      if (e.name !== 'AbortError' || Date.now() - debut < 700) message(`Le partage a échoué (${e.name}). ${secours}`, 15000);
    } finally { clearTimeout(attente); }
  });
  $('b-fermer').addEventListener('click', () => $('d-pdf').close());

  // ---------- E-mail ----------
  const CLE_MESSAGERIE = 'nexxat.scan_jpg_pdf.messagerie';
  try {
    const choix = localStorage.getItem(CLE_MESSAGERIE);
    if ([...$('messagerie').options].some((o) => o.value === choix)) $('messagerie').value = choix;
  } catch { /* stockage refusé : Gmail reste proposé */ }
  $('messagerie').addEventListener('change', () => {
    try { localStorage.setItem(CLE_MESSAGERIE, $('messagerie').value); } catch { /* choix non mémorisé */ }
  });

  // destinataire : vide pour l'envoi du PDF (choisi dans la messagerie), adresse NEXXAT pour une demande de clé
  function lienMessage(messagerie, sujet, corps, destinataire = '') {
    const s = encodeURIComponent(sujet), c = encodeURIComponent(corps), a = encodeURIComponent(destinataire);
    const pour = destinataire ? `&to=${a}` : '';
    switch (messagerie) {
      case 'gmail':
        // Android : application Gmail directement, sinon Gmail dans le navigateur
        if (/Android/i.test(navigator.userAgent)) {
          const site = encodeURIComponent(`https://mail.google.com/mail/?view=cm&fs=1${pour}&su=${s}&body=${c}`);
          return `intent:${a}?subject=${s}&body=${c}#Intent;scheme=mailto;package=com.google.android.gm;S.browser_fallback_url=${site};end`;
        }
        return `https://mail.google.com/mail/?view=cm&fs=1${pour}&su=${s}&body=${c}`;
      case 'outlook': return `https://outlook.live.com/mail/0/deeplink/compose?subject=${s}&body=${c}${pour}`;
      case 'yahoo': return `https://compose.mail.yahoo.com/?subject=${s}&body=${c}${pour}`;
      default: return `mailto:${a}?subject=${s}&body=${c}`;
    }
  }

  function ouvrirMessage(href, attente = 0) {
    const lien = document.createElement('a');
    lien.href = href;
    if (lien.protocol !== 'https:') {
      setTimeout(() => lien.click(), attente);  // laisse partir un éventuel téléchargement
    } else {
      lien.target = '_blank';                   // tout de suite, sinon l'onglet est bloqué comme publicité
      lien.rel = 'noopener';
      lien.click();
    }
  }

  $('b-email').addEventListener('click', () => {
    $('a-telecharger').click();
    const sujet = $('titre').value.trim() || 'Rapport photo';
    const corps = `Bonjour,\r\n\r\nVeuillez trouver ci-joint le document « ${sujet} » (${fichierPdf.name}).\r\n\r\nCordialement,\r\n${$('auteur').value.trim()}`;
    ouvrirMessage(lienMessage($('messagerie').value, sujet, corps), 800);
  });

  // Demande d'une clé de la version Pro : message prérempli vers NEXXAT, dans la messagerie choisie (Gmail par défaut)
  $('b-demander').hidden = !NXT.EMAIL_LICENCE;
  // Clé de l'appareil créée au premier démarrage (une fois pour toutes) ; l'écran se met à jour quand elle est prête
  NXT.appareil.preparer().then(() => { if ($('d-parametres').open) afficherParametres(); });
  $('b-demander').addEventListener('click', () => {
    const sujet = 'Demande de clé de licence - Scan JPG PDF (version Pro)';
    const corps = 'Bonjour,\r\n\r\nJe souhaite acheter une clé de licence pour la version Pro de Scan JPG PDF (mon logo dans les PDF). Pouvez-vous m’indiquer le tarif ?\r\n\r\n'
      + 'Société ou nom du titulaire : \r\nDurée souhaitée : \r\n\r\n'
      + `Clé de mon appareil (identifiant ${NXT.appareil.identifiant()}) :\r\n${NXT.appareil.texte()}\r\n\r\n`
      + `Cordialement,\r\n${$('auteur').value.trim()}`;
    ouvrirMessage(lienMessage($('messagerie').value, sujet, corps, NXT.EMAIL_LICENCE));
  });

  $('b-nouveau').addEventListener('click', async () => {
    if (!await confirmer('Commencer un nouveau document ?', "Les photos et les commentaires actuels seront effacés. Vérifie que ton PDF est bien enregistré.", 'Tout effacer')) return;
    clearTimeout(minuterie);
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    photos.length = 0;
    $('photos').replaceChildren();
    $('titre').value = $('commentaire').value = '';      // l'auteur est conservé
    afficherDate();
    document.querySelector('input[name=format][value="1"]').checked = true;   // réglage de départ
    if (stockageActif) { try { await NXT.stockage.vider(); } catch (e) { erreurStockage(e); } }
    await enregistrer();
    actualiser();
    window.scrollTo(0, 0);
  });

  // ---------- Paramètres et notice ----------
  function afficherParametres() {
    const e = NXT.licence.etat(), logo = NXT.licence.logo();
    $('etat-licence').textContent = NXT.licence.resume(e);
    $('zone-logo').hidden = !e.valide;
    $('b-logo').textContent = logo ? 'Changer de logo' : 'Choisir un logo';
    $('b-logo-nexxat').hidden = !logo;
    if (logo) $('img-logo').src = logo.url;
    $('img-logo').hidden = !logo;
    const id = NXT.licence.identite();
    for (const k of CHAMPS_IDENTITE) $(`id-${k}`).value = id[k];
    $('sans-logo').checked = id.sansLogo;
    $('p-place-identite').textContent = !e.valide ? ''
      : e.d.formule === 'annuelle' ? "Licence annuelle : ces informations s'affichent en haut à droite de la première page ; le pied de page reste celui de NEXXAT."
        : 'Ces informations forment le pied de page de chaque page ; la mention NEXXAT reste, en petit, en dernière ligne.';
    $('b-retirer-licence').hidden = !NXT.licence.presente();
    appliquerVente();
    $('id-appareil').textContent = NXT.appareil.identifiant() || 'indisponible dans ce navigateur (navigation privée ?)';
    $('b-copier-appareil').disabled = !NXT.appareil.texte();
    if ($('maj').hidden) $('etat-maj').textContent = `Version installée : ${NXT.VERSION}.`;
  }

  // Vente de la version Pro fermée tant que NXT.VENTE_OUVERTE est faux (décision du 2026-12-23) : ni achat ni prix affichés ;
  // une clé valable (essai, NEXXAT) marche quand même
  function appliquerVente() {
    const ouverte = NXT.VENTE_OUVERTE === true;
    $('zone-vente').hidden = $('notice-payante').hidden = $('ligne-achat').hidden = !ouverte;
    $('p-fermee').hidden = $('notice-fermee').hidden = ouverte;
  }
  appliquerVente();

  // Identité de l'utilisateur (version Pro) : enregistrée dès qu'une case est quittée
  const CHAMPS_IDENTITE = ['nom', 'adresse', 'siren', 'telephone'];
  function enregistrerIdentite() {
    const v = { sansLogo: $('sans-logo').checked };
    for (const k of CHAMPS_IDENTITE) v[k] = $(`id-${k}`).value;
    try {
      const r = NXT.licence.enregistrerIdentite(v);
      for (const k of CHAMPS_IDENTITE) $(`id-${k}`).value = r[k];
    } catch (err) { message(err.message, 10000); }
  }
  for (const k of CHAMPS_IDENTITE) $(`id-${k}`).addEventListener('change', enregistrerIdentite);
  $('sans-logo').addEventListener('change', enregistrerIdentite);

  // Clé de l'appareil : copiée pour être envoyée à NEXXAT avec la demande de clé de licence
  $('b-copier-appareil').addEventListener('click', async () => {
    const texte = NXT.appareil.texte();
    if (!texte) return;
    try {
      await navigator.clipboard.writeText(texte);
      message(`Clé de cet appareil (${NXT.appareil.identifiant()}) copiée : colle-la dans ton message à NEXXAT.`);
    } catch {
      $('cle').value = texte;                 // presse-papiers refusé : le texte est mis dans la case, prêt à copier à la main
      $('cle').select();
      message('Copie automatique refusée par ce navigateur : la clé de cet appareil est dans la case « Clé de licence », copie-la à la main.', 10000);
    }
  });

  $('b-parametres').addEventListener('click', () => { afficherParametres(); $('d-parametres').showModal(); });
  $('b-fermer-parametres').addEventListener('click', () => $('d-parametres').close());
  for (const id of ['b-notice', 'b-notice-bas']) {
    $(id).addEventListener('click', () => { $('d-notice').showModal(); $('d-notice').scrollTop = 0; });
  }
  $('b-fermer-notice').addEventListener('click', () => $('d-notice').close());

  $('b-activer').addEventListener('click', () => {
    try {
      const e = NXT.licence.enregistrer($('cle').value);
      $('cle').value = '';
      afficherParametres();
      message(`Licence ${e.d.numero} activée.${NXT.licence.logo() ? '' : ' Choisis maintenant ton logo.'}`);
    } catch (err) { message(err.message, 10000); }
  });

  $('b-retirer-licence').addEventListener('click', async () => {
    if (!await confirmer('Retirer la licence ?', "Le PDF reprendra le logo NEXXAT sur cet appareil. Garde ta clé pour l'activer plus tard.", 'Retirer')) return;
    NXT.licence.retirer();
    afficherParametres();
  });

  $('b-logo').addEventListener('click', () => $('f-logo').click());
  $('f-logo').addEventListener('change', async () => {
    const fichier = $('f-logo').files[0];
    $('f-logo').value = '';
    if (!fichier) return;
    try {
      await NXT.licence.enregistrerLogo(fichier);
      afficherParametres();
      message('Logo enregistré : il apparaîtra dans les prochains PDF.');
    } catch (err) { console.warn(err); message(err.message, 10000); }
  });

  $('b-logo-nexxat').addEventListener('click', async () => {
    if (!await confirmer('Revenir au logo NEXXAT ?', 'Ton logo est retiré de cet appareil. La licence reste active.', 'Revenir')) return;
    NXT.licence.retirerLogo();
    afficherParametres();
  });

  // ---------- Démarrage ----------
  for (const c of CHAMPS) $(c).addEventListener('input', modifie);
  document.querySelectorAll('input[name=format]').forEach((r) => r.addEventListener('change', modifie));

  travail(async () => {
    afficherDate();
    try {
      const { rapport, images } = await NXT.stockage.lire();
      if (!rapport) return;
      for (const c of CHAMPS) $(c).value = rapport[c] || '';
      const choix = document.querySelector(`input[name=format][value="${rapport.format}"]`);
      if (choix) choix.checked = true;
      for (const p of rapport.photos) {
        if (!images.has(p.id)) continue;
        const photo = { ...p, octets: images.get(p.id) };
        images.delete(p.id);
        photos.push(photo);
        afficherPhoto(photo);
      }
      for (const id of images.keys()) await NXT.stockage.supprimerImage(id);   // images sans photo associée
    } catch (e) { erreurStockage(e); }
  });

  // ---------- Mises à jour ----------
  // La nouvelle version se télécharge seule, mais ne s'installe qu'au bouton « Mettre à jour » (décision du 2026-12-21) :
  // une saisie en cours n'est jamais coupée.
  let enregistrement = null, demandee = false, derniere = 0;

  // Numéro de la version en attente, demandé au nouveau service worker
  function versionEnAttente(sw) {
    return new Promise((ok) => {
      const canal = new MessageChannel();
      const fin = setTimeout(() => ok(''), 2000);
      canal.port1.onmessage = (e) => { clearTimeout(fin); ok(String(e.data || '')); };
      sw.postMessage({ type: 'version' }, [canal.port2]);
    });
  }

  // Affiche la bannière et le bouton des paramètres ; renvoie vrai si une version attend
  async function signalerMiseAJour() {
    const sw = enregistrement && enregistrement.waiting;
    if (!sw || !navigator.serviceWorker.controller) return false;
    const v = await versionEnAttente(sw);
    $('maj-texte').textContent = `Nouvelle version${v ? ' ' + v : ''} disponible.`;
    $('maj').hidden = false;
    $('b-maj-param').textContent = `Mettre à jour${v ? ' vers ' + v : ''}`;
    $('b-maj-param').hidden = false;
    $('etat-maj').textContent = `Version installée : ${NXT.VERSION}. Une nouvelle version est prête.`;
    return true;
  }

  // Attend la fin du téléchargement d'une version trouvée
  function installee(sw) {
    return new Promise((ok) => {
      const suivre = () => { if (sw.state !== 'installing') { sw.removeEventListener('statechange', suivre); ok(); } };
      sw.addEventListener('statechange', suivre);
      suivre();
    });
  }

  async function rechercher() {
    $('b-verifier').disabled = true;
    $('etat-maj').textContent = 'Recherche en cours…';
    try {
      await enregistrement.update();
      if (enregistrement.installing) await installee(enregistrement.installing);
      if (!await signalerMiseAJour()) $('etat-maj').textContent = `Tu as la dernière version (${NXT.VERSION}).`;
    } catch (e) {
      console.warn('Recherche de mise à jour', e);
      $('etat-maj').textContent = 'Pas de connexion à Internet : recherche impossible pour le moment.';
    } finally { $('b-verifier').disabled = false; }
  }

  async function mettreAJour() {
    const sw = enregistrement && enregistrement.waiting;
    if (!sw) return;
    demandee = true;
    for (const id of ['b-maj', 'b-maj-param']) $(id).disabled = true;
    await enregistrer();                       // le brouillon est gardé
    sw.postMessage({ type: 'activer' });       // la page se recharge quand la nouvelle version prend la main
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (demandee) location.reload(); });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      enregistrement = reg;
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (sw) installee(sw).then(signalerMiseAJour);
      });
      signalerMiseAJour();
    }).catch((e) => {
      console.warn('Mode hors connexion indisponible', e);
      $('b-verifier').hidden = true;
    });
    // Retour dans l'application (téléphone) : nouvelle recherche, au plus une fois par minute
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !enregistrement || Date.now() - derniere < 60000) return;
      derniere = Date.now();
      enregistrement.update().catch(() => { /* hors connexion : on réessaiera */ });
    });
    $('b-verifier').addEventListener('click', rechercher);
    for (const id of ['b-maj', 'b-maj-param']) $(id).addEventListener('click', mettreAJour);
  } else {
    $('b-verifier').hidden = true;     // fichier ouvert en local : pas de mise à jour à rechercher
  }
})();
