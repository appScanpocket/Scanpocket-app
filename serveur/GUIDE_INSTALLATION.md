# Scanpocket local - guide d'installation

Scanpocket tourne ici **entièrement en local** : un PC Windows sert l'application aux téléphones Android du même wifi. Aucune donnée ne quitte le réseau, aucun compte cloud n'est nécessaire.

## Ce qu'il faut

| Élément | Détail |
|---|---|
| PC serveur | Windows 10 ou 11, allumé quand on utilise l'application, sur le même wifi que les téléphones. |
| Droits | **Administrateur**, seulement pour l'installation (pare-feu et démarrage automatique). |
| Node.js | Version 24 ou plus ([nodejs.org](https://nodejs.org)), **sauf** si la livraison contient le dossier `runtime` (version « avec Node »). |
| Téléphones | Android avec Chrome. |
| Adresse du PC | Idéalement une **IP fixe** (réservation DHCP dans le routeur). Si elle change, le serveur régénère son certificat au redémarrage ; les téléphones n'ont rien à refaire, mais l'adresse à ouvrir change. |

> **Le plus simple : double-cliquer sur `scanpocket.bat`.** Ce menu numéroté propose toutes les actions ci-dessous (installer, démarrer, arrêter, relancer, adresses, sauvegarde, import, journal, désinstallation).

## 1. Installer le serveur (une seule fois)

1. Copier le dossier `Scanpocket-local` sur le PC, à un emplacement durable (par exemple `C:\Scanpocket`).
2. Double-cliquer **`installer.bat`** et accepter la demande d'élévation Windows.
3. Répondre aux questions :
   - adresse e-mail, nom et mot de passe du **premier SuperAdmin** (il créera ensuite toutes les autres personnes dans l'application) ;
   - chemin d'une **sauvegarde** à importer (facultatif, voir plus bas).
4. L'assistant ouvre les ports pour le **réseau local uniquement**, crée la tâche « Scanpocket » (démarrage avec Windows) et lance le serveur. Il affiche à la fin les adresses à utiliser.

Ensuite : **`arreter.bat`** arrête le serveur, **`relancer.bat`** le remet en marche, **`desinstaller.bat`** retire le démarrage automatique et le pare-feu (les données sont conservées). Pour lancer le serveur à la main sans l'installer : `demarrer.bat`.

## 2. Préparer chaque téléphone (une seule fois)

Le téléphone doit faire confiance au serveur : sans cela, la caméra et le mode hors ligne ne fonctionnent pas.

1. Sur le téléphone (même wifi), ouvrir dans Chrome **`http://<adresse du PC>:8080`** (affichée par l'installation).
2. Appuyer sur **Télécharger le certificat**.
3. **Réglages**, puis Sécurité et confidentialité, puis Plus de paramètres de sécurité, puis **Chiffrement et identifiants**, puis **Installer un certificat**, puis **Certificat CA** (accepter l'avertissement) et choisir le fichier téléchargé. Le nom des menus varie selon la marque.
4. Ouvrir **`https://<adresse du PC>:8443`**, puis le menu de Chrome, puis **Installer l'application** (ou Ajouter à l'écran d'accueil).

## 3. Créer les personnes et leur donner accès

Il n'y a **pas d'e-mail** : un administrateur remet à chaque personne un **code d'activation**.

1. Connecté en administrateur : **Administration, puis Utilisateurs, puis Ajouter une personne** (adresse, nom, rôles).
2. Dans la même liste, **Codes d'activation**, puis **Créer un code** pour la personne. Un code ressemble à `ABCDE-FGHJK` ; il est valable **72 heures** et ne sert **qu'une fois**.
3. Donner le code à la personne (de vive voix ou par message). Sur son téléphone : écran de connexion, **Première fois : j'ai un code**, saisir l'adresse, le code et choisir un mot de passe (8 caractères au moins).
4. Mot de passe oublié : l'administrateur crée simplement un **nouveau code**.

## 4. Alertes

Les messages qui partaient par e-mail (demandes, décisions, réceptions, seuils, inventaires, envois planifiés) apparaissent dans la **cloche** de l'en-tête. Les règles se règlent comme avant dans **Administration, puis E-mails**. Le « déclencheur horaire » des envois planifiés est assuré par le serveur.

## 5. Sauvegardes

| Quoi | Où | Comment |
|---|---|---|
| Copie automatique de la base | `donnees\sauvegardes\scanpocket_AAAAMMJJ.db` | Une par jour, 14 conservées (réglable dans `config.json`). |
| Sauvegarde complète depuis l'appli | Administration, Sauvegardes | Fichier `.zip` à garder **hors du PC** (clé USB, autre machine). |
| Restauration exacte depuis l'appli | Administration, Sauvegardes | Réservée au SuperAdmin ; remplace articles, journal, magasins, prix, inventaires, réglages. |
| Restauration d'une copie `.db` | Arrêter le serveur (`arreter.bat`), remplacer `donnees\scanpocket.db` (et supprimer `scanpocket.db-wal` et `scanpocket.db-shm`) par la copie voulue, puis `relancer.bat` | Rétablit **aussi** les personnes et les comptes. |

**À faire régulièrement :** copier le dossier `donnees` (ou au minimum `donnees\sauvegardes`) sur un support externe.

Import d'une sauvegarde en ligne de commande : `node serveur.js importer <fichier.zip>` (ou `runtime\node.exe serveur.js importer ...`), serveur arrêté. Seules les sauvegardes complètes de la **nouvelle** application (version 4, `app = scanpocket`) sont acceptées ; l'ancienne application (`inventaire-pieces`) est refusée.

## 6. Mettre à jour

1. Arrêter le serveur (`arreter.bat`).
2. Remplacer les dossiers `app`, `serveur`, `regles`, `service` et les fichiers `.bat`, `serveur.js` par ceux de la nouvelle livraison. **Ne pas toucher** à `donnees` ni à `config.json`.
3. Relancer le serveur avec `relancer.bat`.

### Mise à jour simplifiée

Dans `scanpocket.bat`, choix **M** : décompressez le nouveau zip dans un dossier temporaire, glissez ce dossier dans la fenêtre, puis confirmez. Le programme arrête le serveur, sauvegarde les données, remplace les fichiers de l'application (jamais `donnees` ni `config.json`), puis relance. Une livraison d'un autre environnement (test à la place de prod) est refusée.

## 7. En cas de problème

| Symptôme | Cause probable | Action |
|---|---|---|
| Le téléphone ne se connecte pas | Pare-feu, autre wifi, mauvaise adresse | Vérifier que le PC et le téléphone sont sur le même wifi ; relire l'adresse avec `node serveur.js adresses`. |
| « Connexion non privée » | Certificat pas installé, ou navigateur à fermer | Refaire l'étape 2 ; fermer complètement Chrome puis rouvrir. |
| La caméra ne démarre pas | Page ouverte en `http://` | Ouvrir l'adresse en **`https://`** (port 8443). |
| Adresse changée | Le PC a reçu une autre IP | Redémarrer le serveur ; ouvrir la nouvelle adresse (réserver l'IP dans le routeur pour éviter cela). |
| Rien ne répond après un redémarrage du PC | Tâche arrêtée | Lire `donnees\serveur.log` ; lancer `relancer.bat`. |
| Un enregistrement est refusé | Droits de la personne | Le serveur journalise les refus (code 401 et motif) dans `donnees\serveur.log`. |

## Sécurité en bref

- Le serveur n'est ouvert qu'au **réseau local** (règle de pare-feu limitée au sous-réseau).
- Les mots de passe sont stockés sous forme d'empreinte ; un compte est bloqué 5 minutes après 8 échecs.
- Les règles de sécurité de la base sont celles de la version Firebase (fichier `regles\rules.json`).
- Le certificat est propre à ce serveur ; la clé de l'autorité (`donnees\certificats\ca.key.pem`) ne doit pas être copiée ailleurs.

## Environnements

Trois environnements existent, chacun avec son espace de données, ses ports et son nom de tâche. Ils peuvent coexister sur un même PC, dans des dossiers distincts.

| Environnement | Usage | Espace | Ports (HTTPS / HTTP) | Tâche et pare-feu |
|---|---|---|---|---|
| local | Poste de développement | dev | 8643 / 8280 | Scanpocket-local |
| test | Essais avant mise en service | test | 8543 / 8180 | Scanpocket-test |
| prod | Utilisation réelle | prod | 8443 / 8080 | Scanpocket |

L'environnement est fixé à la livraison (`node livrer.js --env test` ou `--env prod`, ou le menu `outils.bat`). Un téléphone peut utiliser plusieurs environnements : chacun a sa propre adresse (port) et son propre certificat à installer.
