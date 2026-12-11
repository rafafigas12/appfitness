export interface AdaptationTag {
  key: string;
  label: string;
  group: 'injury' | 'equipment';
}

export const ADAPTATION_TAGS: AdaptationTag[] = [
  // Limitações físicas / Lesões
  { key: 'ombro_anterior', label: 'Ombro Anterior / Bíceps', group: 'injury' },
  { key: 'ombro_overhead', label: 'Ombro / Overhead', group: 'injury' },
  { key: 'joelho_impacto', label: 'Joelho / Impacto', group: 'injury' },
  { key: 'lombar', label: 'Lombar / Flexão', group: 'injury' },
  { key: 'pulso', label: 'Pulso / Front Rack', group: 'injury' },
  { key: 'tornozelo', label: 'Tornozelo / Corrida', group: 'injury' },

  // Falta de material
  { key: 'sem_skierg', label: 'Sem SkiErg', group: 'equipment' },
  { key: 'sem_row', label: 'Sem Remo (Row)', group: 'equipment' },
  { key: 'sem_bike', label: 'Sem Echo / BikeErg', group: 'equipment' },
  { key: 'sem_corda', label: 'Sem Rope Climb', group: 'equipment' },
  { key: 'sem_argolas', label: 'Sem Argolas', group: 'equipment' },
];

export function getTagLabel(key: string): string {
  return ADAPTATION_TAGS.find((t) => t.key === key)?.label ?? key;
}
