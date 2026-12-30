# Lounis Film Vault

[Français](https://lounisouamri.github.io/loulou/?lang=fr) · [English](https://lounisouamri.github.io/loulou/?lang=en)

C’est avec ce site que j’ai fait mes premiers pas dans le développement web. J’y rassemble tous les films que j’ai vus au fil des années, pour leur donner une note et garder une trace de chacun.

## Utilisation

- Le sélecteur FR / EN mémorise la langue. Les liens partagés indiquent la langue choisie.
- Un clic sur le logo ou le nom rétablit la grille d’accueil, le premier film et les filtres par défaut. Les favoris, les notes personnelles et la langue sont conservés.
- Le clap ramène en haut de la page sans modifier la recherche.

- Recherche par titre, titre alternatif, année, genre, acteur ou cinéaste. Les accents sont facultatifs.
- Filtres par genre, décennie et note. Le tri conserve les résultats de recherche.
- Vue en grille ou en liste, fiches, bandes-annonces et statistiques du carnet.
- Chaque visiteur conserve ses propres notes, ses favoris et sa vue dans le stockage local du navigateur. Ils restent propres à l’appareil et à l’adresse du site. Effacer les données du navigateur les supprime.
- La recherche vocale utilise la reconnaissance du navigateur lorsqu’elle est disponible. Elle peut nécessiter l’autorisation du micro et un traitement distant par le fournisseur du navigateur.

## Essai sur ordinateur

Le site est statique. Aucun compte, secret ou outil de compilation à configurer. Ouvrir `index.html` ou démarrer un serveur depuis le dossier du projet.

```sh
python -m http.server 8080 --bind 127.0.0.1
```

Ouvrir [localhost:8080](http://127.0.0.1:8080/). Sur Windows, utiliser `py` si nécessaire. Pour GitHub Pages, publier la racine de la branche `main`. Les chemins relatifs permettent de conserver le sous-dossier `/loulou/`.

## Ajouter un film depuis le site

Le lien **Administration** en bas du site ouvre [l’accès propriétaire](https://lounisouamri.github.io/loulou/admin.html). GitHub Pages sert une page de connexion publique. L’interface vérifie le compte de LounisOuamri et GitHub contrôle les droits d’écriture à chaque publication.

1. Dans **Créer mon jeton GitHub**, suivre le lien vers GitHub et créer un jeton à durée limitée (*fine-grained personal access token*). Cocher **Only select repositories**, choisir uniquement **LounisOuamri/loulou** et accorder **Contents → Read and write**. Laisser **Metadata** en lecture seule.
2. Conserver le jeton dans un gestionnaire de mots de passe. Le saisir uniquement sur la page officielle d’administration. Le site l’envoie uniquement à l’API GitHub et le conserve en mémoire le temps de la session. La déconnexion, le rechargement, la fermeture de l’onglet ou 15 minutes d’inactivité mettent fin à la session.
3. Chercher un titre, de préférence original, ou coller un lien ou un identifiant IMDb. Les recherches sont envoyées à Cinemeta et les affiches proviennent de MetaHub. Si la recherche est indisponible, saisir l’identifiant IMDb et compléter la fiche manuellement.
4. Vérifier l’affiche, le titre, l’année et la saga proposée. La suggestion dépend du titre. Pour une première suite, sélectionner le titre du premier film dans le champ **Saga**. Pour un film indépendant, laisser ce champ vide. La note est facultative et publique.
5. Cliquer sur **Ajouter et publier**. L’interface relit le catalogue, vérifie les doublons IMDb et enregistre la nouvelle version de `data/films.js` dans la branche `main`. Chaque publication crée un commit. GitHub Pages peut prendre quelques minutes pour rendre le changement visible.

Le jeton autorise l’écriture dans les fichiers du dépôt. Ne jamais le partager ou l’enregistrer dans le code. En cas de perte ou d’exposition, [le révoquer sur GitHub](https://github.com/settings/personal-access-tokens) et en créer un nouveau. La déconnexion du site ne révoque pas le jeton.

## Format des données

Dans [data/films.js](data/films.js), insérer une ligne après le crochet ouvrant du tableau. Exemple de format pour une fiche existante, à adapter avec un identifiant IMDb unique et une note sur dix.

```js
{"id":"tt0816692","title":"Interstellar","rating":8.9,"year":2014,"genres":["Aventure","Science-fiction"],"minutes":169,"director":"Christopher Nolan","trailer":"zSWdZVtXT7E"},
```

Pour un film sans note, utiliser `null`. Les champs `titleEn` (titre anglais), `aliases` (liste de titres), `cast` (texte) et `trailer` (identifiant YouTube) sont facultatifs. Pour une suite, reprendre la valeur exacte du champ `saga` des autres volets et indiquer son année de sortie dans `year`. Le carnet regroupe automatiquement chaque saga à sa première apparition dans le tableau et classe les films par année de sortie. À année égale, l’ordre du tableau est conservé. Pour changer la sélection en haut de l’accueil, mettre à jour `featured` dans [app.js](app.js) et l’image préchargée dans [index.html](index.html). La première bannière est propre à Interstellar.

## Historique du catalogue

La [version avant refonte](https://github.com/LounisOuamri/loulou/tree/e6cf2011d6ae91a86694c7ec9429fd6bb5d3d619) contient les 501 entrées d’origine. La migration a regroupé neuf paires de doublons, y compris les titres alternatifs. La collection comptait alors 489 films, deux séries et une entrée pour la saga 007. Seuls les films contribuent aux statistiques. La durée cumulée additionne les durées disponibles, sans compter les visionnages multiples.

Les notes reprises du site sont historiques et ne sont pas synchronisées avec IMDb. Les deux valeurs de Fast & Furious ont été conservées dans les données, la première sert à l’affichage. La remarque sur Ronaldo est conservée comme clin d’œil hors notation. Plusieurs liens ont été corrigés, notamment ceux de Warfare et Spider-Man 3.

## Sources et crédits

Les métadonnées complémentaires viennent de [Cinemeta](https://v3-cinemeta.strem.io/). Les visuels sont chargés à distance depuis MetaHub et TMDB. Les fiches restent lisibles sans images. Les liens externes mènent notamment à IMDb, AlloCiné et YouTube. Les visuels et contenus tiers restent la propriété de leurs ayants droit. Ce projet indépendant n’est ni approuvé ni certifié par TMDB.

Le code est sous [licence MIT](LICENSE). [Licences des polices Manrope, Oooh Baby et des icônes Lucide](assets/LICENCES.txt).

## Vérifications

Une fois le serveur local lancé, exécuter les commandes suivantes dans un deuxième terminal.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/test_site.py
python tests/test_admin.py
```

Les tests vérifient les formats mobile et ordinateur, la navigation, les filtres, le chargement progressif, les favoris et le fonctionnement sans images distantes.

Les tests de l’administration interceptent les requêtes GitHub et Cinemeta. Ils utilisent un jeton fictif, sans publication réelle.
