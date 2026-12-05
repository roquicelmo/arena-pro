import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isFinalRun } from '../../../../../src/lib/final';
import { getLatestDraw } from '../../../../../src/server/services/draws';
import { loadEvent } from '../loadEvent';
import { NoDrawState } from '../NoDrawState';
import { TrackClient } from '../pista/TrackClient';

/** Lançamento dos tempos da final: só as corridas da final, na ordem de entrada. */
export default async function EventFinalPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { user, event } = await loadEvent(eventId);
  const draw = await getLatestDraw(user, event.id);
  if (!draw) notFound();
  if (!draw.runs.length) return <NoDrawState eventId={event.id} />;
  const finals = draw.runs.filter(isFinalRun);
  if (!finals.length) {
    return (
      <div className="rounded-ui border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-muted">
        A final ainda não foi montada. Quando a classificatória terminar, feche-a na aba{' '}
        <Link href={`/provas/${event.id}/resultado`} className="font-semibold text-ink-strong underline">Resultado</Link>.
      </div>
    );
  }
  return <TrackClient key={finals[0].id} runs={finals} locked={event.status === 'FINALIZADA'} />;
}
