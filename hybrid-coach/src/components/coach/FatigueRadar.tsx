'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { FatigueAlert } from '@/lib/analytics/fatigueRadar';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';

const DISMISSED_STORAGE_KEY = 'hc_fatigue_radar_dismissed';
const COLLAPSED_STORAGE_KEY = 'hc_fatigue_radar_collapsed';

function getAlertDismissKey(alert: FatigueAlert): string {
  return `${alert.id}:${alert.date}`;
}

export default function FatigueRadar({ alerts }: { alerts: FatigueAlert[] }) {
  const [collapsed, setCollapsed] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);

  useEffect(() => {
    try {
      const savedCollapsed = localStorage.getItem(COLLAPSED_STORAGE_KEY);
      if (savedCollapsed === '1') setCollapsed(true);

      const savedDismissed = localStorage.getItem(DISMISSED_STORAGE_KEY);
      if (savedDismissed) {
        const parsed = JSON.parse(savedDismissed);
        if (Array.isArray(parsed)) setDismissedKeys(parsed);
      }
    } catch {
      // Ignorado se localStorage não estiver disponível
    }
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignorado
      }
      return next;
    });
  }

  function dismissAlert(alert: FatigueAlert) {
    const key = getAlertDismissKey(alert);
    setDismissedKeys((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try {
        localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignorado
      }
      return next;
    });
  }

  function dismissAll() {
    const allKeys = visibleAlerts.map(getAlertDismissKey);
    setDismissedKeys((prev) => {
      const next = Array.from(new Set([...prev, ...allKeys]));
      try {
        localStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignorado
      }
      return next;
    });
  }

  const visibleAlerts = alerts.filter(
    (a) => !dismissedKeys.includes(getAlertDismissKey(a))
  );

  if (visibleAlerts.length === 0) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            <strong className="font-semibold text-emerald-200">
              Radar de Fadiga e Dor:
            </strong>{' '}
            Sem avisos ativos nos últimos registos dos teus atletas.
          </span>
        </div>
      </section>
    );
  }

  const highCount = visibleAlerts.filter((a) => a.severity === 'high').length;

  return (
    <section className="space-y-3 rounded-2xl border border-rose-500/25 bg-zinc-900 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex min-w-0 items-center gap-2 text-left"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <h2 className="truncate text-sm font-semibold text-zinc-100">
            Radar de Fadiga & Sinais de Dor ({visibleAlerts.length})
          </h2>
          {highCount > 0 && (
            <span className="shrink-0 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
              {highCount} crítico{highCount > 1 ? 's' : ''}
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {!collapsed && visibleAlerts.length > 1 && (
            <button
              type="button"
              onClick={dismissAll}
              title="Remover todos os avisos visíveis"
              className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
              Limpar todos
            </button>
          )}

          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Expandir radar' : 'Reduzir radar'}
            className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-white"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Expandir
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Reduzir
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleAlerts.map((alert) => {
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
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isHigh ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                      <span className="truncate text-sm font-bold text-zinc-100">
                        {alert.athleteName}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] text-zinc-400">
                        {alert.date}
                      </span>
                      <button
                        type="button"
                        onClick={() => dismissAlert(alert)}
                        title="Remover aviso"
                        aria-label={`Remover aviso de ${alert.athleteName}`}
                        className="rounded-md p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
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
      )}
    </section>
  );
}
