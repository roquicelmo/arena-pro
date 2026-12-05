'use client';

import { ResultsBoard, type FinalPreview } from '../../../../../src/components/results/ResultsBoard';
import { useConfirm } from '../../../../../src/components/ui';
import { formatTime } from '../../../../../src/lib/average';
import { useAction } from '../../../../../src/lib/useAction';
import { closeQualifyingAction, publishResultsAction, reopenQualifyingAction } from '../../../../../src/server/actions/results';
import type { FinalInfo } from '../../../../../src/server/services/draws';
import type { EventSummary } from '../../../../../src/types/events';
import type { Run } from '../../../../../src/types/roping';
import { useFreshServerData } from '../useFreshServerData';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function ResultsClient({ event, runs, published, final }: { event: EventSummary; runs: Run[]; published: boolean; final: FinalInfo }) {
  useFreshServerData();
  const confirm = useConfirm();
  const publish = useAction(() => publishResultsAction(event.id), { successMessage: 'Resultado publicado.', toastErrors: true });
  const close = useAction((cutTime: number | null) => closeQualifyingAction(event.id, cutTime), { successMessage: 'Classificatória fechada: a final está na pista.', toastErrors: true });
  const reopen = useAction(() => reopenQualifyingAction(event.id), { successMessage: 'Classificatória reaberta.', toastErrors: true });

  const onPublish = async () => {
    const ok = await confirm({
      title: 'Publicar o resultado?',
      description: 'A prova será finalizada: os tempos não poderão mais ser alterados e o sorteio não poderá ser refeito.',
      confirmLabel: 'Publicar resultado',
      cancelLabel: 'Ainda não',
    });
    if (ok) await publish.execute(undefined);
  };

  const onCloseQualifying = async (cutTime: number | null, preview: FinalPreview) => {
    const parts = [
      `${plural(preview.finalists, 'dupla vai', 'duplas vão')} à final${cutTime === null ? '' : ` (corte ${formatTime(cutTime)})`}`,
      preview.outOfCut ? `${plural(preview.outOfCut, 'fica', 'ficam')} fora do corte` : '',
      preview.noScore ? `${plural(preview.noScore, 'corrida sem tempo fica', 'corridas sem tempo ficam')} sem aproveitamento` : '',
    ].filter(Boolean);
    const ok = await confirm({
      title: 'Fechar a classificatória?',
      description: `${parts.join('; ')}. Os tempos da classificatória ficam travados até você reabrir.`,
      confirmLabel: 'Fechar e montar a final',
      cancelLabel: 'Ainda não',
    });
    if (ok) await close.execute(cutTime);
  };

  const onReopen = async () => {
    const ok = await confirm({
      title: 'Reabrir a classificatória?',
      description: 'As corridas da final serão apagadas e os tempos da classificatória voltam a ser editáveis.',
      confirmLabel: 'Reabrir',
      cancelLabel: 'Manter a final',
      tone: 'danger',
    });
    if (ok) await reopen.execute(undefined);
  };

  return (
    <ResultsBoard
      event={event} runs={runs} published={published} publishing={publish.pending} onPublish={() => void onPublish()}
      final={final}
      closing={close.pending} onCloseQualifying={(cut, preview) => void onCloseQualifying(cut, preview)}
      reopening={reopen.pending} onReopenQualifying={() => void onReopen()}
    />
  );
}
