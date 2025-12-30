/**
 * Composant badge de statut pour afficher l'état des commandes et paiements.
 */

import React from 'react';
import { cn } from '../lib/utils';

const statusStyles = {
  // Statuts de commande
  EN_COURS: 'bg-blue-100 text-blue-700 border-blue-200',
  TERMINEE: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  ANNULEE: 'bg-slate-100 text-slate-500 border-slate-200',
  
  // Types de commande
  COMPTANT: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  CREDIT: 'bg-amber-100 text-amber-700 border-amber-200',
  
  // États de paiement
  PAYE: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  IMPAYE: 'bg-red-100 text-red-700 border-red-200',
  PARTIEL: 'bg-amber-100 text-amber-700 border-amber-200',
};

const statusLabels = {
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
  COMPTANT: 'Comptant',
  CREDIT: 'Crédit',
  PAYE: 'Payé',
  IMPAYE: 'Impayé',
  PARTIEL: 'Partiel',
};

export default function StatusBadge({ status, className }) {
  const style = statusStyles[status] || 'bg-slate-100 text-slate-600 border-slate-200';
  const label = statusLabels[status] || status;

  return (
    <span 
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border",
        style,
        className
      )}
      data-testid={`status-badge-${status?.toLowerCase()}`}
    >
      {label}
    </span>
  );
}

/**
 * Badge pour afficher le statut de paiement basé sur le solde
 */
export function PaymentStatusBadge({ totalCommande, totalPaye, className }) {
  const solde = totalCommande - totalPaye;
  
  let status;
  if (solde <= 0) {
    status = 'PAYE';
  } else if (totalPaye > 0) {
    status = 'PARTIEL';
  } else {
    status = 'IMPAYE';
  }

  return <StatusBadge status={status} className={className} />;
}
