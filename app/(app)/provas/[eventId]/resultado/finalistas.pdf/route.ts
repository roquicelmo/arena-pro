import { formatTime } from '../../../../../../src/lib/average';
import { isFinalRun } from '../../../../../../src/lib/final';
import { normalizeName } from '../../../../../../src/lib/text';
import { renderFinalistasResponse } from '../../../../../../src/server/pdf/renderSumula';
import { getLatestDrawWithFinal } from '../../../../../../src/server/services/draws';
import { getEvent } from '../../../../../../src/server/services/events';
import { getCurrentUser } from '../../../../../../src/server/session';

export const runtime = 'nodejs';

const json = (status: number, message: string) => Response.json({ message }, { status });

/** PDF dos finalistas (ordem de entrada da final); mesmas regras de acesso da prova. */
export async function GET(_request: Request, { params }: { params: Promise<{ eventId: string }> }) {
  const user = await getCurrentUser();
  if (!user) return json(401, 'É necessário estar autenticado.');
  const { eventId } = await params;
  const event = await getEvent(user, eventId);
  if (!event) return json(404, 'Prova não encontrada.');
  const draw = await getLatestDrawWithFinal(user, eventId);
  const finals = (draw?.runs ?? []).filter(isFinalRun).sort((a, b) => a.numero - b.numero);
  if (!draw?.final.closed || !finals.length) return json(404, 'A classificatória desta prova ainda não foi fechada.');
  const slug = normalizeName(event.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'prova';
  return renderFinalistasResponse(
    {
      title: event.name,
      details: [event.date, event.arena],
      cutLabel: draw.final.cutTime === null ? 'sem tempo de corte' : `corte ${formatTime(draw.final.cutTime)}`,
      rows: finals.map((run, i) => ({
        ordem: i + 1,
        numero: run.numero,
        cabeceiro: run.cabeceiro.nome,
        pezeiro: run.pezeiro.nome,
        media: formatTime(run.mediaClassificatoria),
      })),
    },
    `finalistas-${slug}.pdf`,
  );
}
