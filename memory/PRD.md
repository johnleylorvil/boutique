# PRD - Application de Gestion de Ventes (Boutique)

## Problème Original
Application complète (backend + frontend) pour un projet scolaire de gestion de ventes pour une petite boutique. Objectif pédagogique : illustrer la modélisation relationnelle, l'implémentation avec transactions, et garantir l'intégrité des données.

## Architecture

### Stack Technique
- **Backend**: FastAPI (Python) + MongoDB
- **Frontend**: React (JavaScript) + Tailwind CSS + shadcn/ui
- **Base de données**: MongoDB (schéma adapté du modèle relationnel MySQL)

### Pattern Repository
Code isolé dans `database.py` pour faciliter une future migration vers MySQL/SQLAlchemy.

## User Personas

1. **Vendeur** - Crée des commandes, enregistre des paiements
2. **Gestionnaire** - Gère les produits, suit les dettes
3. **Étudiant** - Comprend les concepts de transactions et intégrité des données

## Core Requirements (Statique)

### Fonctionnels
- ✅ Gestion CRUD des produits
- ✅ Gestion CRUD des clients
- ✅ Création de commandes (comptant/crédit)
- ✅ Enregistrement de paiements
- ✅ Calcul des totaux et soldes
- ✅ Transactions pour intégrité des données

### Techniques
- ✅ Transactions avec ROLLBACK en cas d'erreur
- ✅ Validation des stocks avant commande
- ✅ Mise à jour automatique des statuts
- ✅ Pattern Repository pour isolation des données

## Ce qui a été implémenté

### 30/12/2025 - MVP Complet
- **Backend**
  - API REST complète avec FastAPI
  - 15+ endpoints pour produits, clients, commandes, paiements
  - Transactions avec compensation pattern
  - Données de test (10 produits, 5 clients, 4 commandes)
  
- **Frontend**
  - Dashboard avec statistiques temps réel
  - Page Produits avec CRUD complet
  - Page Nouvelle Commande (wizard 3 étapes)
  - Page Liste des Commandes avec filtres
  - Page Détail Commande avec paiements
  - Page Clients avec historique

- **Tests**: 100% backend, 95% frontend

## Prioritized Backlog

### P0 (Critique) - COMPLÉTÉ ✅
- Création de commandes avec transactions
- Gestion des paiements
- Dashboard fonctionnel

### P1 (Important) - À FAIRE
- Export PDF des factures/reçus
- Rapport mensuel des ventes
- Alerte stock faible

### P2 (Nice to have)
- Authentification utilisateur
- Multi-boutique
- Statistiques avancées (graphiques)
- Recherche avancée avec filtres multiples

## Next Tasks
1. Ajouter export PDF pour les commandes
2. Implémenter les alertes de stock faible
3. Créer un rapport de synthèse mensuel
4. (Optionnel) Ajouter l'authentification
