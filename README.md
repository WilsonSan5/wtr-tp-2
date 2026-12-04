# Sondage en temps réel (wtr-tp-2)

Application de sondages en temps réel avec Express, TypeScript et Socket.IO, organisée en 3 salles (**Salle 1**, **Salle 2**, **Salle 3**) et un espace animateur protégé par token.

## Configuration

Copier le fichier d'exemple des variables d'environnement :

```bash
cp .env.example .env
```

Variables disponibles (voir [.env.example](./.env.example)) :

| Variable | Description | Valeur de test |
| --- | --- | --- |
| `PORT` | Port HTTP du serveur | `3000` |
| `ADMIN_TOKEN` | Token d'accès à l'espace animateur (`/admin`) | `admin123` |

## Lancement

### Avec Docker Compose

```bash
docker compose up --build
```

- **Token de test animateur** : `admin123`

## Documentation des événements Socket.IO

### Types de données utilisés

- `Participant` : `{ pseudo: string, room: string | null }`
- `PollWithResults` : `{ id: number, room: string, question: string, choices: string[], open: boolean, results: Record<string, number> }`
- `AdminActionResponse` : `{ ok: true, message: string, poll?: PollWithResults }` ou `{ ok: false, error: string }`

### Namespace `/` (Participants)

| Événement | Sens | Données | Description |
| --- | --- | --- | --- |
| `rooms:list` | Serveur → Client | `string[]` | Envoyé à la connexion avec la liste des salles disponibles (`["Salle 1", "Salle 2", "Salle 3"]`). |
| `auth:login` | Client → Serveur | `{ pseudo: string }` | Enregistre le pseudo du participant (vérifie qu'il n'est pas vide ni déjà utilisé). |
| `auth:logged-in` | Serveur → Client | `{ pseudo: string }` | Confirme la connexion du participant avec son pseudo. |
| `room:join` | Client → Serveur | `{ room: string }` | Fait rejoindre une salle au participant connecté (quitte l'ancienne salle si besoin). |
| `room:joined` | Serveur → Client | `{ pseudo: string, room: string }` | Confirme l'entrée dans la salle. |
| `room:leave` | Client → Serveur | *(aucune)* | Fait quitter sa salle actuelle au participant tout en gardant son pseudo connecté. |
| `room:left` | Serveur → Client | *(aucune)* | Confirme la sortie de la salle. |
| `room:participants` | Serveur → Salle | `Participant[]` | Diffuse la liste à jour des participants présents dans la salle (entrée, sortie ou déconnexion). |
| `poll:list` | Serveur → Client / Salle | `PollWithResults[]` | Envoie les sondages de la salle et leurs résultats (à l'entrée, après un vote, à l'ouverture ou à la clôture d'un sondage). |
| `vote` | Client → Serveur | `{ pollId: number, choice: string }` | Enregistre (ou met à jour) le vote du participant sur un sondage ouvert de sa salle. |
| `announcement` | Serveur → Tous (`/`) | `string` | Diffuse une annonce envoyée par un animateur à tous les participants. |
| `room:error` | Serveur → Client | `string` | Message d'erreur (pseudo requis/pris, salle invalide, vote refusé sur sondage clos, etc.). |

### Namespace `/admin` (Animateur)

La connexion au namespace `/admin` nécessite le token dans `auth` : `io("/admin", { auth: { token } })`.

| Événement | Sens | Données | Description |
| --- | --- | --- | --- |
| `connect_error` | Serveur → Client | `Error("unauthorized")` | Renvoyé par le middleware au handshake si `auth.token` est absent ou différent de `ADMIN_TOKEN`. |
| `rooms:list` | Serveur → Client | `string[]` | Envoyé à la connexion avec la liste des salles disponibles. |
| `admin:polls` | Serveur → Client / Admins | `PollWithResults[]` | Liste complète de tous les sondages (toutes salles) avec leurs résultats en temps réel. |
| `announcement` | Client → Serveur | `string` | Envoie une annonce diffusée à tout le namespace `/` via l'événement `announcement`. |
| `poll:open` | Client → Serveur (+ callback) | `{ room: string, question: string, choices: string[] }` → callback `AdminActionResponse` | Ouvre un sondage (2 à 4 choix distincts) dans une salle si aucun sondage n'y est déjà ouvert. |
| `poll:close` | Client → Serveur (+ callback) | `{ room: string }` → callback `AdminActionResponse` | Clôt le sondage ouvert de la salle, bloque tout nouveau vote et diffuse les résultats finaux à la salle. |
