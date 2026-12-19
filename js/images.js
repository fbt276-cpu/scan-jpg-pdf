// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/images.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.0.0
// Date de création  : 2026-12-19 12:15
// Langage           : JavaScript (ES2020)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Préparation des photos : redimensionnement, orientation, rotation (tout en local)
// ------------------------------------------------------------
// Historique des versions :
//   v1.0.0 - 2026-12-19 12:15 - Création
// ============================================================
NXT.images = (() => {
  const COTE_MAX = 1800;   // pixels, soit environ 280 points par pouce sur 16 cm
  const QUALITE = 0.85;

  async function charger(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;            // l'orientation EXIF est appliquée par le navigateur
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function dessiner(img, echelle, quart) {
    const l = Math.max(1, Math.round(img.naturalWidth * echelle));
    const h = Math.max(1, Math.round(img.naturalHeight * echelle));
    const toile = document.createElement('canvas');
    toile.width = quart ? h : l;
    toile.height = quart ? l : h;
    const ctx = toile.getContext('2d');
    ctx.fillStyle = '#ffffff';   // un PNG transparent devient blanc, pas noir
    ctx.fillRect(0, 0, toile.width, toile.height);
    if (quart) { ctx.translate(h, 0); ctx.rotate(Math.PI / 2); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, l, h);
    const blob = await new Promise((ok) => toile.toBlob(ok, 'image/jpeg', QUALITE));
    const r = { largeur: toile.width, hauteur: toile.height };
    toile.width = toile.height = 0;   // libère la mémoire tout de suite (iPhone)
    if (!blob) throw new Error('Conversion impossible');
    r.octets = await blob.arrayBuffer();
    return r;
  }

  async function preparer(fichier) {
    const img = await charger(fichier);
    const cote = Math.max(img.naturalWidth, img.naturalHeight);
    if (!cote) throw new Error('Image vide');
    return dessiner(img, Math.min(1, COTE_MAX / cote), false);
  }

  async function tourner(octets) {
    return dessiner(await charger(new Blob([octets], { type: 'image/jpeg' })), 1, true);
  }

  return { preparer, tourner };
})();
