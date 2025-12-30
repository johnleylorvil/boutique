"""
API FastAPI pour la gestion des ventes d'une petite boutique.
Ce fichier définit toutes les routes de l'API.

TRANSACTIONS:
- POST /api/commandes : Transaction pour créer commande + lignes + stock + paiement
- POST /api/commandes/{id}/paiements : Transaction pour paiement + mise à jour statut
"""

from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from typing import List, Optional
from datetime import datetime, date

# Import des modèles et du repository
from models import (
    Client, ClientCreate, ClientUpdate, ClientWithCommandes,
    Produit, ProduitCreate, ProduitUpdate,
    Commande, CommandeCreate, CommandeDetail, CommandeResume, CommandeCreateResponse,
    Paiement, PaiementCreate,
    StatutCommande, DashboardStats,
    TypeCommande
)
from database import (
    ClientRepository, ProduitRepository, CommandeRepository,
    LigneCommandeRepository, PaiementRepository, StatutCommandeRepository,
    init_statuts, close_connection
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configuration du logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Création de l'application FastAPI
app = FastAPI(
    title="API Gestion Ventes Boutique",
    description="API pour la gestion des ventes, produits, commandes et paiements",
    version="1.0.0"
)

# Router avec préfixe /api
api_router = APIRouter(prefix="/api")


# =============================================================================
# ÉVÉNEMENTS DE L'APPLICATION
# =============================================================================

@app.on_event("startup")
async def startup_event():
    """Initialise les données de base au démarrage."""
    await init_statuts()
    logger.info("Application démarrée - statuts initialisés")


@app.on_event("shutdown")
async def shutdown_event():
    """Ferme la connexion à la base de données."""
    await close_connection()
    logger.info("Application arrêtée - connexion fermée")


# =============================================================================
# ROUTES: DASHBOARD / STATISTIQUES
# =============================================================================

@api_router.get("/", tags=["Health"])
async def root():
    """Route de vérification de l'état de l'API."""
    return {"message": "API Gestion Ventes - OK", "version": "1.0.0"}


@api_router.get("/dashboard/stats", response_model=DashboardStats, tags=["Dashboard"])
async def get_dashboard_stats():
    """
    Retourne les statistiques pour le tableau de bord:
    - Nombre de commandes en cours
    - Total des dettes (somme des soldes > 0 sur les commandes à crédit)
    - Total des ventes du jour
    - Nombre de produits
    """
    # Récupérer toutes les commandes
    all_commandes = await CommandeRepository.get_all(limit=10000)
    
    # Compter les commandes en cours
    statut_en_cours = await StatutCommandeRepository.get_by_description("EN_COURS")
    commandes_en_cours = sum(1 for c in all_commandes if c.get("statut_id") == statut_en_cours["id"])
    
    # Calculer le total des dettes
    total_dettes = 0.0
    for cmd in all_commandes:
        if cmd.get("type_commande") == "CREDIT":
            lignes = await LigneCommandeRepository.get_by_commande(cmd["id"])
            total_cmd = sum(l["qte_commande"] * l["prix_unitaire"] for l in lignes)
            total_paye = await PaiementRepository.get_total_by_commande(cmd["id"])
            solde = total_cmd - total_paye
            if solde > 0:
                total_dettes += solde
    
    # Total ventes du jour
    today = date.today().isoformat()
    total_ventes_jour = 0.0
    for cmd in all_commandes:
        cmd_date = cmd.get("date_commande", "")
        if isinstance(cmd_date, str) and cmd_date.startswith(today):
            lignes = await LigneCommandeRepository.get_by_commande(cmd["id"])
            total_ventes_jour += sum(l["qte_commande"] * l["prix_unitaire"] for l in lignes)
    
    # Nombre de produits
    produits = await ProduitRepository.get_all()
    
    return DashboardStats(
        commandes_en_cours=commandes_en_cours,
        total_dettes=total_dettes,
        total_ventes_jour=total_ventes_jour,
        nombre_produits=len(produits)
    )


# =============================================================================
# ROUTES: PRODUITS
# =============================================================================

@api_router.get("/produits", response_model=List[Produit], tags=["Produits"])
async def get_produits():
    """Retourne la liste de tous les produits."""
    produits = await ProduitRepository.get_all()
    return produits


@api_router.get("/produits/{id}", response_model=Produit, tags=["Produits"])
async def get_produit(id: int):
    """Retourne un produit par son ID."""
    produit = await ProduitRepository.get_by_id(id)
    if not produit:
        raise HTTPException(status_code=404, detail="Produit non trouvé")
    return produit


@api_router.post("/produits", response_model=Produit, tags=["Produits"])
async def create_produit(produit: ProduitCreate):
    """Crée un nouveau produit."""
    data = produit.model_dump()
    created = await ProduitRepository.create(data)
    return created


@api_router.put("/produits/{id}", response_model=Produit, tags=["Produits"])
async def update_produit(id: int, produit: ProduitUpdate):
    """Met à jour un produit existant."""
    existing = await ProduitRepository.get_by_id(id)
    if not existing:
        raise HTTPException(status_code=404, detail="Produit non trouvé")
    
    data = produit.model_dump(exclude_unset=True)
    updated = await ProduitRepository.update(id, data)
    return updated


@api_router.delete("/produits/{id}", tags=["Produits"])
async def delete_produit(id: int):
    """Supprime un produit."""
    existing = await ProduitRepository.get_by_id(id)
    if not existing:
        raise HTTPException(status_code=404, detail="Produit non trouvé")
    
    success = await ProduitRepository.delete(id)
    if not success:
        raise HTTPException(status_code=500, detail="Erreur lors de la suppression")
    
    return {"message": "Produit supprimé avec succès"}


# =============================================================================
# ROUTES: CLIENTS
# =============================================================================

@api_router.get("/clients", response_model=List[Client], tags=["Clients"])
async def get_clients():
    """Retourne la liste de tous les clients."""
    clients = await ClientRepository.get_all()
    return clients


@api_router.get("/clients/{id}", response_model=ClientWithCommandes, tags=["Clients"])
async def get_client(id: int):
    """
    Retourne un client par son ID avec la liste de ses commandes à crédit
    et le total de ses dettes.
    """
    client = await ClientRepository.get_by_id(id)
    if not client:
        raise HTTPException(status_code=404, detail="Client non trouvé")
    
    # Récupérer les commandes du client
    all_commandes = await CommandeRepository.get_all(limit=10000)
    client_commandes = [c for c in all_commandes if c.get("client_id") == id]
    
    commandes_resume = []
    total_dette = 0.0
    
    for cmd in client_commandes:
        lignes = await LigneCommandeRepository.get_by_commande(cmd["id"])
        total_cmd = sum(l["qte_commande"] * l["prix_unitaire"] for l in lignes)
        total_paye = await PaiementRepository.get_total_by_commande(cmd["id"])
        solde = total_cmd - total_paye
        
        statut = await StatutCommandeRepository.get_by_id(cmd["statut_id"])
        
        commandes_resume.append({
            "id": cmd["id"],
            "date_commande": cmd["date_commande"],
            "type_commande": cmd["type_commande"],
            "client_nom": f"{client.get('nom', '')} {client.get('prenom', '')}".strip(),
            "statut_description": statut["description"] if statut else "INCONNU",
            "total_commande": total_cmd,
            "total_paye": total_paye,
            "solde": solde
        })
        
        if cmd["type_commande"] == "CREDIT" and solde > 0:
            total_dette += solde
    
    return {
        **client,
        "commandes": commandes_resume,
        "total_dette": total_dette
    }


@api_router.post("/clients", response_model=Client, tags=["Clients"])
async def create_client(client: ClientCreate):
    """Crée un nouveau client."""
    data = client.model_dump()
    created = await ClientRepository.create(data)
    return created


@api_router.put("/clients/{id}", response_model=Client, tags=["Clients"])
async def update_client(id: int, client: ClientUpdate):
    """Met à jour un client existant."""
    existing = await ClientRepository.get_by_id(id)
    if not existing:
        raise HTTPException(status_code=404, detail="Client non trouvé")
    
    data = client.model_dump(exclude_unset=True)
    updated = await ClientRepository.update(id, data)
    return updated


@api_router.delete("/clients/{id}", tags=["Clients"])
async def delete_client(id: int):
    """Supprime un client."""
    existing = await ClientRepository.get_by_id(id)
    if not existing:
        raise HTTPException(status_code=404, detail="Client non trouvé")
    
    success = await ClientRepository.delete(id)
    if not success:
        raise HTTPException(status_code=500, detail="Erreur lors de la suppression")
    
    return {"message": "Client supprimé avec succès"}


# =============================================================================
# ROUTES: COMMANDES
# =============================================================================

@api_router.get("/commandes", response_model=List[CommandeResume], tags=["Commandes"])
async def get_commandes(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    type_filter: Optional[str] = Query(None, description="Filtrer par type: COMPTANT ou CREDIT"),
    impayees_only: bool = Query(False, description="Afficher uniquement les commandes avec solde > 0")
):
    """
    Retourne la liste paginée des commandes avec calcul des totaux.
    Peut être filtrée par type et par statut de paiement.
    """
    all_commandes = await CommandeRepository.get_all(skip=skip, limit=limit)
    
    result = []
    for cmd in all_commandes:
        # Filtrer par type si spécifié
        if type_filter and cmd.get("type_commande") != type_filter:
            continue
        
        # Calculer les totaux
        lignes = await LigneCommandeRepository.get_by_commande(cmd["id"])
        total_cmd = sum(l["qte_commande"] * l["prix_unitaire"] for l in lignes)
        total_paye = await PaiementRepository.get_total_by_commande(cmd["id"])
        solde = total_cmd - total_paye
        
        # Filtrer les impayées si demandé
        if impayees_only and solde <= 0:
            continue
        
        # Récupérer le nom du client
        client_nom = None
        if cmd.get("client_id"):
            client = await ClientRepository.get_by_id(cmd["client_id"])
            if client:
                client_nom = f"{client.get('nom', '')} {client.get('prenom', '')}".strip()
        
        # Récupérer le statut
        statut = await StatutCommandeRepository.get_by_id(cmd["statut_id"])
        
        result.append(CommandeResume(
            id=cmd["id"],
            date_commande=cmd["date_commande"],
            type_commande=cmd["type_commande"],
            client_nom=client_nom,
            statut_description=statut["description"] if statut else "INCONNU",
            total_commande=total_cmd,
            total_paye=total_paye,
            solde=solde
        ))
    
    return result


@api_router.get("/commandes/impayees", response_model=List[CommandeResume], tags=["Commandes"])
async def get_commandes_impayees():
    """
    Retourne la liste des commandes à crédit avec un solde > 0.
    Utile pour le suivi des dettes clients.
    """
    return await get_commandes(impayees_only=True, type_filter="CREDIT")


@api_router.get("/commandes/{id}", response_model=CommandeDetail, tags=["Commandes"])
async def get_commande(id: int):
    """
    Retourne les détails complets d'une commande:
    - Informations de la commande
    - Client associé (si présent)
    - Liste des lignes avec détails produits
    - Historique des paiements
    - Totaux calculés
    """
    commande = await CommandeRepository.get_by_id(id)
    if not commande:
        raise HTTPException(status_code=404, detail="Commande non trouvée")
    
    # Récupérer le client
    client = None
    if commande.get("client_id"):
        client = await ClientRepository.get_by_id(commande["client_id"])
    
    # Récupérer le statut
    statut = await StatutCommandeRepository.get_by_id(commande["statut_id"])
    
    # Récupérer les lignes avec détails produits
    lignes_raw = await LigneCommandeRepository.get_by_commande(id)
    lignes_detail = []
    total_commande = 0.0
    
    for ligne in lignes_raw:
        produit = await ProduitRepository.get_by_id(ligne["produit_id"])
        sous_total = ligne["qte_commande"] * ligne["prix_unitaire"]
        total_commande += sous_total
        
        lignes_detail.append({
            **ligne,
            "produit_nom": produit["nom"] if produit else "Produit inconnu",
            "sous_total": sous_total
        })
    
    # Récupérer les paiements
    paiements_list = await PaiementRepository.get_by_commande(id)
    total_paye = sum(p["montant"] for p in paiements_list)
    
    return CommandeDetail(
        **commande,
        client=client,
        statut_description=statut["description"] if statut else "INCONNU",
        lignes=lignes_detail,
        paiements=paiements_list,
        total_commande=total_commande,
        total_paye=total_paye,
        solde=total_commande - total_paye
    )


@api_router.post("/commandes", response_model=CommandeCreateResponse, tags=["Commandes"])
async def create_commande(commande: CommandeCreate):
    """
    ================================================================
    CRÉATION D'UNE COMMANDE AVEC TRANSACTION
    ================================================================
    
    Cette route exécute plusieurs opérations dans une transaction:
    1. Création du client (si nouveau client fourni pour vente à crédit)
    2. Création de la commande
    3. Création des lignes de commande
    4. Mise à jour des stocks produits
    5. Création du paiement initial (si montant > 0)
    
    En cas d'erreur, toutes les modifications sont annulées (ROLLBACK).
    
    Règles métier:
    - Si type_commande = 'CREDIT', un client doit être associé (existant ou nouveau)
    - Si type_commande = 'COMPTANT', le client est optionnel
    - Le stock doit être suffisant pour chaque produit commandé
    ================================================================
    """
    # Validation des règles métier
    if commande.type_commande == TypeCommande.CREDIT:
        if not commande.client_id and not commande.nouveau_client:
            raise HTTPException(
                status_code=400,
                detail="Une vente à crédit nécessite un client (existant ou nouveau)"
            )
    
    # Vérifier que les produits existent et ont assez de stock
    for ligne in commande.lignes:
        produit = await ProduitRepository.get_by_id(ligne.produit_id)
        if not produit:
            raise HTTPException(
                status_code=404,
                detail=f"Produit {ligne.produit_id} non trouvé"
            )
        if produit["stock_dispo"] < ligne.qte_commande:
            raise HTTPException(
                status_code=400,
                detail=f"Stock insuffisant pour '{produit['nom']}': demandé {ligne.qte_commande}, disponible {produit['stock_dispo']}"
            )
    
    # Récupérer le statut EN_COURS
    statut_en_cours = await StatutCommandeRepository.get_by_description("EN_COURS")
    
    # Préparer les données
    commande_data = {
        "type_commande": commande.type_commande.value,
        "client_id": commande.client_id,
        "statut_id": statut_en_cours["id"],
        "description": commande.description,
        "etagere": commande.etagere,
        "colonne": commande.colonne
    }
    
    lignes_data = [
        {
            "produit_id": l.produit_id,
            "qte_commande": l.qte_commande,
            "prix_unitaire": l.prix_unitaire
        }
        for l in commande.lignes
    ]
    
    client_data = None
    if commande.nouveau_client:
        client_data = commande.nouveau_client.model_dump()
    
    paiement_initial = None
    if commande.montant_initial_paye and commande.montant_initial_paye > 0:
        paiement_initial = {
            "montant": commande.montant_initial_paye,
            "mode_paiement": commande.mode_paiement_initial,
            "libelle": "Paiement initial"
        }
    
    try:
        # Exécuter la transaction
        result = await CommandeRepository.create_with_transaction(
            commande_data=commande_data,
            lignes_data=lignes_data,
            client_data=client_data,
            paiement_initial=paiement_initial
        )
        
        logger.info(f"Commande {result['id']} créée avec succès via transaction")
        return result
        
    except ValueError as e:
        # Erreur métier (stock insuffisant, produit introuvable, etc.)
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        # Erreur technique
        logger.error(f"Erreur lors de la création de la commande: {str(e)}")
        raise HTTPException(status_code=500, detail="Erreur lors de la création de la commande")


# =============================================================================
# ROUTES: PAIEMENTS
# =============================================================================

@api_router.get("/commandes/{id}/paiements", response_model=List[Paiement], tags=["Paiements"])
async def get_paiements_commande(id: int):
    """Retourne la liste des paiements pour une commande."""
    commande = await CommandeRepository.get_by_id(id)
    if not commande:
        raise HTTPException(status_code=404, detail="Commande non trouvée")
    
    paiements_list = await PaiementRepository.get_by_commande(id)
    return paiements_list


@api_router.post("/commandes/{id}/paiements", response_model=Paiement, tags=["Paiements"])
async def create_paiement(id: int, paiement: PaiementCreate):
    """
    ================================================================
    ENREGISTREMENT D'UN PAIEMENT AVEC TRANSACTION
    ================================================================
    
    Cette route enregistre un nouveau paiement pour une commande.
    Si le solde devient 0 après ce paiement, le statut de la commande
    est automatiquement mis à jour en 'TERMINEE'.
    
    En cas d'erreur, les modifications sont annulées (ROLLBACK).
    ================================================================
    """
    commande = await CommandeRepository.get_by_id(id)
    if not commande:
        raise HTTPException(status_code=404, detail="Commande non trouvée")
    
    # Vérifier que la commande n'est pas déjà terminée ou annulée
    statut = await StatutCommandeRepository.get_by_id(commande["statut_id"])
    if statut and statut["description"] in ["TERMINEE", "ANNULEE"]:
        raise HTTPException(
            status_code=400,
            detail=f"Impossible d'ajouter un paiement à une commande {statut['description']}"
        )
    
    try:
        data = paiement.model_dump()
        result = await PaiementRepository.create_with_transaction(id, data)
        logger.info(f"Paiement {result['id']} créé pour commande {id}")
        return result
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Erreur lors de la création du paiement: {str(e)}")
        raise HTTPException(status_code=500, detail="Erreur lors de la création du paiement")


# =============================================================================
# ROUTES: STATUTS
# =============================================================================

@api_router.get("/statuts", response_model=List[StatutCommande], tags=["Statuts"])
async def get_statuts():
    """Retourne la liste des statuts de commande disponibles."""
    statuts = await StatutCommandeRepository.get_all()
    return statuts


# =============================================================================
# INCLUSION DU ROUTER ET MIDDLEWARE
# =============================================================================

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)
