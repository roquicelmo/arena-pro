'use client';

import { useMemo, useState } from 'react';
import { FileDown, Flag, Lock, Printer, RotateCcw, Trophy } from 'lucide-react';
import type { EventSummary } from '../../types/events';
import type { Run } from '../../types/roping';
import { rankRuns } from '../../lib/ranking';
import { isFinalRun, parseCutTime, rankFinal, selectFinalists } from '../../lib/final';
import { Badge, Button, Input, cn } from '../ui';
import { formatTime as fmt } from '../../lib/average';

export interface FinalPreview {
  finalists: number;
  outOfCut: number;
  noScore: number;
}

interface Props {
  event: EventSummary;
  runs: Run[];
  published: boolean;
  publishing: boolean;
  onPublish: () => void;
  final: { closed: boolean; cutTime: number | null };
  closing?: boolean;
  onCloseQualifying?: (cutTime: number | null, preview: FinalPreview) => void;
  reopening?: boolean;
  onReopenQualifying?: () => void;
}

const pair = (r: Run) => `${r.cabeceiro.nome} × ${r.pezeiro.nome}`;
const hasFinalTime = (r: Run) => Boolean(r.isNt || r.times.boi1 || r.times.boi1Nt);

/** Resultado: classificatória, fechamento, final (pódio pelo resultado) e publicação. */
export function ResultsBoard({ event, runs, published, publishing, onPublish, final, closing = false, onCloseQualifying, reopening = false, onReopenQualifying }: Props) {
  const qualifying = useMemo(() => runs.filter((r) => !isFinalRun(r)), [runs]);
  const finals = useMemo(() => runs.filter(isFinalRun), [runs]);
  const { ranked, eliminated, pending } = rankRuns(qualifying);
  const finalRank = rankFinal(finals);
  const inFinal = new Set(finals.map((r) => r.classificatoriaId));
  const closed = final.closed && finals.length > 0;
  const blocking = closed ? finalRank.pending.length : pending.length;
  const podium = closed
    ? finalRank.ranked.slice(0, 3).map(({ run, position }) => ({ run, position, value: run.resultadoFinal, detail: `Média ${fmt(run.mediaClassificatoria)} · final ${fmt(run.mediaFinal)}` }))
    : ranked.slice(0, 3).map((run, i) => ({ run, position: i + 1, value: run.mediaFinal, detail: `Corrida ${run.numero} · total ${fmt(run.totalTime)}` }));

  return (
    <div className="grid gap-4">
      <div className="print-header hidden print:block">
        <p className="font-display text-sm font-bold uppercase tracking-widest">Resultado final</p>
        <h1 className="font-display text-2xl font-bold uppercase">{event.name}</h1>
        <p className="text-sm">{event.date} · {event.arena}</p>
      </div>

      <div className="no-print flex flex-col gap-3 rounded-ui border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {published ? <Badge tone="success">Resultado publicado</Badge> : <Badge>Não publicado</Badge>}
          {closed && <Badge>Final</Badge>}
          <span className="text-sm text-ink-muted">
            {closed
              ? `${finalRank.ranked.length} com resultado · ${finalRank.eliminated.length} NT · ${finalRank.pending.length} aguardando`
              : `${ranked.length} classificadas · ${eliminated.length} NT · ${pending.length} incompletas`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!published && blocking > 0 && (
            <span className="flex items-center gap-1 text-sm text-ink-muted"><Lock className="h-4 w-4" aria-hidden="true" />
              {closed ? `Faltam ${blocking} corridas da final para publicar.` : `Finalize ou marque NT nas ${blocking} corridas incompletas para publicar.`}
            </span>
          )}
          <Button variant="secondary" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" /> Imprimir</Button>
          {closed && (
            <a href={`/provas/${event.id}/resultado/finalistas.pdf`} className="inline-flex h-10 items-center gap-2 rounded-ui border border-line bg-surface px-4 font-display text-[0.95rem] font-semibold uppercase tracking-wide text-ink-strong hover:bg-nav focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
              <FileDown className="h-4 w-4" aria-hidden="true" /> PDF dos finalistas
            </a>
          )}
          {closed && !published && onReopenQualifying && (
            <Button variant="ghost" loading={reopening} disabled={finals.some(hasFinalTime)} onClick={onReopenQualifying}
              title={finals.some(hasFinalTime) ? 'Já há tempos na final' : undefined}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reabrir classificatória
            </Button>
          )}
          {!published && <Button loading={publishing} disabled={blocking > 0} onClick={onPublish}>Publicar resultado</Button>}
        </div>
      </div>

      {!closed && !published && onCloseQualifying && (
        <CloseQualifyingPanel qualifying={qualifying} closing={closing} onClose={onCloseQualifying} />
      )}

      {podium.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-3" aria-label="Pódio">
          {podium.map(({ run, position, value, detail }, i) => (
            <div key={run.id} className={cn('rounded-ui border p-4', i === 0 ? 'border-ink-strong bg-highlight' : 'border-line bg-surface')}>
              <p className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-widest text-accent-ink"><Trophy className="h-4 w-4" aria-hidden="true" /> {position}º lugar</p>
              <p className="mt-1 truncate font-semibold text-ink-strong">{pair(run)}</p>
              <p className="font-display text-3xl font-bold tabular-nums text-ink-strong">{fmt(value)}</p>
              <p className="text-xs text-ink-muted">{detail}</p>
            </div>
          ))}
        </section>
      )}

      {closed && (
        <section className="min-w-0 overflow-hidden rounded-ui border border-line bg-surface" aria-label="Final">
          <h2 className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-2">
            <span className="font-display text-lg font-bold uppercase text-ink-strong">Final</span>
            <span className="text-xs text-ink-muted">Resultado = (média da classificatória + tempo da final) ÷ 2 · {final.cutTime === null ? 'sem tempo de corte' : `corte ${fmt(final.cutTime)}`}</span>
          </h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wider text-ink-muted">
              <tr><th className="px-4 py-2">Pos.</th><th className="py-2">Dupla</th><th className="hidden py-2 sm:table-cell">Corrida</th><th className="py-2 text-right">Média</th><th className="py-2 text-right">Final</th><th className="px-4 py-2 text-right">Resultado</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {finalRank.ranked.map(({ run, position }) => (
                <tr key={run.id}>
                  <td className="px-4 py-2 font-display text-lg font-bold text-ink-strong">{position}º</td>
                  <td className="max-w-0 truncate py-2 text-ink-strong">{pair(run)}</td>
                  <td className="hidden py-2 text-ink-muted sm:table-cell">{run.numero}</td>
                  <td className="py-2 text-right tabular-nums">{fmt(run.mediaClassificatoria)}</td>
                  <td className="py-2 text-right tabular-nums">{fmt(run.mediaFinal)}</td>
                  <td className="px-4 py-2 text-right font-display text-lg font-bold tabular-nums text-accent-ink">{fmt(run.resultadoFinal)}</td>
                </tr>
              ))}
              {[...finalRank.pending, ...finalRank.eliminated].map((run) => (
                <tr key={run.id} className="text-ink-muted">
                  <td className="px-4 py-2">—</td>
                  <td className="max-w-0 truncate py-2">{pair(run)}</td>
                  <td className="hidden py-2 sm:table-cell">{run.numero}</td>
                  <td className="py-2 text-right tabular-nums">{fmt(run.mediaClassificatoria)}</td>
                  <td className="py-2 text-right">{run.isNt ? 'NT' : 'Aguardando'}</td>
                  <td className="px-4 py-2 text-right">—</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="min-w-0 overflow-hidden rounded-ui border border-line bg-surface" aria-label="Classificação">
        <h2 className="border-b border-line px-4 py-2 font-display text-lg font-bold uppercase text-ink-strong">{closed ? 'Classificatória' : 'Classificação'}</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-ink-muted">
            <tr><th className="px-4 py-2">Pos.</th><th className="py-2">Dupla</th><th className="hidden py-2 sm:table-cell">Corrida</th><th className="py-2 text-right">Total</th><th className="px-4 py-2 text-right">Média</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {ranked.map((r, i) => (
              <tr key={r.id} className={closed && !inFinal.has(r.id) ? 'text-ink-muted' : undefined}>
                <td className="px-4 py-2 font-display text-lg font-bold text-ink-strong">{i + 1}º</td>
                <td className="max-w-0 truncate py-2 text-ink-strong">{pair(r)}{closed && !inFinal.has(r.id) && <span className="ml-2 text-xs font-normal text-ink-muted">fora do corte</span>}</td>
                <td className="hidden py-2 text-ink-muted sm:table-cell">{r.numero}</td>
                <td className="py-2 text-right tabular-nums">{fmt(r.totalTime)}</td>
                <td className="px-4 py-2 text-right font-display text-lg font-bold tabular-nums text-accent-ink">{fmt(r.mediaFinal)}</td>
              </tr>
            ))}
            {[...eliminated, ...pending].map((r) => (
              <tr key={r.id} className="text-ink-muted">
                <td className="px-4 py-2">—</td>
                <td className="max-w-0 truncate py-2">{pair(r)}</td>
                <td className="hidden py-2 sm:table-cell">{r.numero}</td>
                <td className="py-2 text-right">{r.isNt ? 'NT' : closed ? 'Sem aproveitamento' : 'Incompleta'}</td>
                <td className="px-4 py-2 text-right">—</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function CloseQualifyingPanel({ qualifying, closing, onClose }: { qualifying: Run[]; closing: boolean; onClose: (cutTime: number | null, preview: FinalPreview) => void }) {
  const [cut, setCut] = useState('');
  const cutTime = parseCutTime(cut);
  const invalid = Number.isNaN(cutTime);
  const preview = useMemo(() => {
    if (invalid) return null;
    const entries = qualifying.map((r) => ({ id: r.id, average: r.isNt ? null : r.mediaFinal ?? null }));
    const { finalists, outOfCut, noScore } = selectFinalists(entries, cutTime);
    return { finalists: finalists.length, outOfCut: outOfCut.length, noScore: noScore.length };
  }, [qualifying, cutTime, invalid]);

  return (
    <section className="no-print flex flex-col gap-3 rounded-ui border border-line bg-surface p-4 md:flex-row md:items-end" aria-label="Fechar classificatória">
      <div className="grid gap-1 md:flex-1">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase text-ink-strong"><Flag className="h-4 w-4" aria-hidden="true" /> Final</h2>
        <p className="text-sm text-ink-muted">
          Ao fechar a classificatória, as duplas com tempo vão à final (1 boi, da pior para a melhor média).
          {preview && ` ${preview.finalists} ${preview.finalists === 1 ? 'vai' : 'vão'} à final · ${preview.outOfCut} fora do corte · ${preview.noScore} sem aproveitamento.`}
        </p>
      </div>
      <div className="md:w-48">
        <Input label="Tempo de corte (opcional)" inputMode="decimal" placeholder="Ex.: 10,50" value={cut} onChange={(e) => setCut(e.target.value)}
          error={invalid ? 'Digite um tempo válido, como 10,50.' : undefined} />
      </div>
      <Button loading={closing} disabled={invalid || !preview?.finalists} onClick={() => preview && onClose(cutTime, preview)}>Fechar classificatória</Button>
    </section>
  );
}
