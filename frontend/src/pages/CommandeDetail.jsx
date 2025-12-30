/**
 * Page Détail Commande - Affichage complet et ajout de paiements.
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ArrowLeft,
  User,
  Package,
  CreditCard,
  Calendar,
  MapPin,
  AlertCircle,
  Plus
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import StatusBadge, { PaymentStatusBadge } from '../components/StatusBadge';
import { getCommande, createPaiement, formatCurrency, formatDateTime } from '../lib/api';
import { toast } from 'sonner';

export default function CommandeDetail() {
  const { id } = useParams();
  const [commande, setCommande] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Dialog paiement
  const [dialogOpen, setDialogOpen] = useState(false);
  const [paiementForm, setPaiementForm] = useState({
    montant: '',
    mode_paiement: 'ESPECES',
    libelle: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchCommande = async () => {
    try {
      setLoading(true);
      const data = await getCommande(id);
      setCommande(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommande();
  }, [id]);

  // Soumettre un paiement
  const handleSubmitPaiement = async (e) => {
    e.preventDefault();
    
    if (!paiementForm.montant || parseFloat(paiementForm.montant) <= 0) {
      toast.error('Veuillez entrer un montant valide');
      return;
    }

    try {
      setSubmitting(true);
      await createPaiement(id, {
        montant: parseFloat(paiementForm.montant),
        mode_paiement: paiementForm.mode_paiement,
        libelle: paiementForm.libelle || null
      });
      toast.success('Paiement enregistré avec succès');
      setDialogOpen(false);
      setPaiementForm({ montant: '', mode_paiement: 'ESPECES', libelle: '' });
      fetchCommande();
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

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-red-500">
        <AlertCircle className="w-12 h-12 mb-4" />
        <p>{error}</p>
        <Link to="/commandes" className="mt-4">
          <Button variant="outline">Retour aux commandes</Button>
        </Link>
      </div>
    );
  }

  if (!commande) return null;

  return (
    <div className="space-y-6" data-testid="commande-detail-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link to="/commandes">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Commande #{commande.id}</h1>
            <p className="mt-1 text-slate-500">{formatDateTime(commande.date_commande)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={commande.type_commande} />
          <StatusBadge status={commande.statut_description} />
          <PaymentStatusBadge 
            totalCommande={commande.total_commande}
            totalPaye={commande.total_paye}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Informations client */}
          {commande.client && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5 text-indigo-600" />
                  Client
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-500">Nom</p>
                    <p className="font-medium">{commande.client.nom} {commande.client.prenom || ''}</p>
                  </div>
                  {commande.client.telephone && (
                    <div>
                      <p className="text-sm text-slate-500">Téléphone</p>
                      <p className="font-medium">{commande.client.telephone}</p>
                    </div>
                  )}
                  {commande.client.email && (
                    <div>
                      <p className="text-sm text-slate-500">Email</p>
                      <p className="font-medium">{commande.client.email}</p>
                    </div>
                  )}
                  {commande.client.adresse && (
                    <div>
                      <p className="text-sm text-slate-500">Adresse</p>
                      <p className="font-medium">{commande.client.adresse}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Lignes de commande */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5 text-amber-600" />
                Produits commandés
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full" data-testid="lignes-table">
                  <thead>
                    <tr className="table-header">
                      <th className="px-4 py-3 text-left">Produit</th>
                      <th className="px-4 py-3 text-right">Prix unitaire</th>
                      <th className="px-4 py-3 text-center">Quantité</th>
                      <th className="px-4 py-3 text-right">Sous-total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commande.lignes.map((ligne) => (
                      <tr key={ligne.id} className="table-row">
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {ligne.produit_nom}
                        </td>
                        <td className="px-4 py-3 text-right number">
                          {formatCurrency(ligne.prix_unitaire)}
                        </td>
                        <td className="px-4 py-3 text-center number">
                          {ligne.qte_commande}
                        </td>
                        <td className="px-4 py-3 text-right font-medium number">
                          {formatCurrency(ligne.sous_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 font-bold">
                      <td colSpan="3" className="px-4 py-3 text-right">Total</td>
                      <td className="px-4 py-3 text-right number text-indigo-600">
                        {formatCurrency(commande.total_commande)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Historique des paiements */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-600" />
                Historique des paiements
              </CardTitle>
              {commande.solde > 0 && commande.statut_description !== 'ANNULEE' && (
                <Button 
                  size="sm"
                  className="bg-indigo-600 hover:bg-indigo-700"
                  onClick={() => setDialogOpen(true)}
                  data-testid="add-payment-btn"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Ajouter un paiement
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {commande.paiements.length === 0 ? (
                <p className="text-center text-slate-500 py-4">Aucun paiement enregistré</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full" data-testid="paiements-table">
                    <thead>
                      <tr className="table-header">
                        <th className="px-4 py-3 text-left">Date</th>
                        <th className="px-4 py-3 text-left">Mode</th>
                        <th className="px-4 py-3 text-left">Libellé</th>
                        <th className="px-4 py-3 text-right">Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {commande.paiements.map((paiement) => (
                        <tr key={paiement.id} className="table-row">
                          <td className="px-4 py-3 text-slate-600 text-sm">
                            {formatDateTime(paiement.date_paiement)}
                          </td>
                          <td className="px-4 py-3 text-slate-900">
                            {paiement.mode_paiement || '-'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {paiement.libelle || '-'}
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-emerald-600 number">
                            +{formatCurrency(paiement.montant)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1 space-y-6">
          {/* Résumé financier */}
          <Card>
            <CardHeader>
              <CardTitle>Résumé financier</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Total commande</span>
                <span className="font-bold number">{formatCurrency(commande.total_commande)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total payé</span>
                <span className="font-bold text-emerald-600 number">{formatCurrency(commande.total_paye)}</span>
              </div>
              <div className="pt-4 border-t border-slate-200 flex justify-between">
                <span className="text-slate-900 font-medium">Solde restant</span>
                <span className={`font-bold text-xl number ${commande.solde > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {formatCurrency(commande.solde)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Informations supplémentaires */}
          <Card>
            <CardHeader>
              <CardTitle>Informations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {commande.description && (
                <div>
                  <p className="text-sm text-slate-500">Description</p>
                  <p className="font-medium">{commande.description}</p>
                </div>
              )}
              {(commande.etagere || commande.colonne) && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span className="text-slate-600">
                    Étagère {commande.etagere || '-'}, Colonne {commande.colonne || '-'}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400" />
                <span className="text-slate-600">
                  Créée le {formatDateTime(commande.date_commande)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog Paiement */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nouveau paiement</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmitPaiement} className="space-y-4">
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="text-sm text-slate-500">Solde restant à payer</p>
              <p className="text-2xl font-bold text-red-600 number">{formatCurrency(commande.solde)}</p>
            </div>
            <div>
              <Label htmlFor="montant">Montant (FCFA) *</Label>
              <Input
                id="montant"
                type="number"
                min="0"
                max={commande.solde}
                step="0.01"
                value={paiementForm.montant}
                onChange={(e) => setPaiementForm({...paiementForm, montant: e.target.value})}
                placeholder="0"
                className="number"
                data-testid="payment-amount-input"
              />
            </div>
            <div>
              <Label htmlFor="mode">Mode de paiement</Label>
              <Select 
                value={paiementForm.mode_paiement} 
                onValueChange={(v) => setPaiementForm({...paiementForm, mode_paiement: v})}
              >
                <SelectTrigger data-testid="payment-mode-select">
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
            <div>
              <Label htmlFor="libelle">Libellé (optionnel)</Label>
              <Input
                id="libelle"
                value={paiementForm.libelle}
                onChange={(e) => setPaiementForm({...paiementForm, libelle: e.target.value})}
                placeholder="Ex: Deuxième versement"
                data-testid="payment-libelle-input"
              />
            </div>
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setDialogOpen(false)}
              >
                Annuler
              </Button>
              <Button 
                type="submit" 
                className="bg-indigo-600 hover:bg-indigo-700"
                disabled={submitting}
                data-testid="submit-payment-btn"
              >
                {submitting ? 'Enregistrement...' : 'Enregistrer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
