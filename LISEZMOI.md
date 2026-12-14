# WASI CAR CONTROL : version corrigée (14/12/2026)

## Fichiers à mettre en ligne (tous dans le même dossier que index.html)
- index.html : remplace l'ancien.
- manifest.webmanifest, sw.js, icon-192.png, icon-512.png, icon-maskable-512.png : nouveaux. Ils rendent l'application installable sur le téléphone (écran d'accueil), permettent l'ouverture sans réseau et les notifications. Le site doit être en HTTPS.
- Aucune règle Firestore à changer.

## Bugs corrigés
1. Écran de connexion qui pouvait disparaître au chargement (erreur React à chaque ouverture qui redessinait toute la page). Corrigé, et protection ajoutée : tant que personne n'est connecté, l'écran de connexion revient s'il est retiré.
2. Montant « Facturé » des rapports, colonne « Montant » de l'export Excel et total de l'historique client : ne comptaient pas les suppléments du retour (carburant, kilomètres) ni les remises. Ils utilisent maintenant le montant réellement dû.
3. Texte de test visible sur la page Clients « [version suppression-clients 07/12] » : retiré.
4. Fenêtre des notifications bloquée sur « Chargement… » quand sw.js n'était pas en ligne : corrigé.
5. sw.js pouvait ne jamais s'installer si la page avait fini de charger avant la vérification : corrigé.
6. Icône du site déclarée comme SVG alors que c'est une image PNG : corrigé.
7. Rappel « aucune sauvegarde depuis 30 jours » : n'apparaît plus sur une base vide, et la date de la dernière sauvegarde est partagée entre les appareils (document meta/backup).

## Notifications
- Bouton 🔔 en bas à droite, sur chaque appareil. Le chiffre rouge indique le nombre d'alertes.
- Alertes : retour en retard, sortie et retour prévus aujourd'hui, fin d'assurance et de visite technique (aux jours réglés dans Paramètres, par défaut 30, 15, 5, 1 et 0 jours), assurance ou visite expirée (rappel chaque semaine). Chaque alerte n'est envoyée qu'une fois par appareil.
- Application ouverte ou en arrière-plan : fonctionne sans serveur.
- Application fermée : seulement si le service d'envoi /api/push (et sa tâche du matin) est installé sur l'hébergement. S'il n'y est pas, la fenêtre 🔔 l'indique et les alertes arrivent à la prochaine ouverture.
- iPhone / iPad : iOS 16.4 ou plus récent, et l'application doit être ajoutée à l'écran d'accueil (Safari, Partager, « Sur l'écran d'accueil ») puis ouverte depuis l'icône. Dans Safari seul, Apple ne permet pas les notifications.
- Android / ordinateur : Chrome, Edge ou Firefox.

## Téléphone
- Plus de zoom automatique sur iPhone quand on touche un champ.
- Fenêtres (ajout, modification) affichées en bas de l'écran, pleine largeur, boutons plus grands.
- Messages d'état et bouton 🔔 placés au-dessus de la barre de navigation et de la barre de l'iPhone.
- Contrat et reçu : sur téléphone et tablette, ils s'ouvrent dans une page avec un bouton « Imprimer / PDF ».
