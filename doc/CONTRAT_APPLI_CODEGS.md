# Contrat application <-> Code.gs (service d'envoi, restauration exacte, comptes)

Ecrit par la session Application (2026-10-17) pour que la session Regles ecrive le Code.gs de la nouvelle application SANS lire le code de l'application.
Source : tous les appels `Emails.appeler(...)` de EnvDev\src (socle\emails.js, socle\utilisateurs.js, ecrans\emails.js, ecrans\sauvegarde_complete.js). Le test Outils\dev_sauvegardes_appli.js verifie que chaque action du code est decrite ici et inversement.
L'application n'appelle JAMAIS Code.gs tant qu'aucune URL n'est saisie (ecran E-mails > Adresse du service d'envoi) : aucune URL par defaut, l'ancien script n'est jamais utilise.

## 1. Transport (identique pour toutes les actions)
- `POST <URL saisie>` ; en-tete `Content-Type: text/plain;charset=utf-8` (evite la pre-requete CORS) ; corps = JSON ; l'URL doit etre de la forme `https://script.google.com/macros/s/<id>/exec`.
- La reponse est lue comme TEXTE puis analysee en JSON ; tout texte non JSON est affiche comme « reponse illisible (HTTP <code>) : <debut du texte sans balises> ».
- Reponse attendue : toujours un objet JSON `{ ok: true|false, ... }`. En cas d'echec : `{ ok: false, error: "<message en francais, court>" }` (affiche tel quel a la personne).

## 2. Champs communs de TOUTE requete
| Champ | Valeur |
|---|---|
| `action` | nom de l'action (section 4) |
| `idToken` | jeton d'identite Firebase Auth du projet **scanpocket-7edc8** de la personne connectee (renouvele si besoin) |
| `env` | `"dev"`, `"test"` ou `"prod"` (minuscules). Il n'y a plus de champ `room`. |

Code.gs doit : (1) refuser (`{ok:false,error:"environnement inconnu"}`) tout `env` hors liste blanche `dev|test|prod` ; (2) verifier `idToken` aupres du projet scanpocket-7edc8 (cle d'API du projet) et exiger `email_verified == true` ; (3) retrouver la personne comme les regles : cle d'adresse = adresse en minuscules avec « . » remplace par « , » ; `<env>/acces/<cle>` = code ; `<env>/personnes/<code>` doit exister avec `etat == "actif"` et `cle == <cle>` ; les roles sont les cles a `true` de `<env>/personnes/<code>/roles` ; (4) controler le droit de l'action (section 4) ; (5) ne lire et n'ecrire que sous `<env>/` (jamais la racine, jamais un autre environnement).

## 3. Rappels sur les donnees (sous `<env>/`)
- `mouvements/<id>` : lignes du journal ; `demande`, `<id>~d` (approbation ou refus), `<id>~c` (cloture), `reception`, `entree`, `sortie`, `inventaire`, `import`, `modification`. Champs : code, delta, type, by (code de l'auteur), t, saisie, note, demande, lg, s...
- `mailrules/<evenement>` = `{ on, req, roles[], people[] (CODES de personnes), subject?, msg? }` pour demande, decision, reception, cloture, seuil, resume, inventaire ; `mailrules/schedules/<id>` = `{ on, onlyIfAny, report (acommander|peremptions|demandes), freq (day|week|month), hour, dow, dom, roles[], people[], subject?, msg? }` ; `mailrules/cfg` = `{ days }` (conservation du journal des e-mails, 0 = toujours).
- Adresse d'une personne : `personnes/<code>/cle` avec « , » remplace par « . » (c'est la SEULE trace d'adresse : ne jamais la renvoyer a l'application).
- `emails/<id>` (journal des envois, `t` = date en ms) et `emailsent/...` (compteurs) : ecrits UNIQUEMENT par Code.gs ; l'application ne les ecrit jamais (regles : `.write false`).

## 4. Actions
### 4.1 `notify` — signaler un evenement (toute personne active)
Requete : `{ action:"notify", event, id, extra }`.
- `event` : `demande` | `decision` | `reception` | `cloture` | `seuil` | `resume` | `inventaire`.
- `id` : identifiant de la ligne du journal qui a declenche l'evenement : `demande` -> id de la demande ; `decision` -> `<id>~d` ; `cloture` -> `<id>~c` ; `reception` -> id de la reception. Pour `seuil` : `""` ; pour `resume` : un identifiant aleatoire ; pour `inventaire` : id de la session d'inventaire.
- `extra` (objet, peut etre `{}`) : `seuil` -> `{ code, stock }` ; `resume` -> `{ source, items:[{code, stock}] }` (300 au plus) ; `inventaire` -> `{ nom, perimetre, total, comptees, non, ecarts, toleres, top[] }` ; autres : `{}`.
Comportement attendu : lire `mailrules/<event>` ; si `on` est faux, repondre `{ok:true, sent:0}` ; pour les evenements du journal, relire la ligne `mouvements/<id>` (elle est ecrite par la synchro de l'appareil, parfois apres l'appel) ; calculer les destinataires = personnes actives dont un role est dans `roles[]`, plus les `people[]` (codes), plus le demandeur si `req` (auteur `by` de la demande) ; construire l'e-mail avec `subject` / `msg` (modeles : voir socle\emails.js DEF_TPL et TPL_TAGS) ; ecrire une ligne dans `emails/` (quantite d'envois, quotas dans `emailsent`).
Reponse : `{ ok:true, sent:<n> }` ; **`{ ok:false, error:"... introuvable ..." }`** si la ligne n'est pas encore visible : l'application REESSAIE (12 fois au plus, a chaque synchro) ; toute autre erreur supprime l'evenement de la file de l'appareil (pas de nouvel essai).

### 4.2 `test` — e-mail de test (Admin)
Requete : `{ action:"test" }`. Envoie un message de test a l'adresse du jeton. Reponse : `{ ok:true }` | `{ ok:false, error }`.

### 4.3 `sched_now` — envoyer un envoi planifie maintenant (Admin)
Requete : `{ action:"sched_now", id }` (`id` = identifiant sous `mailrules/schedules`). Reponse : `{ ok:true, sent:<n>, note?:"..." }` (`sent` = 0 avec une `note` si « rien a signaler ») | `{ ok:false, error }`.

### 4.4 `trigger_status`, `trigger_install`, `trigger_remove` — declencheur horaire (Admin)
Requete : `{ action:"trigger_status"|"trigger_install"|"trigger_remove", minutes:60|30 }`. Reponse : `{ ok:true, active:<bool>, minutes:30|60 }` | `{ ok:false, error }`. `active` faux affiche « inactif : les envois planifies ne partent pas ».

### 4.5 `clean` — nettoyer le journal des e-mails (Admin)
Requete : `{ action:"clean", days:<entier 0..3650> }` (**0 = TOUT supprimer, reserve au SuperAdmin** : Code.gs refuse 0 a un Admin simple ; **30..3650 : Admin** ; 1 a 29 sont REFUSES pour tous). Supprime les lignes de `emails/` plus anciennes que `days` jours, ou toutes si `days` = 0 ; Code.gs ecrit ensuite une ligne de trace (le journal n'est jamais vraiment vide apres un nettoyage). Reponse : `{ ok:true, removed:<n> }` | `{ ok:false, error }` (ex. « duree minimale : 30 jours »). L'ecran offre 1 mois, 3 mois, 6 mois, 12 mois, 3 ans, et « Tout supprimer » (0) SEULEMENT au SuperAdmin (un Admin simple ne l'a pas, et un appel direct est refuse par l'ecran avant toute requete) ; pour 0, il demande le code de confirmation (« tout le journal sera efface ») ; une duree de 1 a 29 est refusee avant tout appel. Resultat affiche : « N ligne(s) supprimee(s) ». Le nettoyage AUTOMATIQUE lit `mailrules/cfg/days` (entier ; l'ecran offre 30, 90, 180, 365 ou 0 = « Toujours » = pas de nettoyage automatique) et applique au moins 30 jours.

### 4.6 `restore` — restauration EXACTE d'une sauvegarde complete (SuperAdmin : role `superadmin`)
Requete : `{ action:"restore", zip:"<base64 d'une archive ZIP contenant UN fichier sauvegarde.json>", simuler?:true, nom?:"<nom du fichier>" }`.
Le JSON est une sauvegarde complete version 4 : `{ app:"scanpocket", version:4, exporte:<ISO>, environnement:"DEV"|"TEST"|"PROD", versionApplication, par, comptes:{items,mouvements,magasins,prix,inventaires,reglages,ext[,images]}, items, mouvements, magasins, prix, inventaires, reglages, ext[, images] }`.
Controles : `app == "scanpocket"` (un fichier de l'ancienne application, `inventaire-pieces`, est REFUSE), `version == 4`, `environnement` (majuscules) == `env` de la requete, les nombres de `comptes` correspondent au contenu.
- `simuler:true` : ne modifie rien. Reponse : `{ ok:true, actuel:{items,mouvements,magasins,inventaires,prix,images}, fichier:{ exporte, environnement, avecPhotos:<bool>, comptes:{...} } }` (comptes de la base ACTUELLE et du fichier, pour la confirmation affichee).
- sans `simuler` : remplace sous `<env>/` EXACTEMENT les noeuds du fichier (`items`, `mouvements`, `magasins`, `prix`, `inventaires`, `reglages`, `ext`, et `images` seulement si le fichier en contient) puis ecrit `<env>/meta/purgeAt` = maintenant en ms (les appareils vident alors leur copie locale). Ne touche JAMAIS `personnes`, `acces`, `annuaire`, `mailrules`, `emails`, `emailsent`. Reponses :
  - reussite : `{ ok:true, ecrit:[<noeuds remplaces>], purgeAt:<ms>, fichier:{ comptes, exporte, environnement }, actuel:{...}, mail:{ envoyes:<n>, erreur:"" } }` ; l'ecran affiche les chiffres du fichier, la liste `ecrit` et le resultat du mail de trace (`mail.erreur` non vide = « non envoye ») ;
  - **interrompue** : `{ ok:false, partielle:true, ecrit:[...], nonEcrit:[...], error:"restauration INTERROMPUE (...) : deja remplaces ... ; NON remplaces ... etat melange ... refaire la restauration avec le meme fichier" }` : le repere `meta/purgeAt` n'est PAS pose ; l'ecran affiche « Restauration exacte INTERROMPUE — etat melange », `error`, les deux listes et la consigne « refaire avec le MEME fichier », et ne relance pas la synchro ;
  - autre refus : `{ ok:false, error }`.

### 4.7 `diagnostic_auth` — diagnostic des autorisations du script (Admin)
Requete : `{ action:"diagnostic_auth" }`. Reponse : `{ ok:true, version:"<version du script>", scopes:[...], cloudPlatform:<bool>, base:"ok"|"refusee (HTTP 401)"|"injoignable", expireDans?:<s> }` | `{ ok:false, error, http?, version? }`. `cloudPlatform` vrai = l'autorisation « cloud-platform » est presente dans le jeton du script ; `base` = acces du compte du script a la base (lecture d'un chemin sans donnee). `doGet` ne fait plus aucun appel (texte fixe) : c'est CETTE action, depuis l'ecran Utilisateurs > Supprimer un compte de connexion > Diagnostic des autorisations, qui sert a tester les droits du deployeur ; l'ecran affiche « Acces a la base : ok » ou « PROBLEME — refusee (HTTP 401) : le compte qui execute le script doit etre proprietaire du projet Firebase ».

### 4.8 `delete_login` — supprimer le compte de connexion d'une adresse (Admin ; commun aux 3 environnements)
Requete : `{ action:"delete_login", cle:"<cle d'adresse>" | adresse:"<adresse en minuscules>", siPlusDeFiche?:true }`. `cle` = la cle d'adresse deja normalisee, celle de `personnes/<code>/cle` (memes motifs que les regles : `[a-z0-9@,_+-]`, 1 a 768 signes) : l'application la lit dans la fiche AVANT de l'anonymiser et n'a pas a retaper l'adresse ; si `adresse` et `cle` sont donnees ensemble elles doivent correspondre. L'adresse n'est ecrite ni journalisee nulle part. Garde-fous : Admin ou SuperAdmin (role relu dans la base), jamais son propre compte, balayage des 3 bases (pointeur `acces/<cle>` OU fiche `personnes/*` a cette cle, y compris fiches « retire »), relu a nouveau juste avant la suppression.
- Sans `siPlusDeFiche` : s'il reste une fiche, refus `{ ok:false, error:"cette personne a encore une fiche dans : DEV, TEST ...", reste:["dev","test"] }` (comportement d'origine).
- Avec `siPlusDeFiche:true` (valeur booleenne exacte) : s'il reste une fiche, ce n'est PAS une erreur : `{ ok:true, supprime:false, reste:["dev","test"] }` (noms des bases) ; s'il n'en reste aucune, le compte de connexion est supprime : `{ ok:true, supprime:true, reste:[] }` ; compte de connexion introuvable : `{ ok:true, supprime:false, introuvable:true, reste:[], note:"aucun compte de connexion pour cette adresse" }`.
Autres refus : `{ ok:false, error }` (« adresse invalide », « cle invalide », « adresse et cle ne correspondent pas », « tu ne peux pas supprimer ton propre compte de connexion », refus de l'API Identity avec son motif). Une ligne de trace sans adresse est ecrite dans `emails/` apres une suppression.

## 5. Actions NON utilisees
- `anonymise` : l'anonymisation est faite par l'application elle-meme (suppression de `acces/<cle>` et `personnes/<code>`, puis `annuaire/<code>` = `"<code> - anonymise"`), sans Code.gs.
- Les actions `decide`, `receive`, `edit`, `attente`, `valide`, `rejet`, `ignorer` qu'on peut croiser dans l'ancien code sont des libelles d'ecran, pas des actions de Code.gs.

## 6. Ce que Code.gs ne doit jamais faire
Utiliser un `env` non valide ; lire ou ecrire hors de `<env>/` ; ecrire `personnes`, `acces`, `annuaire` (identite : session Regles / Admin dans l'application) ; renvoyer une adresse e-mail dans une reponse ; accepter un `idToken` d'un autre projet Firebase ; executer une action d'Admin ou de SuperAdmin sans relire les roles dans la base.
