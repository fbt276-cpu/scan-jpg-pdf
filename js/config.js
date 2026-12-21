// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/config.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.3.2
// Date de création  : 2026-12-19 12:15
// Langage           : JavaScript (ES5 : lu aussi par les navigateurs trop anciens)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Version et identité : seule source, lue par la page, le PDF et le service worker
// ------------------------------------------------------------
// Historique des versions :
//   v1.3.2 - 2026-12-21 21:45 - Mise à jour signalée (bannière, bouton dans la roue dentée)
//   v1.3.1 - 2026-12-21 21:30 - Version Pro grisée (NXT.VERSION_PRO = false) ; clé payante indiquée
//   v1.3.0 - 2026-12-21 20:55 - Adresse de demande de clé (version Pro), navigateur trop ancien signalé
//   v1.2.0 - 2026-12-19 13:58 - Messagerie aussi sur téléphone, échec du partage signalé
//   v1.1.0 - 2026-12-19 13:37 - Choix de la messagerie (Gmail par défaut)
//   v1.0.0 - 2026-12-19 12:15 - Création
// ============================================================
self.NXT = self.NXT || {};
NXT.VERSION = 'v1.3.2';
NXT.ANNEE = '2026';
NXT.COPYRIGHT = '© NEXXAT - ODET François ' + NXT.ANNEE;
NXT.STATUT = NXT.VERSION + '  |  ' + NXT.COPYRIGHT + '  |  Sourcé par Claude IA';
// Adresse qui reçoit les demandes de clé de la version Pro, publique (choix de François du 2026-12-21) ; vide : bouton masqué
NXT.EMAIL_LICENCE = 'fbt276@gmail.com';
// Version Pro (logo du client par clé de licence) : grisée « Bientôt disponible » tant que ce réglage est faux
// (décision de François du 2026-12-21 : prix et cadre de vente à définir avant de l'ouvrir)
NXT.VERSION_PRO = false;

// Navigateur trop ancien (sans fenêtres <dialog>, Safari avant 15.4, Firefox avant 98…) : on le dit au lieu de rester muet
if (self.document && typeof self.HTMLDialogElement !== 'function') {
  document.addEventListener('DOMContentLoaded', function () {
    var m = document.getElementById('message');
    m.textContent = "Ce navigateur est trop ancien pour cette application. Mets-le à jour, ou utilise Chrome, Edge, Firefox, Safari ou Samsung Internet récents (voir la notice d'utilisation).";
    m.hidden = false;
  });
}
