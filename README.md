# Sondage en temps réel (wtr-tp-2)

Application de sondages en temps réel avec Express, TypeScript et Socket.IO, organisée en 3 salles (**Salle 1**, **Salle 2**, **Salle 3**) et un espace animateur protégé par token.

Question Bonus :
B4 (1 point). L'animateur envoie un message à un seul participant, choisi parmi les présents d'une salle ; seul ce participant le reçoit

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
