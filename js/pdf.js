// ============================================================
// Nom du programme  : NEXXAT_SCAN JPG_PDF — js/pdf.js
// Auteur            : ODET François
// Société           : NEXXAT
// Copyright         : © NEXXAT - ODET François 2026
// Version           : v1.2.0
// Date de création  : 2026-12-19 12:15
// Langage           : JavaScript (ES2020)
// Sourcé par        : Claude IA
// ------------------------------------------------------------
// Description       : Fabrication du PDF A4 (jsPDF 4.2.1), à la mise en forme standard NEXXAT
// ------------------------------------------------------------
// Historique des versions :
//   v1.2.0 - 2026-12-23 22:20 - Version Pro : identité (nom, adresse, SIREN/SIRET, téléphone) en haut de la première page
//                               (formule annuelle) ou en pied de page avec la mention NEXXAT en petit gris en dernière
//                               ligne (formules définitive, essai, interne) ; aucun logo possible ; identifiant de
//                               l'appareil, discret (bas de la première page, propriétés du fichier)
//   v1.1.0 - 2026-12-21 20:55 - Logo personnalisé (version Pro), 1 photo par page par défaut
//   v1.0.0 - 2026-12-19 12:15 - Création
// ============================================================
NXT.pdf = (() => {
  // Dimensions en millimètres
  const PAGE_L = 210, PAGE_H = 297, MARGE = 25;
  const LARGEUR = PAGE_L - 2 * MARGE, BAS = PAGE_H - MARGE, UTILE = BAS - MARGE;
  const PT = 25.4 / 72;
  const INTERLIGNE = 1.22;
  const HAUTEUR_PHOTO = { 1: 185, 2: 92 };   // hauteur maximale selon le nombre par page

  const majuscules = (t) => t.toLocaleUpperCase('fr-FR');
  const ligneH = (taille) => taille * PT * INTERLIGNE;

  function dateFr(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
  }

  function nomFichier(rapport) {
    const base = (rapport.titre.trim() || 'RAPPORT_PHOTO')
      .replace(/œ/g, 'oe').replace(/Œ/g, 'OE')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'RAPPORT_PHOTO';
    return `${base}${rapport.date ? '_' + rapport.date : ''}.pdf`;
  }

  // Logo sur fond blanc : lettres noires, deuxième X orange, police Orbitron 900
  async function logo() {
    await document.fonts.load('900 28px Orbitron', 'NEXAT');
    const k = 6, toile = document.createElement('canvas');
    toile.width = 140 * k; toile.height = 40 * k;
    const ctx = toile.getContext('2d');
    ctx.scale(k, k);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 140, 40);
    ctx.font = '900 28px Orbitron';
    ctx.textBaseline = 'middle';
    const morceaux = [['NEX', '#000000'], ['X', '#ff8c00'], ['AT', '#000000']];
    const total = morceaux.reduce((s, [t]) => s + ctx.measureText(t).width, 0);
    let x = 70 - total / 2;
    for (const [t, couleur] of morceaux) {
      ctx.fillStyle = couleur;
      ctx.fillText(t, x, 20);
      x += ctx.measureText(t).width;
    }
    return toile.toDataURL('image/png');
  }

  // Lignes de l'identité de l'utilisateur (version Pro), vides retirées
  function lignesIdentite(id) {
    if (!id) return [];
    const siren = (id.siren || '').replace(/\s+/g, '');
    return [id.nom, ...(id.adresse || '').split('\n'), siren ? `${siren.length === 14 ? 'SIRET' : 'SIREN'} ${id.siren.trim()}` : '',
      id.telephone ? `Tél. ${id.telephone.trim()}` : ''].map((l) => (l || '').trim()).filter(Boolean);
  }

  // pro : null (version gratuite) ou, avec une licence valable, { formule, logo, sansLogo, identite }
  //   logo : { url, largeur, hauteur } ou null (logo NEXXAT) ; sansLogo : aucun logo en haut de la première page
  //   formule annuelle : identité en haut à droite de la première page, pied de page NEXXAT
  //   autres formules : identité en pied de page, mention NEXXAT en petit gris en dernière ligne (règle 14 : elle reste)
  async function generer(rapport, photos, progression = () => {}, pro = null) {
    const logoClient = pro && !pro.sansLogo ? pro.logo : null;
    const piedClient = Boolean(pro) && pro.formule !== 'annuelle';
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
    for (const style of ['normal', 'bold']) {
      doc.addFileToVFS(`Carlito-${style}.ttf`, NXT.polices[style]);
      doc.addFont(`Carlito-${style}.ttf`, 'Carlito', style);
    }
    doc.setFont('Carlito', 'normal');

    // Carlito ne contient pas les émojis : ils sont retirés et comptés, jamais imprimés en carré vide
    const police = doc.getFont().metadata;
    let retires = 0;
    function propre(texte) {
      let r = '';
      const source = (texte || '').normalize('NFC').replace(/\r\n?/g, '\n')
        .replace(/\t/g, '    ').replace(/[\u202f\u2007]/g, '\u00a0');
      for (const c of source) {
        const code = c.codePointAt(0);
        if (c === '\n') r += c;
        else if (code < 32 || (code >= 0x200b && code <= 0x200f) || (code >= 0xfe00 && code <= 0xfe0f)) continue;
        else if (code <= 0xffff && police.characterToGlyph(code)) r += c;
        else retires++;
      }
      return r.trimEnd();
    }

    let y = MARGE;
    const nouvellePage = () => { doc.addPage(); y = MARGE; };
    const style = (taille, gras) => { doc.setFont('Carlito', gras ? 'bold' : 'normal'); doc.setFontSize(taille); };

    // Découpe en lignes : [{ mots, fin }], « fin » = dernière ligne d'un paragraphe (non justifiée)
    function couper(texte, largeur, taille, gras) {
      style(taille, gras);
      const mesure = (t) => doc.getTextWidth(t);
      const espace = mesure(' ');
      const lignes = [];
      for (const paragraphe of texte.split('\n')) {
        let mots = [], l = 0;
        for (let mot of paragraphe.split(/ +/).filter(Boolean)) {
          let lm = mesure(mot);
          if (mots.length && l + espace + lm > largeur) {
            lignes.push({ mots, fin: false }); mots = []; l = 0;
          }
          while (lm > largeur) {            // mot plus long que la ligne (adresse web…)
            let n = mot.length - 1;
            while (n > 1 && mesure(mot.slice(0, n)) > largeur) n--;
            lignes.push({ mots: [mot.slice(0, n)], fin: true });
            mot = mot.slice(n); lm = mesure(mot);
          }
          l += (mots.length ? espace : 0) + lm;
          mots.push(mot);
        }
        lignes.push({ mots, fin: true });
      }
      return lignes;
    }

    function ecrireLigne({ mots, fin }, x, yHaut, largeur, taille, gras, alignement) {
      if (!mots.length) return;
      style(taille, gras);
      const base = yHaut + taille * PT * 0.95;
      const texte = mots.join(' ');
      if (alignement === 'centre') {
        doc.text(texte, x + (largeur - doc.getTextWidth(texte)) / 2, base);
      } else if (alignement === 'justifie' && !fin && mots.length > 1) {
        const largeurs = mots.map((m) => doc.getTextWidth(m));
        const blanc = (largeur - largeurs.reduce((a, b) => a + b, 0)) / (mots.length - 1);
        let xm = x;
        mots.forEach((m, i) => { doc.text(m, xm, base); xm += largeurs[i] + blanc; });
      } else {
        doc.text(texte, x, base);
      }
    }

    function paragraphe(lignes, { x = MARGE, largeur = LARGEUR, taille = 10.5, gras = false, alignement = 'justifie' } = {}) {
      for (const ligne of lignes) {
        if (y + ligneH(taille) > BAS + 0.01) nouvellePage();
        ecrireLigne(ligne, x, y, largeur, taille, gras, alignement);
        y += ligneH(taille);
      }
    }

    // Titres numérotés : numéro à la marge, texte en retrait de 1 cm
    function titre(numero, texte, taille, espace) {
      const lignes = couper(majuscules(texte), LARGEUR - 10, taille, true);
      y += espace * PT;
      style(taille, true);
      doc.text(numero, MARGE, y + taille * PT * 0.95);
      paragraphe(lignes, { x: MARGE + 10, largeur: LARGEUR - 10, taille, gras: true, alignement: 'gauche' });
      y += espace * PT;
    }

    const titreRapport = propre(rapport.titre).trim() || 'Rapport photo';
    const auteur = propre(rapport.auteur).trim() || '—';
    const general = propre(rapport.commentaire).trim();

    const identite = pro ? lignesIdentite(pro.identite).map(propre).filter(Boolean) : [];

    // --- Première page : logo, titre, tableau d'identification
    // Logo du client : rapport largeur/hauteur gardé, dans 50 × 16 mm au plus ; logo NEXXAT : 42 × 12 mm
    let hLogo = 12;
    if (pro && pro.sansLogo) {
      hLogo = 0;
    } else if (logoClient) {
      const k = Math.min(50 / logoClient.largeur, 16 / logoClient.hauteur);
      hLogo = logoClient.hauteur * k;
      const format = logoClient.url.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(logoClient.url, format, MARGE, MARGE - 8, logoClient.largeur * k, hLogo, 'logo-client');
    } else {
      doc.addImage(await logo(), 'PNG', MARGE, MARGE - 8, 42, 12);
    }
    // Formule annuelle : identité en haut à droite (8 pt, première ligne en gras), à côté du logo
    let hEnTete = hLogo;
    if (pro && !piedClient && identite.length) {
      const larg = LARGEUR - (hLogo ? 55 : 0);
      let yi = MARGE - 8;
      identite.forEach((texte, n) => {
        for (const l of couper(texte, larg, 8, n === 0)) {
          style(8, n === 0);
          doc.text(l.mots.join(' '), PAGE_L - MARGE - doc.getTextWidth(l.mots.join(' ')), yi + 8 * PT * 0.95);
          yi += ligneH(8);
        }
      });
      hEnTete = Math.max(hLogo, yi - (MARGE - 8));
    }
    y = MARGE - 8 + hEnTete + (hEnTete ? 4 : 0) + 11.35 * PT;
    paragraphe(couper(majuscules(titreRapport), LARGEUR, 20, true), { taille: 20, gras: true, alignement: 'centre' });
    y += 11.35 * PT;

    const colonnes = [['Date', dateFr(rapport.date), 17.5], ['Auteur', auteur, 100], ['Photos', String(photos.length), 22.5]];
    const xTable = (PAGE_L - 140) / 2;
    const cellules = colonnes.map(([, v, l]) => couper(v, l - 2, 8, false));
    const hEntete = ligneH(9) + 2, hLigne = Math.max(...cellules.map((c) => c.length)) * ligneH(8) + 2;
    doc.setLineWidth(0.5 * PT);
    doc.setDrawColor(0);
    let xc = xTable;
    colonnes.forEach(([nom, , l], i) => {
      doc.setFillColor('#EEEEEE');          // à redonner à chaque case : le texte change la couleur de remplissage
      doc.rect(xc, y, l, hEntete, 'FD');
      doc.rect(xc, y + hEntete, l, hLigne, 'S');
      ecrireLigne(couper(nom, l - 2, 9, true)[0], xc + 1, y + 1, l - 2, 9, true, 'centre');
      cellules[i].forEach((c, n) => ecrireLigne(c, xc + 1, y + hEntete + 1 + n * ligneH(8), l - 2, 8, false, 'gauche'));
      xc += l;
    });
    y += hEntete + hLigne + 6;

    let chapitre = 0;
    if (general) {
      titre(String(++chapitre), 'Commentaire général', 16, 5.65);
      paragraphe(couper(general, LARGEUR, 10.5, false));
      y += 4;
    }

    if (photos.length) {
      // Chapitre en haut de page, sauf si la page en cours est remplie à moins de 25 %
      if (y - MARGE > UTILE * 0.25) nouvellePage();
      chapitre++;
    }

    const hMax = HAUTEUR_PHOTO[rapport.format] || HAUTEUR_PHOTO[1];
    const hTitre1 = ligneH(16) + 2 * 5.65 * PT;
    const hTitre2 = ligneH(14) + 2 * 2.85 * PT;
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      progression(i + 1, photos.length);
      await new Promise((ok) => setTimeout(ok));      // laisse l'écran se mettre à jour

      const texte = propre(p.commentaire).trim();
      const lignes = texte ? couper(texte, LARGEUR, 10.5, false) : [];
      const hTexte = lignes.length ? 2 + lignes.length * ligneH(10.5) : 0;
      const hNaturelle = Math.min(hMax, LARGEUR * p.hauteur / p.largeur);

      const hTitres = hTitre2 + (i === 0 ? hTitre1 : 0);   // le titre du chapitre n'est jamais seul en bas de page

      // Titre, photo et commentaire restent ensemble ; la photo peut perdre jusqu'à 30 % pour tenir
      const place = () => BAS - y - hTitres - hTexte;
      if (place() < hNaturelle * 0.7 && y > MARGE) nouvellePage();
      let h = Math.min(hNaturelle, place());
      if (h < hNaturelle * 0.7) h = Math.min(hNaturelle, BAS - y - hTitres - 25); // long commentaire : il continue page suivante
      const l = h * p.largeur / p.hauteur;

      if (i === 0) titre(String(chapitre), 'Photos', 16, 5.65);
      titre(`${chapitre}.${i + 1}`, `Photo ${i + 1}`, 14, 2.85);
      doc.addImage(new Uint8Array(p.octets), 'JPEG', (PAGE_L - l) / 2, y, l, h, `photo-${i}`);
      y += h;
      if (lignes.length) { y += 2; paragraphe(lignes); }
      y += 5;
    }

    const pages = doc.getNumberOfPages();
    const mention = `${NXT.VERSION} | ${NXT.COPYRIGHT} | Sourcé par Claude IA`;
    for (let n = 1; n <= pages; n++) {
      doc.setPage(n);
      if (piedClient) {
        // Pied de page de l'utilisateur (8 pt, 2 lignes au plus), puis la mention NEXXAT et le numéro de page en 6,5 pt gris
        const lignes = identite.length ? couper(identite.join(' · '), LARGEUR, 8, false).slice(0, 2) : [];
        lignes.forEach((l, i) => ecrireLigne({ ...l, fin: true }, MARGE, PAGE_H - 19 + (i + 2 - lignes.length) * ligneH(8), LARGEUR, 8, false, 'centre'));
        doc.setTextColor('#8C8C8C');
        ecrireLigne({ mots: [`${mention} | Page ${n} / ${pages}`], fin: true }, MARGE, PAGE_H - 11.5, LARGEUR, 6.5, false, 'centre');
        doc.setTextColor('#000000');
      } else {
        ecrireLigne({ mots: [`${mention} | Page ${n} / ${pages}`], fin: true }, MARGE, PAGE_H - 15, LARGEUR, 8, false, 'centre');
      }
    }
    // Identifiant de l'appareil qui a fabriqué le PDF (demande de François du 2026-12-23) : discret, 5,5 pt gris clair,
    // en bas à droite de la première page, et dans les propriétés du fichier
    const appareil = NXT.appareil ? NXT.appareil.identifiant() : '';
    if (appareil) {
      doc.setPage(1);
      style(5.5, false);
      doc.setTextColor('#B4B4B4');
      doc.text(appareil, PAGE_L - MARGE - doc.getTextWidth(appareil), PAGE_H - 7);
      doc.setTextColor('#000000');
    }
    doc.setProperties({ title: titreRapport, author: auteur === '—' ? 'NEXXAT' : auteur, creator: `NEXXAT Scan JPG PDF ${NXT.VERSION}`,
      keywords: appareil ? `Appareil ${appareil}` : '' });
    doc.setLanguage('fr-FR');
    return { blob: doc.output('blob'), nom: nomFichier(rapport), pages, retires };
  }

  return { generer, nomFichier, lignesIdentite };
})();
