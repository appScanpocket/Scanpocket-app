# Scanpocket

Application web (PWA) d'inventaire de pièces par lecture de codes-barres, utilisable hors ligne sur téléphone Android.
Elle fonctionne **entièrement en local** : un PC Windows sert de serveur sur le réseau wifi. Aucun service externe.

## Organisation

| Dossier | Contenu |
|---|---|
| `application/` | Sources de l'application (interface, hors ligne, lecture des bons de livraison, icônes) |
| `serveur/` | Serveur (Node.js 24, sans dépendance), installation Windows, tests, livraison |
| `regles/` | `regles.json` : règles de sécurité d'accès aux données, appliquées par le serveur |
| `service/` | `Code.gs` : envoi des alertes, administration et restauration, exécuté par le serveur |
| `doc/` | Documentation et contrat d'interface |

## Trois environnements

| Environnement | Usage | Ports (HTTPS / HTTP) |
|---|---|---|
| local | Poste de développement | 8643 / 8280 |
| test | Essais avant mise en service | 8543 / 8180 |
| prod | Utilisation réelle | 8443 / 8080 |

## Utilisation

Double-cliquer sur `tools\tools.cmd` : construire, tester, lancer l'environnement local, préparer une livraison test ou prod, envoyer vers GitHub.

Guide d'installation du serveur : `serveur/GUIDE_INSTALLATION.md`.

## Licences tierces

`application/src/vendor/LICENSE-html5-qrcode-Apache-2.0.txt` et `application/bl/LICENCES.md`.
