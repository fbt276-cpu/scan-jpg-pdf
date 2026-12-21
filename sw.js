// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — sw.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.1.0
// Date de création  : 2026-12-19 12:15
// Langage           : JavaScript (ES2020)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Service worker : l'application fonctionne sans Internet une fois ouverte
// ------------------------------------------------------------
// Historique des versions :
//   v1.1.0 - 2026-12-21 20:55 - Vérification des licences (tweetnacl) gardée hors connexion
//   v1.0.0 - 2026-12-19 12:15 - Création
// ============================================================
importScripts('js/config.js');

const PREFIXE = 'nexxat-scan-jpg-pdf-';
const CACHE = PREFIXE + NXT.VERSION;
const FICHIERS = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/config.js', 'js/storage.js', 'js/images.js', 'js/polices.js', 'js/licence.js', 'js/pdf.js', 'js/app.js',
  'lib/jspdf.umd.min.js', 'lib/nacl-fast.min.js', 'assets/fonts/Orbitron.ttf',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Seulement les anciens caches de CE projet : l'origine est commune à tous les sites du compte
    for (const nom of await caches.keys()) {
      if (nom.startsWith(PREFIXE) && nom !== CACHE) await caches.delete(nom);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(e.request, { ignoreSearch: true })) || fetch(e.request);
  })());
});
