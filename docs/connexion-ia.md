[Accueil](../README.md) · [Installation](installation.md) · [Manuscrit](manuscrit.md) · [Univers](univers.md)

# Connecter un modèle à Sillage

Vous pouvez explorer Dûr, écrire et lancer une simulation sans connexion IA. Pour un premier essai avec un modèle, ouvrez une **copie d’exemple** et gardez la vérification des envois. Vous pourrez ainsi lire exactement ce que l’atelier s’apprête à transmettre.

## 1. Démarrer LM Studio

1. Sur l’ordinateur qui fait tourner le modèle, ouvrez [LM Studio](https://lmstudio.ai/). Préparez un modèle de dialogue capable de répondre en français. Un modèle de type *Instruct* ou *Chat* convient pour cet essai. Un modèle d’*embeddings* produit des représentations numériques du texte.
2. Dans l’onglet **Developer**, démarrez le serveur avec **Start server** et relevez le port. Le [guide du serveur local](https://lmstudio.ai/docs/developer/core/server) décrit ce démarrage.
3. Dans les [réglages du serveur](https://lmstudio.ai/docs/developer/core/server/settings), activez **Enable CORS** pour que le navigateur puisse lire les réponses. Si Sillage tourne sur **un deuxième ordinateur**, activez aussi [Serve on Local Network](https://lmstudio.ai/docs/developer/core/server/serve-on-network). Gardez ce réglage désactivé si tout fonctionne sur le même poste.

## 2. Connecter Sillage

Dans **Agents → Réglages de la discussion**, ouvrez **Connexion IA**. Si vous avez déjà choisi un modèle, cliquez sur son nom. Vous retrouverez aussi ce bouton dans **Lecteur virtuel** et **Étoffer**.

![Connexion IA, les trois étapes de configuration du serveur, du modèle et des autorisations](images/connexion.png)

| Situation | Adresse de base à saisir |
| --- | --- |
| LM Studio et Sillage sur le même PC | `http://127.0.0.1:1234/v1` |
| LM Studio sur un autre PC | Par exemple `http://192.168.1.50:1234/v1` en remplaçant l’adresse et le port par les siens |
| Ollama ou llama.cpp | Les préréglages proposent `http://127.0.0.1:11434/v1` et `http://127.0.0.1:8080/v1`. Vérifiez le port et la compatibilité de votre serveur. |
| Autre API | Son adresse de base HTTPS compatible avec Chat Completions et accessible depuis le navigateur |

**Sur deux ordinateurs, `127.0.0.1` désigne toujours celui où se trouve le navigateur.** Utilisez l’adresse du PC qui héberge le modèle. Le port `1234` sert d’exemple dans tout ce guide.

1. Choisissez le préréglage puis adaptez l’**Adresse de base**. Le chemin s’arrête à `/v1` pour LM Studio. Gardez les clés en dehors de l’adresse.
2. Si le serveur exige une [authentification](https://lmstudio.ai/docs/developer/core/authentication), utilisez le champ **Clé facultative**. Sillage accepte une clé sur la boucle locale ou en HTTPS. Si le serveur distant utilise HTTP et exige une clé, ouvrez Sillage sur ce même ordinateur ou utilisez un accès HTTPS de confiance.
3. Cliquez sur **Tester et lister les modèles**. Le test demande la liste, avec la clé éventuelle, sans transmettre de dialogue. Vous pouvez aussi saisir directement l’identifiant exact dans **Identifiant du modèle**.
4. Choisissez explicitement le modèle de dialogue dans **Modèles disponibles**. Vérifiez son identifiant, puis cliquez sur **Utiliser ce modèle**.

Le test de la liste et la génération utilisent deux [routes de l’API compatible](https://lmstudio.ai/docs/developer/openai-compat). Un succès de `GET /v1/models` confirme que la liste est accessible. Essayez ensuite une vraie réplique pour vérifier `POST /v1/chat/completions`.

## 3. Faire parler un personnage

Dans **Agents**, choisissez le secrétaire du projet d’exemple. Dans **Mode de dialogue**, essayez la même question dans les trois modes. « Que disent les bordereaux ? » permet de voir la différence.

| Mode | Ce que vous testez |
| --- | --- |
| Classique | Les réponses locales et les connaissances rédigées dans le projet |
| Assisté | Le modèle choisit un extrait autorisé ou s’abstient. Ce mode permet de tester un secret. |
| Immersion | Le modèle improvise la réplique. Relisez-la avant d’en conserver une information. |

Ouvrez **Dans les coulisses** sous la réponse pour en comprendre l’origine. Si le personnage parle à côté du sujet, vérifiez ses **Fondements**, son contexte, ses **Savoirs et sources** et la date du récit. Une fiche vide donne peu de matière au modèle.

## 4. Laisser tourner une table ronde

Ouvrez **Table ronde → Essayer La huitième caisse → Commencer**. Si vous avez changé de projet, reconnectez le modèle. Réglez **Mode de jeu** sur **Autonome** et **Limite automatique** sur 3. Essayez d’abord **Une réplique**, puis **Automatique · 3**. La discussion peut se terminer plus tôt si personne ne souhaite intervenir.

Deux réglages sont indépendants. **Autonome** décide si une réplique rejoint la discussion directement. **La vérification de l’envoi** décide si Sillage vous montre les données avant de contacter le serveur.

| Destination | Réglage avant chaque envoi |
| --- | --- |
| Même ordinateur | Vous pouvez décocher **Vérifier le texte avant chaque envoi**. |
| Adresse IPv4 privée du réseau local | Une fois le modèle choisi, cochez **Faire confiance pour cette séance**, puis **Utiliser ce modèle**. |
| API publique | La vérification reste obligatoire. |

La confiance sur le réseau local vaut pour le **projet ouvert, l’adresse et le modèle choisis**. Elle s’applique aussi aux outils d’écriture. Changer la clé, l’adresse, le modèle ou le projet, se déconnecter, recharger ou fermer l’onglet la retire. Un assistant affecté à un autre modèle peut donc demander une confirmation. **Pause** arrête la série. **Retirer la confiance** réactive la vérification lorsqu’elle est proposée.

> Sur un réseau, HTTP transmet les échanges en clair. Réservez les essais à un réseau privé maîtrisé et à des textes partageables. N’exposez pas le port du serveur à Internet. Désactivez les accès inutiles après vos essais. Un service distant peut conserver les requêtes ou les facturer.

<a id="depannage"></a>
## Dépannage

| Symptôme | Vérification à faire |
| --- | --- |
| Le terminal voit les modèles mais Sillage affiche « Connexion impossible » | Vérifiez **Enable CORS**, puis l’autorisation d’accès au réseau local du navigateur si elle est demandée. Relancez **Tester et lister les modèles**. Un échec ne verrouille pas le test. |
| L’autre PC reste injoignable | Vérifiez l’IP du serveur, le port, le même réseau et **Serve on Local Network**. Contrôlez les règles du pare-feu pour ce service sur le réseau privé. |
| Erreur 401 ou 403 | Vérifiez le jeton et ses droits. Une clé sur un autre PC exige HTTPS dans Sillage. |
| Erreur 404 ou réponse qui n’est pas du JSON | Retirez `/models` ou `/chat/completions` de l’adresse de base. Sillage ajoute ces chemins. |
| La liste fonctionne mais le dialogue échoue | Vérifiez que le modèle sélectionné accepte le dialogue. Commencez par un échange court et consultez les messages du serveur pendant le chargement. |
| Le personnage répète un extrait | Vérifiez le mode Assisté. Essayez Immersion sur une copie pour tester une formulation libre. |
| Après rechargement, la série est arrêtée | Reconnectez le modèle, vérifiez l’aperçu puis reprenez manuellement. La file d’écriture appartient au projet, la connexion appartient à la séance. |

Pour vérifier uniquement la liste sur Linux, remplacez l’adresse d’exemple par la vôtre. Sous Windows, utilisez `curl.exe`. Cette commande sans clé convient à un serveur de test qui n’exige pas d’authentification.

```bash
curl --noproxy '*' --connect-timeout 5 http://192.168.1.50:1234/v1/models
```

[Essayer le lecteur virtuel avec Dûr](manuscrit.md)
