// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/appareil.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.4.0
// Date de création  : 2026-12-23 21:58
// Langage           : JavaScript (ES2020) + Web Crypto (ECDSA P-256)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Clé de l'appareil : une paire ECDSA P-256 créée une fois
//                     dans ce navigateur. La partie privée est NON EXPORTABLE
//                     (aucun script, pas même celui-ci, ne peut la lire ni la
//                     copier vers un autre téléphone) ; la partie publique va
//                     dans la clé de licence et sert d'identifiant de l'appareil.
//                     Elle servira aussi à signer les PDF.
// ------------------------------------------------------------
// Historique des versions :
//   v1.4.0 - 2026-12-23 21:58 - Création (clé de licence liée à l'appareil)
// ============================================================
NXT.appareil = (() => {
  // Base à part : « Nouveau document » vide le brouillon, jamais la clé de l'appareil
  const BASE = 'nexxat.scan_jpg_pdf.appareil';
  const MAGASIN = 'cle';
  const CLE_LOCALE = 'nexxat.scan_jpg_pdf.appareil';   // partie publique et identifiant, lus sans attendre
  const PREFIXE = 'NXA1';
  const ALGO = { name: 'ECDSA', namedCurve: 'P-256' };
  let promesse = null;

  const b64 = (octets) => btoa(String.fromCharCode(...new Uint8Array(octets))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  function ouvrir() {
    return new Promise((ok, ko) => {
      setTimeout(() => ko(new Error('Stockage local sans réponse')), 4000);
      const d = indexedDB.open(BASE, 1);
      d.onupgradeneeded = () => d.result.createObjectStore(MAGASIN);
      d.onsuccess = () => ok(d.result);
      d.onerror = () => ko(d.error);
    });
  }

  function lireBase(base) {
    return new Promise((ok, ko) => {
      const r = base.transaction(MAGASIN, 'readonly').objectStore(MAGASIN).get('paire');
      r.onsuccess = () => ok(r.result || null);
      r.onerror = () => ko(r.error);
    });
  }

  function ecrireBase(base, valeur) {
    return new Promise((ok, ko) => {
      const tx = base.transaction(MAGASIN, 'readwrite');
      tx.objectStore(MAGASIN).put(valeur, 'paire');
      tx.oncomplete = () => ok();
      tx.onerror = tx.onabort = () => ko(tx.error || new Error('Écriture refusée'));
    });
  }

  // Identifiant lisible : 12 premiers chiffres hexadécimaux du SHA-256 de la partie publique (même calcul que licence_nexxat.py)
  async function calculerIdentifiant(publique) {
    const brut = Uint8Array.from(atob(publique.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - publique.length % 4) % 4)), (c) => c.charCodeAt(0));
    const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', brut)).slice(0, 6), (o) => o.toString(16).padStart(2, '0')).join('').toUpperCase();
    return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
  }

  // Crée la paire si elle manque ; renvoie { publique, identifiant } (null si ce navigateur ne le permet pas)
  function preparer() {
    if (!promesse) {
      promesse = (async () => {
        if (!window.crypto || !crypto.subtle || !window.indexedDB) throw new Error('Web Crypto absent');
        const base = await ouvrir();
        let paire = await lireBase(base);
        if (!paire || !paire.prive || !paire.publique) {
          const k = await crypto.subtle.generateKey(ALGO, false, ['sign', 'verify']);   // false : partie privée non exportable
          paire = { prive: k.privateKey, publique: b64(await crypto.subtle.exportKey('raw', k.publicKey)), creee_le: new Date().toISOString() };
          await ecrireBase(base, paire);
        }
        const valeur = { publique: paire.publique, identifiant: await calculerIdentifiant(paire.publique) };
        try { localStorage.setItem(CLE_LOCALE, JSON.stringify(valeur)); } catch { /* lu depuis la base au prochain démarrage */ }
        return valeur;
      })().catch((e) => {
        console.warn('Clé de l\'appareil indisponible :', e);
        try { localStorage.removeItem(CLE_LOCALE); } catch { /* rien */ }
        return null;
      });
    }
    return promesse;
  }

  function lu() {
    try { return JSON.parse(localStorage.getItem(CLE_LOCALE)) || null; } catch { return null; }
  }
  const publique = () => (lu() || {}).publique || '';
  const identifiant = () => (lu() || {}).identifiant || '';
  // Texte à transmettre à NEXXAT pour recevoir une clé de licence (collé dans licence_nexxat.py)
  const texte = () => (publique() ? `${PREFIXE}.${publique()}` : '');

  return { preparer, publique, identifiant, texte };
})();
