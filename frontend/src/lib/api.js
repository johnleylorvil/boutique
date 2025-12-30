/**
 * Client API pour la communication avec le backend FastAPI.
 * Centralise toutes les requêtes HTTP vers l'API.
 */

import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

// Instance Axios configurée
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercepteur pour gérer les erreurs
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.detail || error.message || 'Une erreur est survenue';
    console.error('API Error:', message);
    return Promise.reject(new Error(message));
  }
);

// =============================================================================
// DASHBOARD
// =============================================================================

export const getDashboardStats = async () => {
  const response = await api.get('/dashboard/stats');
  return response.data;
};

// =============================================================================
// PRODUITS
// =============================================================================

export const getProduits = async () => {
  const response = await api.get('/produits');
  return response.data;
};

export const getProduit = async (id) => {
  const response = await api.get(`/produits/${id}`);
  return response.data;
};

export const createProduit = async (data) => {
  const response = await api.post('/produits', data);
  return response.data;
};

export const updateProduit = async (id, data) => {
  const response = await api.put(`/produits/${id}`, data);
  return response.data;
};

export const deleteProduit = async (id) => {
  const response = await api.delete(`/produits/${id}`);
  return response.data;
};

// =============================================================================
// CLIENTS
// =============================================================================

export const getClients = async () => {
  const response = await api.get('/clients');
  return response.data;
};

export const getClient = async (id) => {
  const response = await api.get(`/clients/${id}`);
  return response.data;
};

export const createClient = async (data) => {
  const response = await api.post('/clients', data);
  return response.data;
};

export const updateClient = async (id, data) => {
  const response = await api.put(`/clients/${id}`, data);
  return response.data;
};

export const deleteClient = async (id) => {
  const response = await api.delete(`/clients/${id}`);
  return response.data;
};

// =============================================================================
// COMMANDES
// =============================================================================

export const getCommandes = async (params = {}) => {
  const response = await api.get('/commandes', { params });
  return response.data;
};

export const getCommandesImpayees = async () => {
  const response = await api.get('/commandes/impayees');
  return response.data;
};

export const getCommande = async (id) => {
  const response = await api.get(`/commandes/${id}`);
  return response.data;
};

export const createCommande = async (data) => {
  const response = await api.post('/commandes', data);
  return response.data;
};

// =============================================================================
// PAIEMENTS
// =============================================================================

export const getPaiementsCommande = async (commandeId) => {
  const response = await api.get(`/commandes/${commandeId}/paiements`);
  return response.data;
};

export const createPaiement = async (commandeId, data) => {
  const response = await api.post(`/commandes/${commandeId}/paiements`, data);
  return response.data;
};

// =============================================================================
// STATUTS
// =============================================================================

export const getStatuts = async () => {
  const response = await api.get('/statuts');
  return response.data;
};

// =============================================================================
// UTILITAIRES
// =============================================================================

/**
 * Formate un montant en devise (FCFA par défaut)
 */
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('fr-FR', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount) + ' FCFA';
};

/**
 * Formate une date ISO en format français
 */
export const formatDate = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

/**
 * Formate une date avec heure
 */
export const formatDateTime = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export default api;
