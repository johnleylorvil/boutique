/**
 * Page Nouvelle Commande - Création d'une commande avec wizard multi-étapes.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ShoppingCart, 
  User, 
  CreditCard, 
  Check,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { RadioGroup, RadioGroupItem } from '../components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import { getProduits, getClients, createCommande, formatCurrency } from '../lib/api';
import { toast } from 'sonner';

// Étapes du wizard
const STEPS = [
  { id: 1, name: 'Type & Client', icon: User },
  { id: 2, name: 'Produits', icon: ShoppingCart },
  { id: 3, name: 'Paiement', icon: CreditCard },
];

export default function NouvelleCommande() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Données de référence
  const [produits, setProduits] = useState([]);
  const [clients, setClients] = useState([]);
  
  // État du formulaire
  const [typeCommande, setTypeCommande] = useState('COMPTANT');
  const [clientId, setClientId] = useState('');
  const [nouveauClient, setNouveauClient] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    email: '',
    adresse: ''
  });
  const [createNewClient, setCreateNewClient] = useState(false);
  
  // Panier
  const [panier, setPanier] = useState([]);
  
  // Paiement
  const [montantPaye, setMontantPaye] = useState('');
  const [modePaiement, setModePaiement] = useState('ESPECES');
  const [description, setDescription] = useState('');
  const [etagere, setEtagere] = useState('');
  const [colonne, setColonne] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [produitsData, clientsData] = await Promise.all([
          getProduits(),
          getClients()
        ]);
        setProduits(produitsData);
        setClients(clientsData);
      } catch (err) {
        toast.error('Erreur lors du chargement des données');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Calcul du total
  const total = useMemo(() => {
    return panier.reduce((sum, item) => sum + (item.prix_unitaire * item.qte_commande), 0);
  }, [panier]);

  // Calcul du solde
  const solde = useMemo(() => {
    const paye = parseFloat(montantPaye) || 0;
    return total - paye;
  }, [total, montantPaye]);

  // Ajouter un produit au panier
  const addToPanier = (produit) => {
    const existing = panier.find(p => p.produit_id === produit.id);
    if (existing) {
      if (existing.qte_commande < produit.stock_dispo) {
        setPanier(panier.map(p => 
          p.produit_id === produit.id 
            ? { ...p, qte_commande: p.qte_commande + 1 }
            : p
        ));
      } else {
        toast.error('Stock insuffisant');
      }
    } else {
      if (produit.stock_dispo > 0) {
        setPanier([...panier, {
          produit_id: produit.id,
          produit_nom: produit.nom,
          prix_unitaire: produit.prix,
          qte_commande: 1,
          stock_max: produit.stock_dispo
        }]);
      } else {
        toast.error('Produit en rupture de stock');
      }
    }
  };

  // Modifier la quantité
  const updateQuantity = (produitId, delta) => {
    setPanier(panier.map(p => {
      if (p.produit_id === produitId) {
        const newQty = p.qte_commande + delta;
        if (newQty <= 0) return null;
        if (newQty > p.stock_max) {
          toast.error('Stock insuffisant');
          return p;
        }
        return { ...p, qte_commande: newQty };
      }
      return p;
    }).filter(Boolean));
  };

  // Supprimer du panier
  const removeFromPanier = (produitId) => {
    setPanier(panier.filter(p => p.produit_id !== produitId));
  };

  // Validation des étapes
  const canProceed = () => {
    switch (currentStep) {
      case 1:
        if (typeCommande === 'CREDIT') {
          if (createNewClient) {
            return nouveauClient.nom.trim() !== '';
          }
          return clientId !== '';
        }
        return true;
      case 2:
        return panier.length > 0;
      case 3:
        return true;
      default:
        return false;
    }
  };

  // Soumettre la commande
  const handleSubmit = async () => {
    try {
      setSubmitting(true);

      const data = {
        type_commande: typeCommande,
        lignes: panier.map(p => ({
          produit_id: p.produit_id,
          qte_commande: p.qte_commande,
          prix_unitaire: p.prix_unitaire
        })),
        description: description || null,
        etagere: etagere || null,
        colonne: colonne || null,
        montant_initial_paye: parseFloat(montantPaye) || 0,
        mode_paiement_initial: modePaiement
      };

      if (typeCommande === 'CREDIT') {
        if (createNewClient) {
          data.nouveau_client = {
            nom: nouveauClient.nom,
            prenom: nouveauClient.prenom || null,
            telephone: nouveauClient.telephone || null,
            email: nouveauClient.email || null,
            adresse: nouveauClient.adresse || null
          };
        } else {
          data.client_id = parseInt(clientId);
        }
      }

      const result = await createCommande(data);
      toast.success(`Commande #${result.id} créée avec succès`);
      navigate(`/commandes/${result.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6" data-testid="nouvelle-commande-page">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Nouvelle commande</h1>
        <p className="mt-1 text-slate-500">Créer une nouvelle vente</p>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-between mb-8">
        {STEPS.map((step, index) => (
          <div key={step.id} className="flex items-center">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-colors ${
              currentStep >= step.id 
                ? 'bg-indigo-600 border-indigo-600 text-white' 
                : 'border-slate-300 text-slate-400'
            }`}>
              {currentStep > step.id ? <Check className="w-5 h-5" /> : <step.icon className="w-5 h-5" />}
            </div>
            <span className={`ml-3 text-sm font-medium ${
              currentStep >= step.id ? 'text-slate-900' : 'text-slate-400'
            }`}>
              {step.name}
            </span>
            {index < STEPS.length - 1 && (
              <div className={`w-24 h-0.5 mx-4 ${
                currentStep > step.id ? 'bg-indigo-600' : 'bg-slate-200'
              }`} />
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2">
          {/* Step 1: Type & Client */}
          {currentStep === 1 && (
            <Card className="animate-fade-in">
              <CardHeader>
                <CardTitle>Type de vente et client</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Type de commande */}
                <div>
                  <Label className="text-base">Type de vente</Label>
                  <RadioGroup
                    value={typeCommande}
                    onValueChange={setTypeCommande}
                    className="mt-3 grid grid-cols-2 gap-4"
                  >
                    <div className={`flex items-center space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                      typeCommande === 'COMPTANT' ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200'
                    }`}>
                      <RadioGroupItem value="COMPTANT" id="comptant" data-testid="type-comptant" />
                      <Label htmlFor="comptant" className="cursor-pointer flex-1">
                        <span className="font-semibold">Comptant</span>
                        <p className="text-sm text-slate-500">Paiement immédiat</p>
                      </Label>
                    </div>
                    <div className={`flex items-center space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                      typeCommande === 'CREDIT' ? 'border-indigo-600 bg-indigo-50' : 'border-slate-200'
                    }`}>
                      <RadioGroupItem value="CREDIT" id="credit" data-testid="type-credit" />
                      <Label htmlFor="credit" className="cursor-pointer flex-1">
                        <span className="font-semibold">Crédit</span>
                        <p className="text-sm text-slate-500">Paiement différé</p>
                      </Label>
                    </div>
                  </RadioGroup>
                </div>

                {/* Sélection client (si crédit) */}
                {typeCommande === 'CREDIT' && (
                  <div className="space-y-4 pt-4 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <Label className="text-base">Client</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setCreateNewClient(!createNewClient)}
                        className="text-indigo-600"
                        data-testid="toggle-new-client"
                      >
                        {createNewClient ? 'Choisir existant' : 'Nouveau client'}
                      </Button>
                    </div>

                    {!createNewClient ? (
                      <Select value={clientId} onValueChange={setClientId}>
                        <SelectTrigger data-testid="select-client">
                          <SelectValue placeholder="Sélectionner un client" />
                        </SelectTrigger>
                        <SelectContent>
                          {clients.map(client => (
                            <SelectItem key={client.id} value={client.id.toString()}>
                              {client.nom} {client.prenom || ''} - {client.telephone || 'N/A'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="client-nom">Nom *</Label>
                          <Input
                            id="client-nom"
                            value={nouveauClient.nom}
                            onChange={(e) => setNouveauClient({...nouveauClient, nom: e.target.value})}
                            placeholder="Nom"
                            data-testid="new-client-nom"
                          />
                        </div>
                        <div>
                          <Label htmlFor="client-prenom">Prénom</Label>
                          <Input
                            id="client-prenom"
                            value={nouveauClient.prenom}
                            onChange={(e) => setNouveauClient({...nouveauClient, prenom: e.target.value})}
                            placeholder="Prénom"
                            data-testid="new-client-prenom"
                          />
                        </div>
                        <div>
                          <Label htmlFor="client-tel">Téléphone</Label>
                          <Input
                            id="client-tel"
                            value={nouveauClient.telephone}
                            onChange={(e) => setNouveauClient({...nouveauClient, telephone: e.target.value})}
                            placeholder="Téléphone"
                            data-testid="new-client-telephone"
                          />
                        </div>
                        <div>
                          <Label htmlFor="client-email">Email</Label>
                          <Input
                            id="client-email"
                            type="email"
                            value={nouveauClient.email}
                            onChange={(e) => setNouveauClient({...nouveauClient, email: e.target.value})}
                            placeholder="Email"
                            data-testid="new-client-email"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 2: Produits */}
          {currentStep === 2 && (
            <Card className="animate-fade-in">
              <CardHeader>
                <CardTitle>Sélection des produits</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto">
                  {produits.map(produit => {
                    const inPanier = panier.find(p => p.produit_id === produit.id);
                    return (
                      <div 
                        key={produit.id}
                        className={`p-4 rounded-lg border transition-colors cursor-pointer ${
                          inPanier ? 'border-indigo-300 bg-indigo-50' : 'border-slate-200 hover:border-slate-300'
                        }`}
                        onClick={() => addToPanier(produit)}
                        data-testid={`product-select-${produit.id}`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium text-slate-900">{produit.nom}</p>
                            <p className="text-sm text-indigo-600 number">{formatCurrency(produit.prix)}</p>
                          </div>
                          <span className={`text-xs px-2 py-1 rounded ${
                            produit.stock_dispo < 10 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            Stock: {produit.stock_dispo}
                          </span>
                        </div>
                        {inPanier && (
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-sm text-indigo-600 font-medium">
                              Dans le panier: {inPanier.qte_commande}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Paiement */}
          {currentStep === 3 && (
            <Card className="animate-fade-in">
              <CardHeader>
                <CardTitle>Paiement et finalisation</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="montant">Montant payé (FCFA)</Label>
                    <Input
                      id="montant"
                      type="number"
                      min="0"
                      max={total}
                      value={montantPaye}
                      onChange={(e) => setMontantPaye(e.target.value)}
                      placeholder="0"
                      className="number"
                      data-testid="montant-paye-input"
                    />
                  </div>
                  <div>
                    <Label htmlFor="mode">Mode de paiement</Label>
                    <Select value={modePaiement} onValueChange={setModePaiement}>
                      <SelectTrigger data-testid="mode-paiement-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ESPECES">Espèces</SelectItem>
                        <SelectItem value="CARTE">Carte</SelectItem>
                        <SelectItem value="MOBILE">Mobile Money</SelectItem>
                        <SelectItem value="VIREMENT">Virement</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="description">Description (optionnel)</Label>
                  <Input
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Description de la commande"
                    data-testid="description-input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="etagere">Étagère</Label>
                    <Input
                      id="etagere"
                      value={etagere}
                      onChange={(e) => setEtagere(e.target.value)}
                      placeholder="Ex: A1"
                      data-testid="etagere-input"
                    />
                  </div>
                  <div>
                    <Label htmlFor="colonne">Colonne</Label>
                    <Input
                      id="colonne"
                      value={colonne}
                      onChange={(e) => setColonne(e.target.value)}
                      placeholder="Ex: 3"
                      data-testid="colonne-input"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar: Résumé du panier */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" />
                Panier
              </CardTitle>
            </CardHeader>
            <CardContent>
              {panier.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">
                  Aucun produit sélectionné
                </p>
              ) : (
                <div className="space-y-3">
                  {panier.map(item => (
                    <div key={item.produit_id} className="flex items-center justify-between py-2 border-b border-slate-100">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{item.produit_nom}</p>
                        <p className="text-xs text-slate-500 number">{formatCurrency(item.prix_unitaire)}</p>
                      </div>
                      <div className="flex items-center gap-2 ml-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => updateQuantity(item.produit_id, -1)}
                          data-testid={`decrease-qty-${item.produit_id}`}
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="w-6 text-center text-sm font-medium">{item.qte_commande}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => updateQuantity(item.produit_id, 1)}
                          data-testid={`increase-qty-${item.produit_id}`}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500"
                          onClick={() => removeFromPanier(item.produit_id)}
                          data-testid={`remove-item-${item.produit_id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Totaux */}
              <div className="mt-4 pt-4 border-t border-slate-200 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Total</span>
                  <span className="font-bold text-slate-900 number">{formatCurrency(total)}</span>
                </div>
                {currentStep === 3 && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Payé</span>
                      <span className="font-medium text-emerald-600 number">
                        {formatCurrency(parseFloat(montantPaye) || 0)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Solde</span>
                      <span className={`font-bold number ${solde > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        {formatCurrency(solde)}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Navigation */}
              <div className="mt-6 flex gap-3">
                {currentStep > 1 && (
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setCurrentStep(currentStep - 1)}
                    data-testid="prev-step-btn"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Retour
                  </Button>
                )}
                {currentStep < 3 ? (
                  <Button
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                    onClick={() => setCurrentStep(currentStep + 1)}
                    disabled={!canProceed()}
                    data-testid="next-step-btn"
                  >
                    Suivant
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                ) : (
                  <Button
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                    onClick={handleSubmit}
                    disabled={submitting || panier.length === 0}
                    data-testid="submit-commande-btn"
                  >
                    {submitting ? 'Création...' : 'Créer la commande'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
