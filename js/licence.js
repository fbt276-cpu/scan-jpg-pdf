// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/licence.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.5.0
// Date de création  : 2026-12-21 20:55
// Langage           : JavaScript (ES2020) + tweetnacl 1.0.3 (Ed25519) + js/appareil.js
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Version Pro : clé de licence NEXXAT (NXL1, signée Ed25519
//                     sur le PC de François par licence_nexxat.py) vérifiée hors
//                     ligne avec la seule clé PUBLIQUE ; logo personnalisé du PDF.
//                     La clé et le logo restent dans ce navigateur. Une clé n'est
//                     valable que sur l'appareil dont elle porte la clé publique.
// ------------------------------------------------------------
// Historique des versions :
//   v1.5.0 - 2026-12-23 22:14 - Identité de l'utilisateur (nom, adresse, SIREN/SIRET, téléphone, aucun logo) ; réglages du PDF
//   v1.4.0 - 2026-12-23 21:58 - Formule (annuelle, définitive, essai, interne), e-mail du compte, clé liée à l'appareil
//   v1.3.0 - 2026-12-21 20:55 - Création
// ============================================================
NXT.licence = (() => {
  // Clé publique NEXXAT (la même que NEXXAT_UX.UI) : la clé privée ne quitte jamais le PC de François
  const CLE_PUBLIQUE = 'bgj26dFu1xyWpXdtAPxaoJI504orH-f97ipvYAQIuLg';
  const PREFIXE = 'NXL1';
  const APPLICATION = 'scan-jpg-pdf';         // une clé faite pour une autre application est refusée
  const CLE_LICENCE = 'nexxat.scan_jpg_pdf.licence';
  const CLE_LOGO = 'nexxat.scan_jpg_pdf.logo';
  const CLE_IDENTITE = 'nexxat.scan_jpg_pdf.identite';
  const IDENTITE_VIDE = { nom: '', adresse: '', siren: '', telephone: '', sansLogo: false };
  const LONGUEUR = { nom: 80, adresse: 160, siren: 20, telephone: 30 };
  const RAPPEL = 30;                          // jours avant la fin où l'écran le signale
  const LOGO_MAX = { largeur: 1000, hauteur: 320, octets: 10 * 1048576 };
  // Formules de licence fabriquées par licence_nexxat.py (champ « formule »)
  const FORMULES = { annuelle: 'annuelle', definitive: 'définitive', essai: "d'essai", interne: 'NEXXAT' };

  const lireLocal = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };

  function octets(texte) {
    if (!/^[A-Za-z0-9_-]+$/.test(texte)) throw new Error('base64url');
    const b = texte.replace(/-/g, '+').replace(/_/g, '/');
    const brut = atob(b + '='.repeat((4 - b.length % 4) % 4));
    return Uint8Array.from(brut, (c) => c.charCodeAt(0));
  }

  function aujourdhui() {
    const d = new Date(), z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  }
  const dateFr = (iso) => iso.split('-').reverse().join('/');
  const jours = (de, a) => Math.round((Date.parse(a) - Date.parse(de)) / 86400000);

  // État d'une clé : { valide, raison, d (données signées), jours (restants, null = sans limite) }
  function verifier(texte) {
    const propre = (texte || '').replace(/\s+/g, '');
    const morceaux = propre.split('.');
    if (!propre) return { valide: false, raison: 'Aucune clé de licence.', d: null, jours: null };
    if (morceaux.length !== 3 || morceaux[0] !== PREFIXE) {
      return { valide: false, raison: "Ce texte n'est pas une clé de licence NEXXAT.", d: null, jours: null };
    }
    let d;
    try {
      const brut = octets(morceaux[1]);
      if (!window.nacl.sign.detached.verify(brut, octets(morceaux[2]), octets(CLE_PUBLIQUE))) throw new Error('signature');
      d = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(brut));
    } catch {
      return { valide: false, raison: "Clé refusée : elle n'a pas été fabriquée par NEXXAT, ou elle est incomplète.", d: null, jours: null };
    }
    if (d.application !== APPLICATION) {
      return { valide: false, raison: 'Cette clé est faite pour une autre application NEXXAT.', d: null, jours: null };
    }
    if (!FORMULES[d.formule] || !d.email || !d.appareil) {
      return { valide: false, raison: "Clé d'un ancien format : demande une nouvelle clé à NEXXAT.", d: null, jours: null };
    }
    if (!NXT.appareil.publique()) {
      return { valide: false, raison: 'Ce navigateur ne garde pas la clé de cet appareil (navigation privée ?) : la version Pro y est impossible.', d: null, jours: null };
    }
    if (d.appareil !== NXT.appareil.publique()) {
      return { valide: false, raison: "Cette clé est faite pour un autre appareil : elle ne marche que sur le téléphone ou l'ordinateur qui l'a demandée.", d: null, jours: null };
    }
    const jour = aujourdhui();
    if (jour < d.debut) return { valide: false, raison: `La licence ${d.numero} commence le ${dateFr(d.debut)}.`, d, jours: null };
    if (d.fin && jour > d.fin) return { valide: false, raison: `La licence ${d.numero} a pris fin le ${dateFr(d.fin)}.`, d, jours: 0 };
    return { valide: true, raison: '', d, jours: d.fin ? jours(jour, d.fin) : null };
  }

  const etat = () => verifier(lireLocal(CLE_LICENCE));
  const presente = () => Boolean(lireLocal(CLE_LICENCE));

  // Texte de l'état, pour l'écran Paramètres
  function resume(e = etat()) {
    if (!presente()) return 'Version gratuite : le PDF porte le logo NEXXAT.';
    if (!e.valide) return `${e.raison} Le PDF porte le logo NEXXAT.`;
    const fin = e.d.fin ? `jusqu'au ${dateFr(e.d.fin)}` : 'sans limite de durée';
    const rappel = e.jours !== null && e.jours <= RAPPEL ? ` Plus que ${e.jours} jour${e.jours > 1 ? 's' : ''}.` : '';
    return `Version Pro active : licence ${FORMULES[e.d.formule]} ${e.d.numero}, ${e.d.titulaire}, ${fin}.${rappel}`;
  }

  // Enregistre une clé valable aujourd'hui ; sinon lève l'erreur avec la raison
  function enregistrer(texte) {
    const e = verifier(texte);
    if (!e.valide) throw new Error(e.raison);
    try { localStorage.setItem(CLE_LICENCE, texte.replace(/\s+/g, '')); } catch {
      throw new Error("Ce navigateur refuse d'enregistrer la clé (navigation privée ?).");
    }
    return e;
  }

  function retirer() { try { localStorage.removeItem(CLE_LICENCE); } catch { /* rien à retirer */ } }

  // ---------- Logo ----------
  function logo() {
    try { return JSON.parse(lireLocal(CLE_LOGO)) || null; } catch { return null; }
  }


  async function decoder(fichier) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(fichier); } catch { /* essai suivant */ }
    }
    const url = URL.createObjectURL(fichier);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }

  // Réduit le logo (rapport largeur/hauteur gardé) et l'enregistre
  async function enregistrerLogo(fichier) {
    if (fichier.size > LOGO_MAX.octets) throw new Error('Logo trop lourd : 10 Mo au plus.');
    let image;
    try { image = await decoder(fichier); } catch { throw new Error('Image non lue par ce navigateur : utilise un PNG ou un JPG.'); }
    const k = Math.min(1, LOGO_MAX.largeur / image.width, LOGO_MAX.hauteur / image.height);
    const toile = document.createElement('canvas');
    toile.width = Math.max(1, Math.round(image.width * k));
    toile.height = Math.max(1, Math.round(image.height * k));
    toile.getContext('2d').drawImage(image, 0, 0, toile.width, toile.height);
    if (image.close) image.close();
    // JPG reste en JPG (plus léger) ; PNG et WebP passent en PNG pour garder la transparence
    const jpeg = fichier.type === 'image/jpeg';
    const valeur = { url: toile.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.92), largeur: toile.width, hauteur: toile.height };
    try { localStorage.setItem(CLE_LOGO, JSON.stringify(valeur)); } catch {
      throw new Error("Ce navigateur refuse d'enregistrer le logo (mémoire pleine ou navigation privée).");
    }
    return valeur;
  }

  function retirerLogo() { try { localStorage.removeItem(CLE_LOGO); } catch { /* rien à retirer */ } }

  // ---------- Identité de l'utilisateur (tout est facultatif) ----------
  function identite() {
    try { return { ...IDENTITE_VIDE, ...(JSON.parse(lireLocal(CLE_IDENTITE)) || {}) }; } catch { return { ...IDENTITE_VIDE }; }
  }

  // Enregistre l'identité ; SIREN (9 chiffres) ou SIRET (14 chiffres) contrôlé s'il est donné
  function enregistrerIdentite(v) {
    const r = { ...IDENTITE_VIDE };
    for (const k of Object.keys(LONGUEUR)) {
      let s = String(v[k] || '').replace(/\r\n?/g, '\n');
      s = k === 'adresse' ? s.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3).join('\n') : s.replace(/\s+/g, ' ').trim();
      r[k] = s.slice(0, LONGUEUR[k]);
    }
    const chiffres = r.siren.replace(/\s+/g, '');
    if (chiffres && !/^(\d{9}|\d{14})$/.test(chiffres)) throw new Error('SIREN : 9 chiffres ; SIRET : 14 chiffres.');
    r.sansLogo = v.sansLogo === true;
    try { localStorage.setItem(CLE_IDENTITE, JSON.stringify(r)); } catch {
      throw new Error("Ce navigateur refuse d'enregistrer ces informations (navigation privée ?).");
    }
    return r;
  }

  // Réglages du PDF : null sans licence valable (logo et pied de page NEXXAT)
  function pourPdf(e = etat()) {
    if (!e.valide) return null;
    const id = identite();
    return { formule: e.d.formule, logo: logo(), sansLogo: id.sansLogo, identite: id };
  }

  return { verifier, etat, presente, resume, enregistrer, retirer, logo, enregistrerLogo, retirerLogo, identite, enregistrerIdentite, pourPdf };
})();
