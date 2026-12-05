import { notFound } from 'next/navigation';
import { getLatestDrawWithFinal } from '../../../../../src/server/services/draws';
import { loadEvent } from '../loadEvent';
import { NoDrawState } from '../NoDrawState';
import { ResultsClient } from './ResultsClient';

export default async function EventResultsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { user, event } = await loadEvent(eventId);
  const draw = await getLatestDrawWithFinal(user, event.id);
  if (!draw) notFound();
  if (!draw.runs.length) return <NoDrawState eventId={event.id} />;
  return <ResultsClient event={event} runs={draw.runs} published={event.status === 'FINALIZADA'} final={draw.final} />;
}
