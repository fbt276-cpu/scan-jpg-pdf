// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/storage.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.0.0
// Date de création  : 2026-12-19 12:15
// Langage           : JavaScript (ES2020)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Brouillon local (IndexedDB) : textes et photos restent dans le navigateur
// ------------------------------------------------------------
// Historique des versions :
//   v1.0.0 - 2026-12-19 12:15 - Création
// ============================================================
NXT.stockage = (() => {
  // Nom propre au projet : tous les sites fbt276-cpu.github.io partagent la même origine
  const BASE = 'nexxat.scan_jpg_pdf';
  const CLE = 'rapport';
  let promesseBase = null;

  function ouvrir() {
    if (!promesseBase) {
      promesseBase = new Promise((ok, ko) => {
        // Un navigateur au stockage bloqué ne répond jamais : l'application continue sans brouillon
        setTimeout(() => ko(new Error('Stockage local sans réponse')), 4000);
        const demande = indexedDB.open(BASE, 1);
        demande.onupgradeneeded = () => {
          demande.result.createObjectStore('brouillon');
          demande.result.createObjectStore('images');
        };
        demande.onsuccess = () => ok(demande.result);
        demande.onerror = () => ko(demande.error);
      });
    }
    return promesseBase;
  }

  async function transaction(mode, action) {
    const base = await ouvrir();
    return new Promise((ok, ko) => {
      const tx = base.transaction(['brouillon', 'images'], mode);
      const resultat = action(tx.objectStore('brouillon'), tx.objectStore('images'));
      tx.oncomplete = () => ok(resultat);
      tx.onerror = tx.onabort = () => ko(tx.error || new Error('Écriture refusée'));
    });
  }

  // Textes et ordre des photos (sans les images, trop lourdes à réécrire à chaque frappe)
  const ecrireRapport = (rapport) => transaction('readwrite', (b) => { b.put(rapport, CLE); });

  const ecrireImage = (id, octets) =>
    transaction('readwrite', (_b, i) => { i.put(octets, id); });

  const supprimerImage = (id) => transaction('readwrite', (_b, i) => { i.delete(id); });

  const vider = () => transaction('readwrite', (b, i) => { b.clear(); i.clear(); });

  async function lire() {
    const images = new Map();
    const lu = await transaction('readonly', (b, i) => {
      const r = { rapport: null };
      b.get(CLE).onsuccess = (e) => { r.rapport = e.target.result || null; };
      i.openCursor().onsuccess = (e) => {
        const c = e.target.result;
        if (c) { images.set(c.key, c.value); c.continue(); }
      };
      return r;
    });
    return { rapport: lu.rapport, images };
  }

  return { ecrireRapport, ecrireImage, supprimerImage, vider, lire };
})();
