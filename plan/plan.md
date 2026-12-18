# Inventaire d'outils NFC

Une application web pour suivre les sorties et retours des outils grâce à des tags NFC (NTAG213).
N'importe qui peut scanner un outil pour le sortir ou le rendre. Seul l'administrateur crée les outils, écrit les tags et consulte le suivi.

## Pour qui
- **Les emprunteurs** (techniciens, ouvriers, intervenants) : ils sortent et rendent les outils sans créer de compte.
- **L'administrateur** (responsable d'atelier ou de magasin) : il gère le parc d'outils et sait à tout moment qui a quoi.

## Fonctionnalités principales
- **Accès libre pour les sorties et retours** : la page d'accueil s'ouvre directement sur le scan, sans connexion.
- **Accès administrateur caché** : on touche une fois le titre de l'application pour ouvrir une fenêtre de mot de passe. Il n'y a aucun bouton de connexion visible.
- **Sortie d'un outil** : après le scan, on choisit l'emprunteur dans une liste déroulante des personnes déjà connues. Si la personne n'y figure pas, on saisit son nom et son numéro de téléphone. Elle est alors ajoutée à la liste pour la prochaine fois. Une note est possible (chantier, état de l'outil).
- **Retour d'un outil** : on scanne le tag d'un outil sorti, on voit qui l'avait emprunté et on confirme le retour.
- **L'admin peut aussi emprunter** : connecté ou non, l'admin sort et rend les outils comme tout le monde. Il figure dans la liste déroulante des emprunteurs, sous son propre nom et avec son téléphone. Quand il est connecté et scanne un outil déjà enregistré, l'app lui propose la même « Sortie » ou le même « Retour », avec en plus un lien vers la fiche de l'outil.
- **Création d'un outil + écriture du tag (admin)** : la fiche comprend le nom, la référence, la catégorie, l'emplacement, des notes et une **photo de l'outil**. La photo se prend directement avec l'appareil photo du téléphone ou se choisit dans la galerie. On approche ensuite un tag NTAG213 vierge pour y écrire l'identifiant de l'outil. On peut réécrire le tag d'un outil existant et changer sa photo.
- **Tag inconnu → création directe (admin connecté)** : si l'admin scanne un tag qui n'est lié à aucun outil, la page de création s'ouvre aussitôt. Le tag scanné est déjà sélectionné. On prend la photo, on remplit la fiche et on garde le tag près du téléphone pour l'écriture.
- **Photo visible partout** : la photo s'affiche sur la fiche affichée après le scan, dans la liste des outils et dans l'historique, pour vérifier qu'il s'agit du bon outil.
- **Liste des outils (admin)** : statut de chaque outil (disponible / sorti), emprunteur avec son téléphone (cliquable pour appeler) et date de sortie. Recherche et filtre par statut.
- **Liste des emprunteurs (admin)** : on peut consulter, corriger ou supprimer les noms et numéros enregistrés.
- **Historique (admin)** : journal de toutes les sorties et de tous les retours, avec l'outil, l'emprunteur, la date et l'heure.
- **Tableau de bord (admin)** : nombre total d'outils, outils sortis et derniers mouvements.

## Parcours utilisateur
**Emprunteur**
1. Il ouvre l'application. L'accueil affiche un grand bouton « Scanner ».
2. Il approche le tag de l'outil. L'app affiche l'outil et son statut.
3. Si l'outil est disponible, il choisit son nom dans la liste déroulante ou ajoute nom + téléphone, puis confirme la « Sortie ».
4. Plus tard, il scanne le même tag et confirme le « Retour ».

**Administrateur**
1. Il touche une fois le titre, saisit le mot de passe et arrive dans l'espace admin.
2. Il scanne un tag neuf. L'app voit qu'il est inconnu et ouvre la page de création. Il prend la photo de l'outil, remplit la fiche et valide. L'identifiant est écrit sur le tag et l'app le confirme. Il peut aussi créer un outil depuis le bouton « Nouvel outil ».
3. Il consulte la liste des outils, les emprunteurs, l'historique et le tableau de bord.
4. Pour emprunter lui-même un outil, il le scanne et se choisit dans la liste déroulante. Ses emprunts apparaissent dans la liste et l'historique comme ceux des autres.
5. Il se déconnecte et revient à l'accueil public.

## Ambiance UI/UX
- Pensée d'abord pour le téléphone. Gros boutons utilisables avec des gants, contraste fort, lisible en atelier.
- Un grand bouton « Scanner » sur l'accueil, et une animation claire pendant l'attente du tag.
- Retour immédiat après chaque scan, sortie, retour ou écriture : couleur, vibration et message.
- Look robuste, de style industriel. L'espace admin reste confortable sur ordinateur pour consulter les données.

## Phases
- **Phase 1 – MVP (construite maintenant)** : accueil public avec scan, sorties avec choix ou ajout de l'emprunteur (nom + téléphone), retours, accès admin caché par mot de passe, création d'outils avec photo et écriture du tag NTAG213 (ouverture automatique sur tag inconnu quand l'admin est connecté), liste des outils, liste des emprunteurs, historique et tableau de bord.
- **Phase 2** : date de retour prévue avec alerte de retard, rappel par SMS ou WhatsApp à l'emprunteur, photo de l'état de l'outil au retour, export CSV de l'inventaire et de l'historique.
- **Phase 3** : plusieurs sites ou dépôts, gestion de l'entretien et des contrôles périodiques, statistiques d'utilisation, mode hors-ligne avec synchronisation.

## Hypothèses
- La connexion Google prévue au départ est supprimée. Il n'y a plus qu'**un seul compte administrateur, protégé par mot de passe**. Ce mot de passe est saisi dans un champ sécurisé au moment de la construction et n'est jamais écrit dans le code. L'administrateur peut le changer depuis son espace.
- Sans mot de passe, on peut seulement scanner, sortir et rendre un outil. On ne voit ni la liste complète, ni l'historique, ni les téléphones des autres emprunteurs. Pour la liste déroulante, l'accueil public affiche seulement les noms. Le téléphone n'apparaît que côté admin.
- Si personne n'est connecté en admin, un tag inconnu affiche simplement « Outil non enregistré ». La création d'un outil est réservée à l'admin.
- Il y a une seule photo par outil. Elle est réduite automatiquement sur le téléphone avant l'envoi, pour aller vite, et elle est stockée en ligne de façon sécurisée. La photo est facultative : on peut créer l'outil sans photo et l'ajouter plus tard.
- Le retour ne demande pas de nom : il clôture automatiquement la sortie en cours de cet outil.
- L'admin a deux statuts séparés. Le **compte admin** (le mot de passe) donne accès à la gestion. Comme **emprunteur**, il est une personne de la liste, avec son nom et son téléphone, ajoutée une fois comme tout autre emprunteur. Ses sorties ne sont pas choisies automatiquement : il se sélectionne lui-même, ce qui permet aussi de sortir un outil pour quelqu'un d'autre.
- C'est une application web. La lecture et l'écriture NFC ne marchent que dans **Chrome sur Android**, avec le NFC activé. Sur les autres appareils, une saisie manuelle de la référence de l'outil sert de solution de secours.
- Le tag contient seulement l'identifiant unique de l'outil, sous forme de texte. Il ne contient pas de lien et n'est pas verrouillé, pour pouvoir le réécrire.
- L'application gère un seul inventaire commun et son interface est en français.
