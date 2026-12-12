'use client';

import { useMemo, useState } from 'react';
import { calculatePlatesPerSide } from '@/lib/calculators/hybridMath';
import { Minus, Plus, X } from 'lucide-react';

export default function PlateLoaderModal({
  initialWeight,
  label,
  onClose,
}: {
  initialWeight: number;
  label?: string;
  onClose: () => void;
}) {
  const [barWeight, setBarWeight] = useState<20 | 15>(20);
  const [targetWeight, setTargetWeight] = useState<number>(
    Math.max(20, initialWeight)
  );

  const load = useMemo(
    () => calculatePlatesPerSide(targetWeight, barWeight),
    [targetWeight, barWeight]
  );

  function adjustWeight(delta: number) {
    setTargetWeight((prev) => Math.max(barWeight, Number((prev + delta).toFixed(2))));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="max-h-[90dvh] w-full max-w-md space-y-5 overflow-y-auto rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl sm:p-6">
        {/* Topo */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Calculadora de Anilhas
            </span>
            <h3 className="text-base font-bold text-zinc-100">
              {label || 'Carregamento da Barra'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Seletor de Barra (20 kg vs 15 kg) */}
        <div className="grid grid-cols-2 gap-2">
          {([20, 15] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => {
                setBarWeight(w);
                if (targetWeight < w) setTargetWeight(w);
              }}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                barWeight === w
                  ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Barra {w} kg
            </button>
          ))}
        </div>

        {/* Controlo de Carga Alvo */}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
          <button
            type="button"
            onClick={() => adjustWeight(-2.5)}
            className="rounded-xl border border-zinc-700 bg-zinc-950 p-2.5 text-zinc-200 hover:border-amber-500"
          >
            <Minus className="h-4 w-4" />
          </button>

          <div className="text-center">
            <div className="flex items-baseline justify-center gap-1">
              <input
                type="number"
                step="2.5"
                min={barWeight}
                value={targetWeight}
                onChange={(e) => setTargetWeight(Number(e.target.value) || barWeight)}
                className="w-32 bg-transparent text-center text-3xl font-black text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <span className="text-sm font-semibold text-zinc-400">kg</span>
            </div>
            {load.achievedWeight !== targetWeight && (
              <p className="text-[11px] text-amber-400">
                Mais próximo possível: {load.achievedWeight} kg
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => adjustWeight(2.5)}
            className="rounded-xl border border-zinc-700 bg-zinc-950 p-2.5 text-zinc-200 hover:border-amber-500"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Visualização Gráfica de Um Lado da Barra */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Anilhas em CADA lado da barra
          </p>

          <div className="flex h-28 items-center justify-center overflow-x-auto px-2">
            {/* Eixo interno da barra */}
            <div className="h-3 w-12 shrink-0 rounded-l-sm bg-zinc-400" />
            {/* Colarinho da barra */}
            <div className="h-7 w-2.5 shrink-0 rounded-sm bg-zinc-300" />

            {/* Anilhas empilhadas */}
            <div className="flex items-center gap-1 px-0.5">
              {load.platesPerSide.length === 0 ? (
                <span className="px-3 text-xs text-zinc-500">
                  Só barra ({barWeight} kg)
                </span>
              ) : (
                load.platesPerSide.map((plate, idx) => (
                  <div
                    key={`${plate.weight}-${idx}`}
                    className={`flex w-7 shrink-0 items-center justify-center rounded-md border text-[10px] font-black shadow-md ${plate.colorClass} ${plate.heightClass} ${plate.textClass}`}
                  >
                    <span className="-rotate-90 whitespace-nowrap">
                      {plate.weight}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Ponta da manga */}
            <div className="h-3.5 w-10 shrink-0 rounded-r-sm bg-zinc-500" />
          </div>
        </div>

        {/* Resumo em Texto por Lado */}
        {load.countsPerSide.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {load.countsPerSide.map((item) => (
              <span
                key={item.weight}
                className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-200"
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full border ${item.colorClass}`}
                />
                {item.count} × {item.weight} kg
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
