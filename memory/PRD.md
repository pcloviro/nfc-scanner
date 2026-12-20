# Inventaire d'outils NFC — PRD

## Problème d'origine
« Sais tu developper une app capable de lire des tags nfc ? » → app web de suivi des sorties/retours d'outils via tags NFC NTAG213 (plan validé).

## Architecture
- FastAPI + MongoDB (tools, borrowers, movements, settings), React (CRA) + Tailwind, dark industriel, FR.
- Web NFC (NDEFReader) : lecture/écriture de l'ID outil en record texte (Chrome Android). Saisie manuelle en secours.
- Admin unique : mot de passe env ADMIN_PASSWORD, puis modifiable (bcrypt en DB), JWT 30 j.
- Photos : Emergent Object Storage (compressées côté client), servies par /api/tools/{id}/photo.

## Personas
Emprunteurs (sans compte) ; administrateur (gestion parc).

## Implémenté (2026-12-18)
- Accueil public scan + saisie manuelle ; fiche outil après scan ; sortie (liste noms / nouvel emprunteur nom+tél, note) ; retour.
- Accès admin caché (clic titre) ; tag inconnu → création ; création/édition outil + photo (caméra/galerie) + écriture/réécriture tag ; liste outils (recherche, filtre, tél cliquable) ; emprunteurs CRUD ; historique ; tableau de bord ; changement mot de passe ; suppression outil bloquée si sorti.
- Tests : backend 28/28, frontend tous parcours OK (NFC réel non testable hors Android).
- Export CSV (2026-12-18) : inventaire (/api/export/tools.csv) et historique (/api/export/movements.csv), séparateur « ; », UTF-8 BOM, heure de Paris, boutons sur Outils et Historique (admin).
- Import Google Sheets (2026-12-18) : 102 lignes → 274 fiches (une par unité ; consommables en une fiche, catégorie « Consommable »), réf. auto PREF-NNN, détails/marque/constat dans les notes. Import désormais intégré à l'app : Réglages > « Import Google Sheets » (backend/sheet_import.py, connecteur Google Sheets via access-token, idempotent). Tags à écrire plus tard.
- Écriture en série (2026-12-18) : bouton « Écrire en série » sur la liste Outils (filtres appliqués, outils sans tag par défaut), tag par tag avec Suivant/Passer/Arrêter ; badge « Sans tag » dans la liste.
- Filtres « Sans photo » / « Sans tag » (2026-12-18), combinables avec recherche et statut, compteur d'outils ; bouton photo rapide par ligne ; correctif débordement mobile.
- Photos du Google Sheet importées (2026-12-18) : export xlsx du fichier, images ancrées colonne A associées à chaque ligne, compressées 1280px, stockées (Object Storage), même photo pour toutes les unités d'une ligne. 272/274 fiches. 
- Progression atelier (2026-12-18) : barres Photos / Tags sur le tableau de bord, lien « Voir » vers la liste filtrée (?todo=photo|tag).
- Correctif scan NFC (2026-12-20) : lecteur NDEFReader unique, readingerror ne termine plus le scan (message d'aide).
- Scan continu (2026-12-20) : après sortie/retour, scan en arrière-plan + bandeau fixe « Prêt pour l'outil suivant » ; même tag ignoré, tag inconnu → message, admin → création.
- Mode borne atelier (2026-12-20) : route /borne (sans en-tête), démarrage plein écran + écran toujours allumé (Wake Lock), scan permanent, sortie/retour puis retour automatique à l'attente, messages temporaires, inactivité 2 min.

## Backlog
- P1 : date de retour prévue + alertes retard ; rappel SMS/WhatsApp ; photo état au retour.
- P2 : multi-sites, entretien/contrôles, stats, hors-ligne.
- Mineurs : rate-limit login basé sur X-Forwarded-For ; validation tél côté admin ; confirmation suppression emprunteur (dialog natif) ; pré-remplir la référence depuis ?code.
