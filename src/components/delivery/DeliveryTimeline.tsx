import React from 'react';
import { DeliveryStatus } from '../../types/database.types';
import { Check, Clock, Bike, PackageCheck, AlertCircle } from 'lucide-react';

interface DeliveryTimelineProps {
  status: DeliveryStatus;
  createdAt?: string;
  updatedAt?: string;
}

interface Step {
  id: DeliveryStatus[];
  label: string;
  description: string;
}

const STEPS: Step[] = [
  {
    id: ['pending', 'searching_driver'],
    label: 'Livraison créée',
    description: 'En attente ou recherche d’un coursier à proximité',
  },
  {
    id: ['driver_assigned', 'driver_arriving'],
    label: 'Livreur assigné',
    description: 'Un livreur est en route vers le point de récupération',
  },
  {
    id: ['picked_up', 'in_transit'],
    label: 'Colis récupéré & En transit',
    description: 'Le colis a été pris en charge et se dirige vers la destination',
  },
  {
    id: ['delivered'],
    label: 'Colis livré',
    description: 'Le destinataire a réceptionné le colis',
  },
];

export const DeliveryTimeline: React.FC<DeliveryTimelineProps> = ({ status }) => {
  if (status === 'cancelled' || status === 'failed') {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-3 text-xs">
        <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
        <div>
          <p className="font-semibold">Livraison annulée ou interrompue</p>
          <p className="text-rose-600 mt-0.5">Cette livraison n’est plus active.</p>
        </div>
      </div>
    );
  }

  // Determine current active step index (0 to 3)
  const getActiveStepIndex = (current: DeliveryStatus): number => {
    switch (current) {
      case 'pending':
      case 'searching_driver':
        return 0;
      case 'driver_assigned':
      case 'driver_arriving':
        return 1;
      case 'picked_up':
      case 'in_transit':
        return 2;
      case 'delivered':
        return 3;
      default:
        return 0;
    }
  };

  const currentIndex = getActiveStepIndex(status);

  return (
    <div className="space-y-4 text-left">
      <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {STEPS.map((step, idx) => {
          const isDone = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          const isPending = idx > currentIndex;

          return (
            <div key={idx} className="relative flex items-start gap-3.5">
              {/* Step indicator node */}
              <div
                className={`absolute -left-6 top-0.5 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border-2 transition-colors ${
                  isDone
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : isCurrent
                    ? 'bg-white border-emerald-600 text-emerald-600 ring-4 ring-emerald-100'
                    : 'bg-white border-slate-300 text-slate-400'
                }`}
              >
                {isDone ? <Check className="w-3 h-3 stroke-[3]" /> : idx + 1}
              </div>

              <div>
                <p
                  className={`text-xs font-semibold ${
                    isDone || isCurrent ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {step.label}
                  {isCurrent && (
                    <span className="ml-2 inline-flex items-center text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      En cours
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">{step.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
