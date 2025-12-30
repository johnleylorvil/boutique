/**
 * Page Liste des Commandes - Affichage avec filtres.
 */

import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  ShoppingCart, 
  Search,
  Filter,
  AlertCircle,
  Eye
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';
import StatusBadge, { PaymentStatusBadge } from '../components/StatusBadge';
import { getCommandes, formatCurrency, formatDateTime } from '../lib/api';

export default function Commandes() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [commandes, setCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Filtres
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || 'all');
  const [impayeesOnly, setImpayeesOnly] = useState(searchParams.get('impayees') === 'true');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchCommandes = async () => {
    try {
      setLoading(true);
      const params = {};
      if (typeFilter !== 'all') params.type_filter = typeFilter;
      if (impayeesOnly) params.impayees_only = true;
      
      const data = await getCommandes(params);
      setCommandes(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommandes();
  }, [typeFilter, impayeesOnly]);

  // Filtrer par recherche
  const filteredCommandes = commandes.filter(c => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return (
      c.id.toString().includes(search) ||
      c.client_nom?.toLowerCase().includes(search)
    );
  });

  // Stats rapides
  const stats = {
    total: commandes.length,
    enCours: commandes.filter(c => c.statut_description === 'EN_COURS').length,
    impayees: commandes.filter(c => c.solde > 0).length,
    totalDettes: commandes.reduce((sum, c) => sum + (c.solde > 0 ? c.solde : 0), 0)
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
    <div className="space-y-6" data-testid="commandes-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Commandes</h1>
          <p className="mt-1 text-slate-500">{stats.total} commandes au total</p>
        </div>
        <Link to="/commandes/nouvelle">
          <Button className="bg-indigo-600 hover:bg-indigo-700" data-testid="new-order-btn">
            <ShoppingCart className="w-4 h-4 mr-2" />
            Nouvelle commande
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">En cours</p>
            <p className="text-2xl font-bold text-slate-900">{stats.enCours}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Impayées</p>
            <p className="text-2xl font-bold text-red-600">{stats.impayees}</p>
          </CardContent>
        </Card>
        <Card className="col-span-2">
          <CardContent className="p-4">
            <p className="text-sm text-slate-500">Total des dettes</p>
            <p className="text-2xl font-bold text-red-600 number">{formatCurrency(stats.totalDettes)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Rechercher par ID ou client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
            data-testid="search-commande-input"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-40" data-testid="filter-type-select">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les types</SelectItem>
            <SelectItem value="COMPTANT">Comptant</SelectItem>
            <SelectItem value="CREDIT">Crédit</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant={impayeesOnly ? 'default' : 'outline'}
          onClick={() => setImpayeesOnly(!impayeesOnly)}
          className={impayeesOnly ? 'bg-red-600 hover:bg-red-700' : ''}
          data-testid="filter-impayees-btn"
        >
          Impayées uniquement
        </Button>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {filteredCommandes.length === 0 ? (
            <div className="text-center py-12">
              <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-slate-300" />
              <p className="text-slate-500">Aucune commande trouvée</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="commandes-table">
                <thead>
                  <tr className="table-header">
                    <th className="px-4 py-3 text-left">ID</th>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Client</th>
                    <th className="px-4 py-3 text-center">Type</th>
                    <th className="px-4 py-3 text-center">Statut</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Payé</th>
                    <th className="px-4 py-3 text-right">Solde</th>
                    <th className="px-4 py-3 text-center">Paiement</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCommandes.map((commande) => (
                    <tr key={commande.id} className="table-row" data-testid={`commande-row-${commande.id}`}>
                      <td className="px-4 py-3 font-medium text-slate-900">#{commande.id}</td>
                      <td className="px-4 py-3 text-slate-600 text-sm">
                        {formatDateTime(commande.date_commande)}
                      </td>
                      <td className="px-4 py-3 text-slate-900">
                        {commande.client_nom || <span className="text-slate-400">Anonyme</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={commande.type_commande} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={commande.statut_description} />
                      </td>
                      <td className="px-4 py-3 text-right number font-medium">
                        {formatCurrency(commande.total_commande)}
                      </td>
                      <td className="px-4 py-3 text-right number text-emerald-600">
                        {formatCurrency(commande.total_paye)}
                      </td>
                      <td className="px-4 py-3 text-right number">
                        <span className={commande.solde > 0 ? 'text-red-600 font-medium' : 'text-emerald-600'}>
                          {formatCurrency(commande.solde)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <PaymentStatusBadge 
                          totalCommande={commande.total_commande}
                          totalPaye={commande.total_paye}
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Link to={`/commandes/${commande.id}`}>
                          <Button variant="ghost" size="icon" data-testid={`view-commande-${commande.id}`}>
                            <Eye className="w-4 h-4" />
                          </Button>
                        </Link>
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
  );
}
