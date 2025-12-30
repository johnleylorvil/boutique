/**
 * Page Clients - Liste et détail des clients.
 */

import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search,
  AlertCircle,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Eye,
  Plus,
  Pencil,
  X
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
  getClients, 
  getClient, 
  createClient, 
  updateClient,
  formatCurrency, 
  formatDate 
} from '../lib/api';
import { toast } from 'sonner';
import StatusBadge from '../components/StatusBadge';

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dialog détail
  const [detailClient, setDetailClient] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  
  // Dialog formulaire
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [formData, setFormData] = useState({
    nom: '',
    prenom: '',
    telephone: '',
    email: '',
    adresse: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchClients = async () => {
    try {
      setLoading(true);
      const data = await getClients();
      setClients(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  // Filtrer les clients
  const filteredClients = clients.filter(c => {
    const search = searchTerm.toLowerCase();
    return (
      c.nom.toLowerCase().includes(search) ||
      c.prenom?.toLowerCase().includes(search) ||
      c.telephone?.toLowerCase().includes(search) ||
      c.email?.toLowerCase().includes(search)
    );
  });

  // Voir le détail d'un client
  const handleViewDetail = async (clientId) => {
    try {
      setDetailLoading(true);
      const data = await getClient(clientId);
      setDetailClient(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  // Ouvrir le formulaire pour ajouter
  const handleAdd = () => {
    setEditingClient(null);
    setFormData({ nom: '', prenom: '', telephone: '', email: '', adresse: '' });
    setFormDialogOpen(true);
  };

  // Ouvrir le formulaire pour modifier
  const handleEdit = (client) => {
    setEditingClient(client);
    setFormData({
      nom: client.nom,
      prenom: client.prenom || '',
      telephone: client.telephone || '',
      email: client.email || '',
      adresse: client.adresse || ''
    });
    setFormDialogOpen(true);
    setDetailClient(null);
  };

  // Soumettre le formulaire
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.nom) {
      toast.error('Le nom est obligatoire');
      return;
    }

    try {
      setSubmitting(true);
      const data = {
        nom: formData.nom,
        prenom: formData.prenom || null,
        telephone: formData.telephone || null,
        email: formData.email || null,
        adresse: formData.adresse || null
      };

      if (editingClient) {
        await updateClient(editingClient.id, data);
        toast.success('Client modifié avec succès');
      } else {
        await createClient(data);
        toast.success('Client créé avec succès');
      }

      setFormDialogOpen(false);
      fetchClients();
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
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="clients-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Clients</h1>
          <p className="mt-1 text-slate-500">{clients.length} clients enregistrés</p>
        </div>
        <Button 
          className="bg-indigo-600 hover:bg-indigo-700"
          onClick={handleAdd}
          data-testid="add-client-btn"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nouveau client
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Rechercher un client..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
          data-testid="search-client-input"
        />
      </div>

      {/* Clients Grid */}
      {filteredClients.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="w-12 h-12 mx-auto mb-4 text-slate-300" />
            <p className="text-slate-500">
              {searchTerm ? 'Aucun client trouvé' : 'Aucun client enregistré'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredClients.map((client) => (
            <Card key={client.id} className="card-hover" data-testid={`client-card-${client.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                      <span className="text-indigo-600 font-semibold">
                        {client.nom[0]}{client.prenom?.[0] || ''}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {client.nom} {client.prenom || ''}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Client depuis {formatDate(client.date_enreg)}
                      </p>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-2 text-sm">
                  {client.telephone && (
                    <div className="flex items-center gap-2 text-slate-600">
                      <Phone className="w-4 h-4 text-slate-400" />
                      {client.telephone}
                    </div>
                  )}
                  {client.email && (
                    <div className="flex items-center gap-2 text-slate-600">
                      <Mail className="w-4 h-4 text-slate-400" />
                      {client.email}
                    </div>
                  )}
                </div>
                
                <div className="mt-4 pt-4 border-t border-slate-100 flex justify-end gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleEdit(client)}
                    data-testid={`edit-client-${client.id}`}
                  >
                    <Pencil className="w-4 h-4 mr-1" />
                    Modifier
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleViewDetail(client.id)}
                    data-testid={`view-client-${client.id}`}
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    Détails
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Dialog Détail Client */}
      <Dialog open={!!detailClient} onOpenChange={() => setDetailClient(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Détails du client
            </DialogTitle>
          </DialogHeader>
          
          {detailLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
            </div>
          ) : detailClient && (
            <div className="space-y-6">
              {/* Infos client */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-500">Nom complet</p>
                  <p className="font-medium">{detailClient.nom} {detailClient.prenom || ''}</p>
                </div>
                {detailClient.telephone && (
                  <div>
                    <p className="text-sm text-slate-500">Téléphone</p>
                    <p className="font-medium">{detailClient.telephone}</p>
                  </div>
                )}
                {detailClient.email && (
                  <div>
                    <p className="text-sm text-slate-500">Email</p>
                    <p className="font-medium">{detailClient.email}</p>
                  </div>
                )}
                {detailClient.adresse && (
                  <div className="col-span-2">
                    <p className="text-sm text-slate-500">Adresse</p>
                    <p className="font-medium">{detailClient.adresse}</p>
                  </div>
                )}
              </div>

              {/* Résumé dette */}
              <div className="p-4 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-red-600" />
                    <span className="font-medium">Total dette</span>
                  </div>
                  <span className={`text-xl font-bold number ${detailClient.total_dette > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {formatCurrency(detailClient.total_dette)}
                  </span>
                </div>
              </div>

              {/* Historique commandes */}
              {detailClient.commandes && detailClient.commandes.length > 0 && (
                <div>
                  <h4 className="font-medium mb-3">Historique des commandes à crédit</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {detailClient.commandes.map(cmd => (
                      <div key={cmd.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div>
                          <p className="font-medium text-sm">Commande #{cmd.id}</p>
                          <p className="text-xs text-slate-500">{formatDate(cmd.date_commande)}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm number">{formatCurrency(cmd.total_commande)}</p>
                          <p className={`text-xs number ${cmd.solde > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                            Solde: {formatCurrency(cmd.solde)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Formulaire Client */}
      <Dialog open={formDialogOpen} onOpenChange={setFormDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingClient ? 'Modifier le client' : 'Nouveau client'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nom">Nom *</Label>
                <Input
                  id="nom"
                  value={formData.nom}
                  onChange={(e) => setFormData({...formData, nom: e.target.value})}
                  placeholder="Nom"
                  data-testid="client-nom-input"
                />
              </div>
              <div>
                <Label htmlFor="prenom">Prénom</Label>
                <Input
                  id="prenom"
                  value={formData.prenom}
                  onChange={(e) => setFormData({...formData, prenom: e.target.value})}
                  placeholder="Prénom"
                  data-testid="client-prenom-input"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="telephone">Téléphone</Label>
              <Input
                id="telephone"
                value={formData.telephone}
                onChange={(e) => setFormData({...formData, telephone: e.target.value})}
                placeholder="Téléphone"
                data-testid="client-telephone-input"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({...formData, email: e.target.value})}
                placeholder="Email"
                data-testid="client-email-input"
              />
            </div>
            <div>
              <Label htmlFor="adresse">Adresse</Label>
              <Input
                id="adresse"
                value={formData.adresse}
                onChange={(e) => setFormData({...formData, adresse: e.target.value})}
                placeholder="Adresse"
                data-testid="client-adresse-input"
              />
            </div>
            <DialogFooter>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setFormDialogOpen(false)}
              >
                Annuler
              </Button>
              <Button 
                type="submit" 
                className="bg-indigo-600 hover:bg-indigo-700"
                disabled={submitting}
                data-testid="submit-client-btn"
              >
                {submitting ? 'Enregistrement...' : (editingClient ? 'Modifier' : 'Créer')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
