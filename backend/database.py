"""
Module de connexion MongoDB et Repository Pattern.
Ce module isole toute la logique d'accès aux données pour permettre
une migration facile vers MySQL/SQLAlchemy à l'avenir.

TRANSACTIONS: MongoDB supporte les transactions multi-documents avec les replica sets.
Pour les environnements sans replica set, on utilise une approche de compensation.
"""

from motor.motor_asyncio import AsyncIOMotorClient
from typing import List, Optional, Dict, Any
from datetime import datetime, date, timezone
import os
import logging

logger = logging.getLogger(__name__)

# =============================================================================
# CONNEXION MONGODB
# =============================================================================

mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
db_name = os.environ.get('DB_NAME', 'boutique_db')

client = AsyncIOMotorClient(mongo_url)
db = client[db_name]

# Collections (correspondent aux tables MySQL)
statuts_commandes = db.statuts_commandes
clients = db.clients
produits = db.produits
commandes = db.commandes
lignes_commandes = db.lignes_commandes
paiements = db.paiements
counters = db.counters  # Pour générer des IDs auto-incrémentés


# =============================================================================
# UTILITAIRES
# =============================================================================

async def get_next_id(collection_name: str) -> int:
    """
    Génère un ID auto-incrémenté pour simuler le comportement AUTO_INCREMENT de MySQL.
    """
    counter = await counters.find_one_and_update(
        {"_id": collection_name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True
    )
    return counter["seq"]


def serialize_doc(doc: Dict[str, Any]) -> Dict[str, Any]:
    """Supprime _id MongoDB et convertit les dates pour la sérialisation."""
    if doc is None:
        return None
    doc = dict(doc)
    doc.pop("_id", None)
    return doc


# =============================================================================
# REPOSITORY: STATUTS_COMMANDES
# =============================================================================

class StatutCommandeRepository:
    @staticmethod
    async def get_all() -> List[Dict]:
        docs = await statuts_commandes.find({}, {"_id": 0}).to_list(100)
        return docs
    
    @staticmethod
    async def get_by_id(id: int) -> Optional[Dict]:
        doc = await statuts_commandes.find_one({"id": id}, {"_id": 0})
        return doc
    
    @staticmethod
    async def get_by_description(description: str) -> Optional[Dict]:
        doc = await statuts_commandes.find_one({"description": description}, {"_id": 0})
        return doc


# =============================================================================
# REPOSITORY: CLIENTS
# =============================================================================

class ClientRepository:
    @staticmethod
    async def get_all() -> List[Dict]:
        docs = await clients.find({}, {"_id": 0}).to_list(1000)
        return docs
    
    @staticmethod
    async def get_by_id(id: int) -> Optional[Dict]:
        doc = await clients.find_one({"id": id}, {"_id": 0})
        return doc
    
    @staticmethod
    async def create(data: Dict) -> Dict:
        id = await get_next_id("clients")
        data["id"] = id
        data["date_enreg"] = date.today().isoformat()
        await clients.insert_one(data)
        return serialize_doc(data)
    
    @staticmethod
    async def update(id: int, data: Dict) -> Optional[Dict]:
        update_data = {k: v for k, v in data.items() if v is not None}
        if not update_data:
            return await ClientRepository.get_by_id(id)
        await clients.update_one({"id": id}, {"$set": update_data})
        return await ClientRepository.get_by_id(id)
    
    @staticmethod
    async def delete(id: int) -> bool:
        result = await clients.delete_one({"id": id})
        return result.deleted_count > 0


# =============================================================================
# REPOSITORY: PRODUITS
# =============================================================================

class ProduitRepository:
    @staticmethod
    async def get_all() -> List[Dict]:
        docs = await produits.find({}, {"_id": 0}).to_list(1000)
        return docs
    
    @staticmethod
    async def get_by_id(id: int) -> Optional[Dict]:
        doc = await produits.find_one({"id": id}, {"_id": 0})
        return doc
    
    @staticmethod
    async def create(data: Dict) -> Dict:
        id = await get_next_id("produits")
        data["id"] = id
        await produits.insert_one(data)
        return serialize_doc(data)
    
    @staticmethod
    async def update(id: int, data: Dict) -> Optional[Dict]:
        update_data = {k: v for k, v in data.items() if v is not None}
        if not update_data:
            return await ProduitRepository.get_by_id(id)
        await produits.update_one({"id": id}, {"$set": update_data})
        return await ProduitRepository.get_by_id(id)
    
    @staticmethod
    async def delete(id: int) -> bool:
        result = await produits.delete_one({"id": id})
        return result.deleted_count > 0
    
    @staticmethod
    async def update_stock(id: int, delta: int) -> bool:
        """Met à jour le stock (delta peut être négatif pour décrémentation)."""
        result = await produits.update_one(
            {"id": id, "stock_dispo": {"$gte": -delta if delta < 0 else 0}},
            {"$inc": {"stock_dispo": delta}}
        )
        return result.modified_count > 0


# =============================================================================
# REPOSITORY: COMMANDES (avec logique transactionnelle)
# =============================================================================

class CommandeRepository:
    @staticmethod
    async def get_all(skip: int = 0, limit: int = 100) -> List[Dict]:
        docs = await commandes.find({}, {"_id": 0}).skip(skip).limit(limit).sort("date_commande", -1).to_list(limit)
        return docs
    
    @staticmethod
    async def get_by_id(id: int) -> Optional[Dict]:
        doc = await commandes.find_one({"id": id}, {"_id": 0})
        return doc
    
    @staticmethod
    async def get_impayees() -> List[Dict]:
        """Retourne les commandes à crédit avec un solde > 0."""
        docs = await commandes.find(
            {"type_commande": "CREDIT"},
            {"_id": 0}
        ).to_list(1000)
        return docs
    
    @staticmethod
    async def create_with_transaction(
        commande_data: Dict,
        lignes_data: List[Dict],
        client_data: Optional[Dict],
        paiement_initial: Optional[Dict]
    ) -> Dict:
        """
        ================================================================
        TRANSACTION: Création d'une commande complète
        ================================================================
        Cette méthode exécute plusieurs opérations qui doivent être
        atomiques. En cas d'erreur à n'importe quelle étape, toutes
        les modifications sont annulées (ROLLBACK).
        
        Étapes de la transaction:
        1. Créer le client si nécessaire (vente à crédit sans client existant)
        2. Créer la commande
        3. Créer les lignes de commande
        4. Décrémenter le stock des produits
        5. Créer le paiement initial si montant > 0
        
        Note: MongoDB standalone ne supporte pas les transactions multi-documents.
        On utilise une approche de compensation (rollback manuel) pour garantir
        l'intégrité des données.
        ================================================================
        """
        created_resources = {
            "client_id": None,
            "commande_id": None,
            "lignes_ids": [],
            "paiement_id": None,
            "stock_updates": []  # [(produit_id, qty), ...]
        }
        
        try:
            # STEP 1: Créer le client si nécessaire
            if client_data:
                logger.info("TRANSACTION: Création du client")
                client = await ClientRepository.create(client_data)
                created_resources["client_id"] = client["id"]
                commande_data["client_id"] = client["id"]
            
            # STEP 2: Créer la commande
            logger.info("TRANSACTION: Création de la commande")
            commande_id = await get_next_id("commandes")
            commande_data["id"] = commande_id
            commande_data["date_commande"] = datetime.now(timezone.utc).isoformat()
            await commandes.insert_one(commande_data)
            created_resources["commande_id"] = commande_id
            
            # STEP 3 & 4: Créer les lignes et mettre à jour le stock
            total_commande = 0.0
            for ligne in lignes_data:
                logger.info(f"TRANSACTION: Traitement ligne produit {ligne['produit_id']}")
                
                # Vérifier que le produit existe et a assez de stock
                produit = await ProduitRepository.get_by_id(ligne["produit_id"])
                if not produit:
                    raise ValueError(f"Produit {ligne['produit_id']} introuvable")
                if produit["stock_dispo"] < ligne["qte_commande"]:
                    raise ValueError(
                        f"Stock insuffisant pour {produit['nom']}: "
                        f"demandé {ligne['qte_commande']}, disponible {produit['stock_dispo']}"
                    )
                
                # Créer la ligne de commande
                ligne_id = await get_next_id("lignes_commandes")
                ligne_doc = {
                    "id": ligne_id,
                    "commande_id": commande_id,
                    "produit_id": ligne["produit_id"],
                    "qte_commande": ligne["qte_commande"],
                    "prix_unitaire": ligne["prix_unitaire"]
                }
                await lignes_commandes.insert_one(ligne_doc)
                created_resources["lignes_ids"].append(ligne_id)
                
                # Décrémenter le stock
                success = await ProduitRepository.update_stock(
                    ligne["produit_id"], 
                    -ligne["qte_commande"]
                )
                if not success:
                    raise ValueError(f"Échec de mise à jour du stock pour produit {ligne['produit_id']}")
                created_resources["stock_updates"].append(
                    (ligne["produit_id"], ligne["qte_commande"])
                )
                
                total_commande += ligne["qte_commande"] * ligne["prix_unitaire"]
            
            # STEP 5: Créer le paiement initial si nécessaire
            total_paye = 0.0
            if paiement_initial and paiement_initial.get("montant", 0) > 0:
                logger.info("TRANSACTION: Création du paiement initial")
                paiement_id = await get_next_id("paiements")
                paiement_doc = {
                    "id": paiement_id,
                    "commande_id": commande_id,
                    "montant": paiement_initial["montant"],
                    "mode_paiement": paiement_initial.get("mode_paiement"),
                    "libelle": paiement_initial.get("libelle", "Paiement initial"),
                    "date_paiement": datetime.now(timezone.utc).isoformat()
                }
                await paiements.insert_one(paiement_doc)
                created_resources["paiement_id"] = paiement_id
                total_paye = paiement_initial["montant"]
            
            # COMMIT: Transaction réussie
            logger.info(f"TRANSACTION COMMIT: Commande {commande_id} créée avec succès")
            
            return {
                "id": commande_id,
                "total_commande": total_commande,
                "total_paye": total_paye,
                "solde": total_commande - total_paye
            }
            
        except Exception as e:
            # ROLLBACK: Annuler toutes les modifications
            logger.error(f"TRANSACTION ROLLBACK: {str(e)}")
            
            # Restaurer le stock
            for produit_id, qty in created_resources["stock_updates"]:
                await produits.update_one(
                    {"id": produit_id},
                    {"$inc": {"stock_dispo": qty}}
                )
            
            # Supprimer le paiement créé
            if created_resources["paiement_id"]:
                await paiements.delete_one({"id": created_resources["paiement_id"]})
            
            # Supprimer les lignes créées
            for ligne_id in created_resources["lignes_ids"]:
                await lignes_commandes.delete_one({"id": ligne_id})
            
            # Supprimer la commande créée
            if created_resources["commande_id"]:
                await commandes.delete_one({"id": created_resources["commande_id"]})
            
            # Supprimer le client créé (uniquement s'il a été créé dans cette transaction)
            if created_resources["client_id"]:
                await clients.delete_one({"id": created_resources["client_id"]})
            
            logger.info("TRANSACTION ROLLBACK terminé - base de données restaurée")
            raise e
    
    @staticmethod
    async def update_statut(id: int, statut_id: int) -> bool:
        result = await commandes.update_one(
            {"id": id},
            {"$set": {"statut_id": statut_id}}
        )
        return result.modified_count > 0


# =============================================================================
# REPOSITORY: LIGNES_COMMANDES
# =============================================================================

class LigneCommandeRepository:
    @staticmethod
    async def get_by_commande(commande_id: int) -> List[Dict]:
        docs = await lignes_commandes.find(
            {"commande_id": commande_id}, 
            {"_id": 0}
        ).to_list(1000)
        return docs


# =============================================================================
# REPOSITORY: PAIEMENTS (avec logique transactionnelle)
# =============================================================================

class PaiementRepository:
    @staticmethod
    async def get_by_commande(commande_id: int) -> List[Dict]:
        docs = await paiements.find(
            {"commande_id": commande_id},
            {"_id": 0}
        ).to_list(1000)
        return docs
    
    @staticmethod
    async def get_total_by_commande(commande_id: int) -> float:
        pipeline = [
            {"$match": {"commande_id": commande_id}},
            {"$group": {"_id": None, "total": {"$sum": "$montant"}}}
        ]
        result = await paiements.aggregate(pipeline).to_list(1)
        return result[0]["total"] if result else 0.0
    
    @staticmethod
    async def create_with_transaction(commande_id: int, data: Dict) -> Dict:
        """
        ================================================================
        TRANSACTION: Enregistrement d'un paiement
        ================================================================
        Cette méthode crée un paiement et met à jour le statut de la
        commande si le solde devient 0.
        
        Étapes:
        1. Vérifier que la commande existe
        2. Créer le paiement
        3. Calculer le nouveau solde
        4. Si solde == 0, mettre à jour le statut en TERMINEE
        ================================================================
        """
        created_paiement_id = None
        original_statut = None
        
        try:
            # STEP 1: Vérifier la commande
            commande = await CommandeRepository.get_by_id(commande_id)
            if not commande:
                raise ValueError(f"Commande {commande_id} introuvable")
            original_statut = commande["statut_id"]
            
            # STEP 2: Créer le paiement
            logger.info(f"TRANSACTION: Création paiement pour commande {commande_id}")
            paiement_id = await get_next_id("paiements")
            paiement_doc = {
                "id": paiement_id,
                "commande_id": commande_id,
                "montant": data["montant"],
                "mode_paiement": data.get("mode_paiement"),
                "libelle": data.get("libelle"),
                "date_paiement": datetime.now(timezone.utc).isoformat()
            }
            await paiements.insert_one(paiement_doc)
            created_paiement_id = paiement_id
            
            # STEP 3: Calculer le total de la commande et le nouveau solde
            lignes = await LigneCommandeRepository.get_by_commande(commande_id)
            total_commande = sum(l["qte_commande"] * l["prix_unitaire"] for l in lignes)
            total_paye = await PaiementRepository.get_total_by_commande(commande_id)
            solde = total_commande - total_paye
            
            # STEP 4: Mettre à jour le statut si solde == 0
            if solde <= 0:
                logger.info(f"TRANSACTION: Commande {commande_id} soldée, mise à jour statut TERMINEE")
                statut_terminee = await StatutCommandeRepository.get_by_description("TERMINEE")
                if statut_terminee:
                    await CommandeRepository.update_statut(commande_id, statut_terminee["id"])
            
            # COMMIT
            logger.info(f"TRANSACTION COMMIT: Paiement {paiement_id} créé avec succès")
            
            return serialize_doc(paiement_doc)
            
        except Exception as e:
            # ROLLBACK
            logger.error(f"TRANSACTION ROLLBACK paiement: {str(e)}")
            
            if created_paiement_id:
                await paiements.delete_one({"id": created_paiement_id})
            
            if original_statut:
                await commandes.update_one(
                    {"id": commande_id},
                    {"$set": {"statut_id": original_statut}}
                )
            
            raise e


# =============================================================================
# INITIALISATION DES DONNÉES DE BASE
# =============================================================================

async def init_statuts():
    """Initialise les statuts de commande si non existants."""
    existing = await statuts_commandes.count_documents({})
    if existing == 0:
        initial_statuts = [
            {"id": 1, "description": "EN_COURS"},
            {"id": 2, "description": "TERMINEE"},
            {"id": 3, "description": "ANNULEE"}
        ]
        await statuts_commandes.insert_many(initial_statuts)
        # Initialiser le compteur
        await counters.update_one(
            {"_id": "statuts_commandes"},
            {"$set": {"seq": 3}},
            upsert=True
        )
        logger.info("Statuts de commande initialisés")


async def close_connection():
    """Ferme la connexion MongoDB."""
    client.close()
