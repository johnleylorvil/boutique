# Application de Gestion de Ventes - Projet Scolaire

Application complète (backend + frontend) pour la gestion des ventes d'une petite boutique.

## Stack Technique

- **Backend**: FastAPI (Python) + MongoDB
- **Frontend**: React (JavaScript) + Tailwind CSS + shadcn/ui
- **Base de données**: MongoDB (schéma adapté du modèle relationnel)

## Fonctionnalités

### 1. Tableau de bord
- Aperçu des commandes en cours
- Total des dettes (somme des soldes impayés)
- Ventes du jour
- Nombre de produits en stock

### 2. Gestion des Produits (CRUD)
- Liste des produits avec recherche
- Création, modification, suppression
- Suivi du stock disponible

### 3. Gestion des Commandes
- **Ventes comptant**: Paiement immédiat, client optionnel
- **Ventes à crédit**: Génère une dette, client obligatoire
- Création via wizard en 3 étapes
- Historique des paiements

### 4. Gestion des Clients
- Création automatique lors d'une vente à crédit
- Historique des commandes par client
- Suivi des dettes par client

### 5. Gestion des Paiements
- Enregistrement des paiements partiels
- Mise à jour automatique du statut de commande

## Architecture du Repository Pattern

Le code backend utilise un **Repository Pattern** pour isoler la logique d'accès aux données. Cette architecture facilite une future migration vers MySQL/SQLAlchemy.

```
backend/
├── server.py      # Routes API FastAPI
├── models.py      # Modèles Pydantic (schémas)
├── database.py    # Connexion MongoDB + Repositories
└── seed_data.py   # Script de données de test
```

## Transactions et Intégrité des Données

### Création d'une commande (POST /api/commandes)
La création d'une commande est une **transaction** qui exécute plusieurs opérations de manière atomique:

1. Créer le client (si vente à crédit avec nouveau client)
2. Créer la commande
3. Créer les lignes de commande
4. Décrémenter le stock des produits
5. Créer le paiement initial (si montant > 0)

**En cas d'erreur**, toutes les modifications sont annulées (ROLLBACK):
- Stock restauré
- Paiement supprimé
- Lignes supprimées
- Commande supprimée
- Client supprimé (si créé dans la transaction)

### Enregistrement d'un paiement (POST /api/commandes/{id}/paiements)
L'enregistrement d'un paiement est également une **transaction**:

1. Vérifier que la commande existe et n'est pas terminée
2. Créer le paiement
3. Calculer le nouveau solde
4. Si solde = 0, mettre à jour le statut en "TERMINEE"

## Collections MongoDB

| Collection | Équivalent MySQL | Description |
|------------|------------------|-------------|
| `statuts_commandes` | STATUT_COMMANDE | EN_COURS, TERMINEE, ANNULEE |
| `clients` | CLIENT | Informations clients |
| `produits` | PRODUIT | Catalogue des produits |
| `commandes` | COMMANDE | En-têtes des commandes |
| `lignes_commandes` | LIGNE_COMMANDE | Détails des commandes |
| `paiements` | PAIEMENT | Historique des paiements |

## API Endpoints

### Dashboard
- `GET /api/dashboard/stats` - Statistiques globales

### Produits
- `GET /api/produits` - Liste des produits
- `GET /api/produits/{id}` - Détail d'un produit
- `POST /api/produits` - Créer un produit
- `PUT /api/produits/{id}` - Modifier un produit
- `DELETE /api/produits/{id}` - Supprimer un produit

### Clients
- `GET /api/clients` - Liste des clients
- `GET /api/clients/{id}` - Détail avec historique commandes
- `POST /api/clients` - Créer un client
- `PUT /api/clients/{id}` - Modifier un client
- `DELETE /api/clients/{id}` - Supprimer un client

### Commandes
- `GET /api/commandes` - Liste paginée avec filtres
- `GET /api/commandes/impayees` - Commandes à crédit avec solde > 0
- `GET /api/commandes/{id}` - Détail complet
- `POST /api/commandes` - Créer une commande (TRANSACTION)

### Paiements
- `GET /api/commandes/{id}/paiements` - Liste des paiements
- `POST /api/commandes/{id}/paiements` - Ajouter un paiement (TRANSACTION)

## Lancement Local

### Backend
```bash
cd backend
pip install -r requirements.txt
# Configurer MONGO_URL et DB_NAME dans .env
uvicorn server:app --reload --port 8001
```

### Frontend
```bash
cd frontend
yarn install
# Configurer REACT_APP_BACKEND_URL dans .env
yarn start
```

### Données de test
```bash
cd backend
python seed_data.py
```

## Variables d'Environnement

### Backend (.env)
```
MONGO_URL=mongodb://localhost:27017
DB_NAME=boutique_db
CORS_ORIGINS=*
```

### Frontend (.env)
```
REACT_APP_BACKEND_URL=http://localhost:8001
```

## Règles Métier

1. **Vente à crédit** → Client obligatoire (existant ou nouveau)
2. **Vente comptant** → Client optionnel (peut être anonyme)
3. **Stock** → Vérifié et décrémenté automatiquement lors de la commande
4. **Statut commande** → Passe à "TERMINEE" quand solde = 0
5. **Intégrité** → Transactions garantissent la cohérence des données
