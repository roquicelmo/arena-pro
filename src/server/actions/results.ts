'use server';

import { z } from 'zod';
import { closeQualifying, reopenQualifying } from '../services/commands/final';
import { publishResults } from '../services/commands/results';
import { runAction } from './runAction';

export async function publishResultsAction(eventId: string) {
  return runAction(
    { schema: z.object({ eventId: z.string().min(1) }), input: { eventId }, revalidate: [{ path: `/provas/${eventId}`, type: 'layout' }, '/provas', '/'] },
    async (user, data) => {
      await publishResults(user, data.eventId);
      return null;
    },
  );
}

const eventRevalidate = (eventId: string) => [{ path: `/provas/${eventId}`, type: 'layout' as const }];

export async function closeQualifyingAction(eventId: string, cutTime: number | null) {
  return runAction(
    {
      schema: z.object({ eventId: z.string().min(1), cutTime: z.number().positive().max(999.99).nullable() }),
      input: { eventId, cutTime },
      revalidate: eventRevalidate(eventId),
    },
    (user, data) => closeQualifying(user, data.eventId, data.cutTime),
  );
}

export async function reopenQualifyingAction(eventId: string) {
  return runAction(
    { schema: z.object({ eventId: z.string().min(1) }), input: { eventId }, revalidate: eventRevalidate(eventId) },
    (user, data) => reopenQualifying(user, data.eventId),
  );
}
