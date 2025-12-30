/**
 * Page Produits - Gestion CRUD des produits.
 */

import React, { useState, useEffect } from 'react';
import { 
  Package, 
  Plus, 
  Pencil, 
  Trash2, 
  Search,
  AlertCircle,
  X
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';
import { getProduits, createProduit, updateProduit, deleteProduit, formatCurrency } from '../lib/api';
import { toast } from 'sonner';

export default function Produits() {
  const [produits, setProduits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // État du dialog de formulaire
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduit, setEditingProduit] = useState(null);
  const [formData, setFormData] = useState({
    nom: '',
    prix: '',
    stock_dispo: '',
    description: ''
  });
  const [submitting, setSubmitting] = useState(false);
  
  // État du dialog de suppression
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingProduit, setDeletingProduit] = useState(null);

  const fetchProduits = async () => {
    try {
      setLoading(true);
      const data = await getProduits();
      setProduits(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduits();
  }, []);

  // Filtrer les produits
  const filteredProduits = produits.filter(p => 
    p.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Ouvrir le dialog pour ajouter
  const handleAdd = () => {
    setEditingProduit(null);
    setFormData({ nom: '', prix: '', stock_dispo: '', description: '' });
    setDialogOpen(true);
  };

  // Ouvrir le dialog pour modifier
  const handleEdit = (produit) => {
    setEditingProduit(produit);
    setFormData({
      nom: produit.nom,
      prix: produit.prix.toString(),
      stock_dispo: produit.stock_dispo.toString(),
      description: produit.description || ''
    });
    setDialogOpen(true);
  };

  // Soumettre le formulaire
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.nom || !formData.prix) {
      toast.error('Veuillez remplir les champs obligatoires');
      return;
    }

    try {
      setSubmitting(true);
      const data = {
        nom: formData.nom,
        prix: parseFloat(formData.prix),
        stock_dispo: parseInt(formData.stock_dispo) || 0,
        description: formData.description || null
      };

      if (editingProduit) {
        await updateProduit(editingProduit.id, data);
        toast.success('Produit modifié avec succès');
      } else {
        await createProduit(data);
        toast.success('Produit créé avec succès');
      }

      setDialogOpen(false);
      fetchProduits();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Confirmer la suppression
  const handleDeleteConfirm = async () => {
    if (!deletingProduit) return;

    try {
      await deleteProduit(deletingProduit.id);
      toast.success('Produit supprimé avec succès');
      setDeleteDialogOpen(false);
      setDeletingProduit(null);
      fetchProduits();
    } catch (err) {
      toast.error(err.message);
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
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="produits-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Produits</h1>
          <p className="mt-1 text-slate-500">{produits.length} produits en catalogue</p>
        </div>
        <Button 
          className="bg-indigo-600 hover:bg-indigo-700" 
          onClick={handleAdd}
          data-testid="add-product-btn"
        >
          <Plus className="w-4 h-4 mr-2" />
          Ajouter un produit
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Rechercher un produit..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
          data-testid="search-product-input"
        />
      </div>

      {/* Products Grid */}
      {filteredProduits.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="w-12 h-12 mx-auto mb-4 text-slate-300" />
            <p className="text-slate-500">
              {searchTerm ? 'Aucun produit trouvé' : 'Aucun produit dans le catalogue'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProduits.map((produit) => (
            <Card key={produit.id} className="card-hover" data-testid={`product-card-${produit.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="p-2 bg-amber-50 rounded-lg">
                    <Package className="w-5 h-5 text-amber-600" />
                  </div>
                  <div className="flex gap-1">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8"
                      onClick={() => handleEdit(produit)}
                      data-testid={`edit-product-${produit.id}`}
                    >
                      <Pencil className="w-4 h-4 text-slate-500" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8"
                      onClick={() => {
                        setDeletingProduit(produit);
                        setDeleteDialogOpen(true);
                      }}
                      data-testid={`delete-product-${produit.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
                
                <h3 className="font-semibold text-slate-900 mb-1">{produit.nom}</h3>
                <p className="text-sm text-slate-500 mb-4 line-clamp-2">
                  {produit.description || 'Aucune description'}
                </p>
                
                <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-400">Prix</p>
                    <p className="font-bold text-indigo-600 number">{formatCurrency(produit.prix)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Stock</p>
                    <p className={`font-bold number ${produit.stock_dispo < 10 ? 'text-red-600' : 'text-slate-900'}`}>
                      {produit.stock_dispo}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Formulaire */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingProduit ? 'Modifier le produit' : 'Nouveau produit'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="nom">Nom du produit *</Label>
              <Input
                id="nom"
                value={formData.nom}
                onChange={(e) => setFormData({ ...formData, nom: e.target.value })}
                placeholder="Ex: Cahier A4"
                data-testid="product-name-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="prix">Prix (FCFA) *</Label>
                <Input
                  id="prix"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.prix}
                  onChange={(e) => setFormData({ ...formData, prix: e.target.value })}
                  placeholder="0"
                  data-testid="product-price-input"
                />
              </div>
              <div>
                <Label htmlFor="stock">Stock disponible</Label>
                <Input
                  id="stock"
                  type="number"
                  min="0"
                  value={formData.stock_dispo}
                  onChange={(e) => setFormData({ ...formData, stock_dispo: e.target.value })}
                  placeholder="0"
                  data-testid="product-stock-input"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Description du produit..."
                rows={3}
                data-testid="product-description-input"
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
                data-testid="submit-product-btn"
              >
                {submitting ? 'Enregistrement...' : (editingProduit ? 'Modifier' : 'Créer')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Suppression */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
            <AlertDialogDescription>
              Êtes-vous sûr de vouloir supprimer le produit "{deletingProduit?.nom}" ?
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
              data-testid="confirm-delete-btn"
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
