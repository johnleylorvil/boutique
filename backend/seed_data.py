"""
Script pour peupler la base de données avec des données de test.
Exécuter une seule fois pour initialiser l'environnement de démonstration.
"""

import asyncio
from database import (
    db, counters, statuts_commandes, clients, produits, 
    commandes, lignes_commandes, paiements,
    ClientRepository, ProduitRepository, CommandeRepository,
    PaiementRepository, init_statuts
)
from datetime import datetime, timezone, timedelta
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def clear_all_data():
    """Supprime toutes les données existantes."""
    await counters.delete_many({})
    await statuts_commandes.delete_many({})
    await clients.delete_many({})
    await produits.delete_many({})
    await commandes.delete_many({})
    await lignes_commandes.delete_many({})
    await paiements.delete_many({})
    logger.info("Toutes les données ont été supprimées")


async def seed_database():
    """Peuple la base avec des données de démonstration."""
    
    # 1. Initialiser les statuts
    await init_statuts()
    
    # 2. Créer des produits de démonstration
    produits_data = [
        {"nom": "Cahier A4 96 pages", "prix": 500.00, "stock_dispo": 100, "description": "Cahier grand format, couverture rigide"},
        {"nom": "Stylo BIC bleu", "prix": 150.00, "stock_dispo": 200, "description": "Stylo à bille classique"},
        {"nom": "Classeur A4", "prix": 1200.00, "stock_dispo": 50, "description": "Classeur 4 anneaux"},
        {"nom": "Règle 30cm", "prix": 300.00, "stock_dispo": 80, "description": "Règle plastique transparente"},
        {"nom": "Gomme blanche", "prix": 100.00, "stock_dispo": 150, "description": "Gomme douce pour crayon"},
        {"nom": "Crayons couleur (12)", "prix": 2500.00, "stock_dispo": 40, "description": "Boîte de 12 crayons de couleur"},
        {"nom": "Taille-crayon", "prix": 200.00, "stock_dispo": 100, "description": "Taille-crayon avec réservoir"},
        {"nom": "Colle stick", "prix": 350.00, "stock_dispo": 75, "description": "Colle en bâton 20g"},
        {"nom": "Ciseaux scolaires", "prix": 450.00, "stock_dispo": 60, "description": "Ciseaux à bouts ronds"},
        {"nom": "Paquet de feuilles A4", "prix": 1800.00, "stock_dispo": 30, "description": "500 feuilles blanches A4"},
    ]
    
    created_produits = []
    for p in produits_data:
        created = await ProduitRepository.create(p)
        created_produits.append(created)
        logger.info(f"Produit créé: {created['nom']} (ID: {created['id']})")
    
    # 3. Créer des clients de démonstration
    clients_data = [
        {"nom": "Dupont", "prenom": "Jean", "telephone": "06 12 34 56 78", "email": "jean.dupont@email.com", "adresse": "12 Rue de la Paix, Paris"},
        {"nom": "Martin", "prenom": "Marie", "telephone": "06 98 76 54 32", "email": "marie.martin@email.com", "adresse": "5 Avenue des Champs"},
        {"nom": "Bernard", "prenom": "Pierre", "telephone": "07 11 22 33 44", "email": "p.bernard@email.com", "adresse": "8 Boulevard Central"},
        {"nom": "Petit", "prenom": "Sophie", "telephone": "06 55 44 33 22", "email": "sophie.petit@email.com", "adresse": "15 Place du Marché"},
    ]
    
    created_clients = []
    for c in clients_data:
        created = await ClientRepository.create(c)
        created_clients.append(created)
        logger.info(f"Client créé: {created['nom']} {created.get('prenom', '')} (ID: {created['id']})")
    
    # 4. Créer des commandes de démonstration
    
    # Commande 1: Comptant, payée intégralement (client anonyme)
    commande1 = await CommandeRepository.create_with_transaction(
        commande_data={
            "type_commande": "COMPTANT",
            "client_id": None,
            "statut_id": 2,  # TERMINEE
            "description": "Achat fournitures scolaires",
            "etagere": "A1",
            "colonne": "3"
        },
        lignes_data=[
            {"produit_id": 1, "qte_commande": 5, "prix_unitaire": 500.00},
            {"produit_id": 2, "qte_commande": 10, "prix_unitaire": 150.00},
        ],
        client_data=None,
        paiement_initial={"montant": 4000.00, "mode_paiement": "ESPECES", "libelle": "Paiement comptant"}
    )
    logger.info(f"Commande 1 créée (Comptant): ID {commande1['id']}, Total: {commande1['total_commande']}")
    
    # Commande 2: Crédit, partiellement payée
    commande2 = await CommandeRepository.create_with_transaction(
        commande_data={
            "type_commande": "CREDIT",
            "client_id": created_clients[0]["id"],  # Jean Dupont
            "statut_id": 1,  # EN_COURS
            "description": "Commande rentrée scolaire",
            "etagere": "B2",
            "colonne": "1"
        },
        lignes_data=[
            {"produit_id": 3, "qte_commande": 2, "prix_unitaire": 1200.00},
            {"produit_id": 6, "qte_commande": 1, "prix_unitaire": 2500.00},
            {"produit_id": 10, "qte_commande": 1, "prix_unitaire": 1800.00},
        ],
        client_data=None,
        paiement_initial={"montant": 3000.00, "mode_paiement": "CARTE", "libelle": "Acompte initial"}
    )
    logger.info(f"Commande 2 créée (Crédit): ID {commande2['id']}, Total: {commande2['total_commande']}, Solde: {commande2['solde']}")
    
    # Commande 3: Crédit, non payée
    commande3 = await CommandeRepository.create_with_transaction(
        commande_data={
            "type_commande": "CREDIT",
            "client_id": created_clients[1]["id"],  # Marie Martin
            "statut_id": 1,  # EN_COURS
            "description": "Fournitures bureau",
            "etagere": "C1",
            "colonne": "2"
        },
        lignes_data=[
            {"produit_id": 1, "qte_commande": 10, "prix_unitaire": 500.00},
            {"produit_id": 4, "qte_commande": 5, "prix_unitaire": 300.00},
            {"produit_id": 8, "qte_commande": 3, "prix_unitaire": 350.00},
        ],
        client_data=None,
        paiement_initial=None
    )
    logger.info(f"Commande 3 créée (Crédit sans paiement): ID {commande3['id']}, Total: {commande3['total_commande']}, Solde: {commande3['solde']}")
    
    # Commande 4: Crédit avec nouveau client créé au vol
    commande4 = await CommandeRepository.create_with_transaction(
        commande_data={
            "type_commande": "CREDIT",
            "statut_id": 1,  # EN_COURS
            "description": "Nouvelle commande avec création client",
            "etagere": "A3",
            "colonne": "1"
        },
        lignes_data=[
            {"produit_id": 5, "qte_commande": 5, "prix_unitaire": 100.00},
            {"produit_id": 7, "qte_commande": 3, "prix_unitaire": 200.00},
        ],
        client_data={
            "nom": "Nouveau",
            "prenom": "Client",
            "telephone": "06 00 00 00 00",
            "email": "nouveau@client.com"
        },
        paiement_initial={"montant": 500.00, "mode_paiement": "ESPECES", "libelle": "Premier versement"}
    )
    logger.info(f"Commande 4 créée (avec nouveau client): ID {commande4['id']}, Total: {commande4['total_commande']}, Solde: {commande4['solde']}")
    
    # Ajouter un paiement supplémentaire à la commande 2
    await PaiementRepository.create_with_transaction(
        commande_id=commande2["id"],
        data={"montant": 1500.00, "mode_paiement": "ESPECES", "libelle": "Deuxième versement"}
    )
    logger.info(f"Paiement supplémentaire ajouté à la commande {commande2['id']}")
    
    logger.info("=" * 50)
    logger.info("Base de données initialisée avec succès!")
    logger.info(f"- {len(created_produits)} produits créés")
    logger.info(f"- {len(created_clients) + 1} clients créés")  # +1 pour le client créé au vol
    logger.info("- 4 commandes créées")
    logger.info("=" * 50)


async def main():
    """Point d'entrée principal."""
    print("Initialisation des données de test...")
    await clear_all_data()
    await seed_database()
    print("Terminé!")


if __name__ == "__main__":
    asyncio.run(main())
