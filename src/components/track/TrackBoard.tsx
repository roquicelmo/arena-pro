'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { Crosshair, Download, Eraser } from 'lucide-react';
import type { Run } from '../../types/roping';
import { currentRunId, trackStats } from '../../lib/currentRun';
import { normalizeName } from '../../lib/text';
import { Button, Input, Select, StatTile, toast } from '../ui';
import { TrackHeader, TrackRow } from './TrackRow';
import { downloadTrackWorkbook } from '../../lib/trackExport';
import { trackTimesWidth } from './trackGrid';
import { formatTime } from '../../lib/average';
import { isFinalRun } from '../../lib/final';

type Bull = 1 | 2 | 3;

interface Props {
  runs: Run[];
  locked?: boolean;
  onUpdateTime: (runId: string, bull: Bull, value: string, isNt?: boolean) => void;
  onClearAllTimes: () => void;
}

/** Pista (spec 6.6): estatísticas, corrida atual, busca/bateria e lançamento por teclado. */
export function TrackBoard({ runs, locked = false, onUpdateTime, onClearAllTimes }: Props) {
  const [search, setSearch] = useState('');
  const [battery, setBattery] = useState('');
  const [exporting, setExporting] = useState(false);
  const onExport = async () => {
    setExporting(true);
    try {
      await downloadTrackWorkbook(runs);
    } catch {
      toast.error('Não foi possível gerar a planilha. Tente de novo.');
    } finally {
      setExporting(false);
    }
  };
  const current = useMemo(() => currentRunId(runs), [runs]);
  const closed = useMemo(() => runs.some(isFinalRun), [runs]);
  const finalBattery = useMemo(() => runs.find(isFinalRun)?.bateria, [runs]);
  const batteryName = (b: number) => (b === finalBattery ? 'Final' : `Bateria ${b}`);
  const stats = useMemo(() => trackStats(runs), [runs]);
  const batteries = useMemo(() => [...new Set(runs.map((r) => r.bateria))].sort((a, b) => a - b), [runs]);
  const visible = useMemo(() => {
    const q = normalizeName(search.replace('#', ''));
    return runs.filter((r) => (!battery || String(r.bateria) === battery)
      && (!q || String(r.numero) === q || normalizeName(`${r.cabeceiro.nome} ${r.pezeiro.nome}`).includes(q)));
  }, [runs, search, battery]);
  const maxBulls = useMemo(() => Math.max(1, ...runs.map((r) => r.bois)), [runs]);
  const grouped = useMemo(() => {
    const map = new Map<number, Run[]>();
    for (const r of visible) map.set(r.bateria, [...(map.get(r.bateria) ?? []), r]);
    return [...map.entries()];
  }, [visible]);

  const goToCurrent = () => {
    const run = runs.find((r) => r.id === current);
    if (!run) return;
    setSearch('');
    setBattery('');
    requestAnimationFrame(() => {
      const row = document.getElementById(`corrida-${run.numero}`);
      row?.scrollIntoView({ block: 'center' });
      row?.querySelector<HTMLInputElement>('input[data-time-cell]')?.focus();
    });
  };

  return (
    <div className="grid gap-4">
      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Estatísticas da pista">
        <StatTile label={stats.final ? 'Final concluídas' : 'Concluídas'} value={stats.completed} hint={`de ${stats.total} corridas`} />
        <StatTile label="NT" value={stats.nt} hint="Eliminadas" />
        <StatTile label="Restantes" value={stats.remaining} hint="Sem tempo completo" />
        <StatTile label={stats.final ? 'Melhor tempo da final' : 'Melhor média'} value={stats.best === null ? '—' : formatTime(stats.best)} hint="Menor é melhor" />
      </section>

      <div className="flex flex-col gap-3 rounded-ui border border-line bg-surface p-3 md:flex-row md:items-end">
        <div className="md:w-72"><Input label="Buscar corrida" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nº ou nome do laçador" /></div>
        <div className="md:w-44">
          <Select label="Bateria" value={battery} onChange={(e) => setBattery(e.target.value)}>
            <option value="">Todas</option>
            {batteries.map((b) => <option key={b} value={b}>{batteryName(b)}</option>)}
          </Select>
        </div>
        <div className="flex flex-wrap gap-2 md:ml-auto">
          <Button disabled={!current} onClick={goToCurrent}><Crosshair className="h-4 w-4" aria-hidden="true" /> Ir para a corrida atual</Button>
          <Button variant="secondary" disabled={exporting} onClick={() => void onExport()}><Download className="h-4 w-4" aria-hidden="true" /> {exporting ? 'Gerando…' : 'Excel'}</Button>
          <Button variant="ghost" disabled={locked} onClick={onClearAllTimes}><Eraser className="h-4 w-4" aria-hidden="true" /> Limpar tempos</Button>
        </div>
      </div>
      {closed && !locked && <p role="status" className="rounded-ui bg-highlight px-3 py-2 text-sm font-semibold text-ink-strong">Classificatória fechada: lance os tempos da final na aba Final. Para corrigir a classificatória, reabra-a na aba Resultado.</p>}
      {locked && <p role="status" className="rounded-ui bg-success-soft px-3 py-2 text-sm font-semibold text-success">Resultado publicado: os tempos estão bloqueados.</p>}
      <p className="text-xs text-ink-muted">Teclado: <kbd>Enter</kbd> avança para o próximo tempo · <kbd>N</kbd> marca NT · <kbd>Esc</kbd> desfaz a edição do campo.</p>

      {grouped.map(([b, items]) => {
        const crosses = [...new Set(items.map((r) => r.cruzamento))];
        return (
          <section key={b} className="min-w-0 overflow-hidden rounded-ui border border-line bg-surface" aria-label={batteryName(b)}
            style={{ '--track-times': trackTimesWidth(maxBulls) } as CSSProperties}>
            <h2 className="bg-nav px-3 py-2 font-display text-base font-bold uppercase tracking-wide text-ink-strong">
              {b === finalBattery ? 'Final · 1 boi, da menor para a maior média' : `Bateria ${b}${crosses.length === 1 ? ` · ${crosses[0]}` : ''}`}
            </h2>
            <TrackHeader maxBulls={maxBulls} final={b === finalBattery} />
            <ol className="divide-y divide-line">
              {items.map((run) => <TrackRow key={run.id} run={run} current={run.id === current} disabled={locked || (closed && !isFinalRun(run))} maxBulls={maxBulls} onUpdateTime={onUpdateTime} />)}
            </ol>
          </section>
        );
      })}
      {!grouped.length && <p className="rounded-ui border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-muted">Nenhuma corrida encontrada.</p>}
    </div>
  );
}
