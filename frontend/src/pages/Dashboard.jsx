/**
 * Page Dashboard - Tableau de bord avec statistiques et commandes récentes.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShoppingCart, 
  CreditCard, 
  Package, 
  AlertCircle,
  ArrowRight,
  Plus,
  TrendingUp
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import StatusBadge, { PaymentStatusBadge } from '../components/StatusBadge';
import { getDashboardStats, getCommandes, formatCurrency, formatDateTime } from '../lib/api';

// Composant carte statistique
function StatCard({ title, value, icon: Icon, description, color = 'indigo' }) {
  const colorClasses = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600',
  };

  return (
    <Card className="card-hover">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 number">{value}</p>
            {description && (
              <p className="mt-1 text-xs text-slate-400">{description}</p>
            )}
          </div>
          <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [recentCommandes, setRecentCommandes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [statsData, commandesData] = await Promise.all([
          getDashboardStats(),
          getCommandes({ limit: 5 })
        ]);
        setStats(statsData);
        setRecentCommandes(commandesData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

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
    <div className="space-y-8" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Tableau de bord</h1>
          <p className="mt-1 text-slate-500">Vue d'ensemble de votre activité</p>
        </div>
        <Link to="/commandes/nouvelle">
          <Button className="bg-indigo-600 hover:bg-indigo-700" data-testid="new-order-btn">
            <Plus className="w-4 h-4 mr-2" />
            Nouvelle commande
          </Button>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Commandes en cours"
          value={stats?.commandes_en_cours || 0}
          icon={ShoppingCart}
          color="indigo"
        />
        <StatCard
          title="Total des dettes"
          value={formatCurrency(stats?.total_dettes || 0)}
          icon={CreditCard}
          description="Soldes impayés"
          color="red"
        />
        <StatCard
          title="Ventes du jour"
          value={formatCurrency(stats?.total_ventes_jour || 0)}
          icon={TrendingUp}
          color="emerald"
        />
        <StatCard
          title="Produits en stock"
          value={stats?.nombre_produits || 0}
          icon={Package}
          color="amber"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Orders */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-lg font-semibold">Commandes récentes</CardTitle>
            <Link to="/commandes">
              <Button variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700">
                Voir tout
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentCommandes.length === 0 ? (
              <div className="text-center py-8 text-slate-500">
                <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                <p>Aucune commande récente</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full" data-testid="recent-orders-table">
                  <thead>
                    <tr className="table-header">
                      <th className="px-4 py-3 text-left">ID</th>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-left">Client</th>
                      <th className="px-4 py-3 text-left">Type</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3 text-right">Solde</th>
                      <th className="px-4 py-3 text-center">Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentCommandes.map((commande) => (
                      <tr key={commande.id} className="table-row">
                        <td className="px-4 py-3">
                          <Link 
                            to={`/commandes/${commande.id}`}
                            className="text-indigo-600 hover:text-indigo-700 font-medium"
                          >
                            #{commande.id}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-slate-600 text-sm">
                          {formatDateTime(commande.date_commande)}
                        </td>
                        <td className="px-4 py-3 text-slate-900">
                          {commande.client_nom || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={commande.type_commande} />
                        </td>
                        <td className="px-4 py-3 text-right number font-medium">
                          {formatCurrency(commande.total_commande)}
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Actions rapides</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link to="/commandes/nouvelle" className="block">
              <Button variant="outline" className="w-full justify-start" data-testid="quick-new-order">
                <ShoppingCart className="w-4 h-4 mr-3 text-indigo-600" />
                Nouvelle commande
              </Button>
            </Link>
            <Link to="/produits" className="block">
              <Button variant="outline" className="w-full justify-start" data-testid="quick-products">
                <Package className="w-4 h-4 mr-3 text-amber-600" />
                Gérer les produits
              </Button>
            </Link>
            <Link to="/commandes?impayees=true" className="block">
              <Button variant="outline" className="w-full justify-start" data-testid="quick-debts">
                <CreditCard className="w-4 h-4 mr-3 text-red-600" />
                Voir les dettes
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
