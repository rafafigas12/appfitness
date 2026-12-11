import Link from 'next/link';
import type { FatigueAlert } from '@/lib/analytics/fatigueRadar';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  ShieldAlert,
} from 'lucide-react';

export default function FatigueRadar({ alerts }: { alerts: FatigueAlert[] }) {
  if (alerts.length === 0) {
    return (
      <section className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            <strong className="font-semibold text-emerald-200">
              Radar de Fadiga e Dor:
            </strong>{' '}
            Sem sinais de sobrecarga ou dor nos últimos registos dos teus
            atletas.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-2xl border border-rose-500/25 bg-zinc-900 p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-rose-400" />
          <h2 className="text-sm font-semibold text-zinc-100">
            Radar de Fadiga & Sinais de Dor ({alerts.length})
          </h2>
        </div>
        <span className="text-[11px] text-zinc-400">Últimos 14 dias</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {alerts.map((alert) => {
          const isHigh = alert.severity === 'high';
          const Icon =
            alert.category === 'pain'
              ? ShieldAlert
              : alert.category === 'rpe'
              ? Flame
              : Activity;

          return (
            <div
              key={alert.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-4 ${
                isHigh
                  ? 'border-rose-500/30 bg-rose-500/5'
                  : 'border-amber-500/30 bg-amber-500/5'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isHigh ? 'text-rose-400' : 'text-amber-400'
                      }`}
                    />
                    <span className="text-sm font-bold text-zinc-100">
                      {alert.athleteName}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    {alert.date}
                  </span>
                </div>

                <p
                  className={`text-xs font-semibold ${
                    isHigh ? 'text-rose-300' : 'text-amber-300'
                  }`}
                >
                  {alert.title}
                </p>

                <p className="text-xs leading-relaxed text-zinc-300">
                  {alert.detail}
                </p>
              </div>

              <Link
                href={`/dashboard/athletes/${alert.athleteId}`}
                className="flex items-center justify-between rounded-lg bg-zinc-950/80 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-900"
              >
                Abrir Raio-X do Atleta
                <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
