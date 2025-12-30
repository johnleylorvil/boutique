"""
Modèles Pydantic pour l'API de gestion des ventes.
Ces modèles correspondent au schéma relationnel MySQL adapté pour MongoDB.
Les noms de champs sont conservés pour faciliter une future migration vers MySQL.
"""

from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime, date
from enum import Enum


# =============================================================================
# ENUMS
# =============================================================================

class TypeCommande(str, Enum):
    COMPTANT = "COMPTANT"
    CREDIT = "CREDIT"


class StatutCommandeEnum(str, Enum):
    EN_COURS = "EN_COURS"
    TERMINEE = "TERMINEE"
    ANNULEE = "ANNULEE"


# =============================================================================
# ENTITÉ CLIENT
# =============================================================================

class ClientBase(BaseModel):
    nom: str = Field(..., max_length=100)
    prenom: Optional[str] = Field(None, max_length=100)
    adresse: Optional[str] = Field(None, max_length=255)
    telephone: Optional[str] = Field(None, max_length=20)
    email: Optional[str] = Field(None, max_length=100)


class ClientCreate(ClientBase):
    pass


class ClientUpdate(BaseModel):
    nom: Optional[str] = Field(None, max_length=100)
    prenom: Optional[str] = Field(None, max_length=100)
    adresse: Optional[str] = Field(None, max_length=255)
    telephone: Optional[str] = Field(None, max_length=20)
    email: Optional[str] = Field(None, max_length=100)


class Client(ClientBase):
    model_config = ConfigDict(extra="ignore")
    id: int
    date_enreg: date


class ClientWithCommandes(Client):
    commandes: List["CommandeResume"] = []
    total_dette: float = 0.0


# =============================================================================
# ENTITÉ STATUT_COMMANDE
# =============================================================================

class StatutCommande(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: int
    description: str


# =============================================================================
# ENTITÉ PRODUIT
# =============================================================================

class ProduitBase(BaseModel):
    nom: str = Field(..., max_length=100)
    prix: float = Field(..., ge=0)
    stock_dispo: int = Field(default=0, ge=0)
    description: Optional[str] = Field(None, max_length=255)


class ProduitCreate(ProduitBase):
    pass


class ProduitUpdate(BaseModel):
    nom: Optional[str] = Field(None, max_length=100)
    prix: Optional[float] = Field(None, ge=0)
    stock_dispo: Optional[int] = Field(None, ge=0)
    description: Optional[str] = Field(None, max_length=255)


class Produit(ProduitBase):
    model_config = ConfigDict(extra="ignore")
    id: int


# =============================================================================
# ENTITÉ LIGNE_COMMANDE
# =============================================================================

class LigneCommandeBase(BaseModel):
    produit_id: int
    qte_commande: int = Field(..., ge=1)
    prix_unitaire: float = Field(..., ge=0)


class LigneCommandeCreate(LigneCommandeBase):
    pass


class LigneCommande(LigneCommandeBase):
    model_config = ConfigDict(extra="ignore")
    id: int
    commande_id: int


class LigneCommandeDetail(LigneCommande):
    produit_nom: Optional[str] = None
    sous_total: float = 0.0


# =============================================================================
# ENTITÉ PAIEMENT
# =============================================================================

class PaiementBase(BaseModel):
    montant: float = Field(..., gt=0)
    mode_paiement: Optional[str] = Field(None, max_length=50)
    libelle: Optional[str] = Field(None, max_length=255)


class PaiementCreate(PaiementBase):
    pass


class Paiement(PaiementBase):
    model_config = ConfigDict(extra="ignore")
    id: int
    commande_id: int
    date_paiement: datetime


# =============================================================================
# ENTITÉ COMMANDE
# =============================================================================

class CommandeBase(BaseModel):
    description: Optional[str] = Field(None, max_length=255)
    etagere: Optional[str] = Field(None, max_length=50)
    colonne: Optional[str] = Field(None, max_length=50)
    type_commande: TypeCommande


class CommandeCreate(CommandeBase):
    client_id: Optional[int] = None
    nouveau_client: Optional[ClientCreate] = None
    lignes: List[LigneCommandeCreate]
    montant_initial_paye: Optional[float] = Field(default=0.0, ge=0)
    mode_paiement_initial: Optional[str] = None


class Commande(CommandeBase):
    model_config = ConfigDict(extra="ignore")
    id: int
    date_commande: datetime
    client_id: Optional[int] = None
    statut_id: int


class CommandeResume(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: int
    date_commande: datetime
    type_commande: TypeCommande
    client_nom: Optional[str] = None
    statut_description: str
    total_commande: float
    total_paye: float
    solde: float


class CommandeDetail(Commande):
    client: Optional[Client] = None
    statut_description: str = ""
    lignes: List[LigneCommandeDetail] = []
    paiements: List[Paiement] = []
    total_commande: float = 0.0
    total_paye: float = 0.0
    solde: float = 0.0


class CommandeCreateResponse(BaseModel):
    id: int
    total_commande: float
    total_paye: float
    solde: float


# =============================================================================
# STATISTIQUES DASHBOARD
# =============================================================================

class DashboardStats(BaseModel):
    commandes_en_cours: int = 0
    total_dettes: float = 0.0
    total_ventes_jour: float = 0.0
    nombre_produits: int = 0


# Forward reference resolution
ClientWithCommandes.model_rebuild()
