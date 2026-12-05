import { expect, test, type Page } from '@playwright/test';
import { TEST_EVENTS } from './fixtures/users';
import { loginAs } from './helpers/auth';

const timeInputs = (page: Page, run: string) => page.getByRole('textbox', { name: new RegExp(`^Tempo boi \\d da corrida ${run}$`) });

async function fillRun(page: Page, run: string, value: string) {
  const inputs = timeInputs(page, run);
  const count = await inputs.count();
  for (let i = 0; i < count; i++) {
    const saved = page.waitForResponse((r) => r.url().includes('/times') && r.request().method() === 'PATCH' && r.ok());
    await inputs.nth(i).fill(value);
    await inputs.nth(i).press('Tab');
    await saved;
  }
}

async function clearTimes(page: Page) {
  await page.getByRole('button', { name: 'Limpar Tempos' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Limpar tempos' }).click();
  await expect(page.getByText('Tempos limpos.')).toBeVisible();
}

test('fechar a classificatória monta a final, com tempo para bater e PDF dos finalistas', async ({ page }) => {
  test.setTimeout(90_000);
  await loginAs(page, 'userA');
  await page.goto('/provas');
  await page.getByRole('article').filter({ hasText: TEST_EVENTS.userA }).getByRole('link', { name: 'Detalhes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: TEST_EVENTS.userA })).toBeVisible();
  const base = new URL(page.url()).pathname;

  await page.goto(`${base}/sorteio`);
  await expect(page.getByRole('button', { name: /^(Gerar|Refazer) sorteio$/ })).toBeVisible();
  const generate = page.getByRole('button', { name: 'Gerar sorteio' });
  if (await generate.isVisible()) {
    await generate.click();
    await expect(page.getByRole('heading', { name: /Sorteio atual/ })).toBeVisible();
  }

  // Classificatória: corrida 1 com média 10, corrida 2 com média 8; o resto sem tempo.
  await page.goto(`${base}/pista`);
  await expect(page.getByRole('textbox', { name: /^Tempo boi 1 da corrida 1$/ })).toBeVisible();
  await clearTimes(page);
  await fillRun(page, '1', '10');
  await fillRun(page, '2', '8');

  await page.goto(`${base}/resultado`);
  const panel = page.getByRole('region', { name: 'Fechar classificatória' });
  await expect(panel).toContainText('2 vão à final');
  await panel.getByRole('button', { name: 'Fechar classificatória' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Fechar e montar a final' }).click();
  const final = page.getByRole('region', { name: 'Final' });
  await expect(final).toBeVisible();
  // Da pior para a melhor média: quem fez 10 corre primeiro.
  await expect(final.locator('tbody tr').first()).toContainText('10,00');
  await expect(final.locator('tbody tr').nth(1)).toContainText('8,00');
  const firstFinal = (await final.locator('tbody tr').first().locator('td').nth(2).innerText()).trim();

  const pdf = await page.request.get((await page.getByRole('link', { name: 'PDF dos finalistas' }).getAttribute('href'))!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');

  // Pista: a classificatória trava e a final recebe o tempo (1 boi).
  await page.goto(`${base}/pista`);
  await expect(page.getByRole('region', { name: 'Final' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Tempo boi 1 da corrida 1$/ })).toBeDisabled();
  await fillRun(page, firstFinal, '7');

  // Locução: líder com (10 + 7) ÷ 2 = 8,5; a próxima (média 8) precisa de 2 × 8,5 − 8 = 9.
  await page.goto(`${base}/locucao`);
  await expect(page.getByRole('region', { name: 'Corrida atual' })).toContainText('Tempo para bater');
  await expect(page.getByRole('region', { name: 'Corrida atual' })).toContainText('9,00');
  await expect(page.getByRole('region', { name: 'Andamento' })).toContainText('8,50');

  // Limpa a final, reabre a classificatória e apaga os tempos, para os outros testes.
  await page.goto(`${base}/pista`);
  await clearTimes(page);
  await page.goto(`${base}/resultado`);
  await page.getByRole('button', { name: 'Reabrir classificatória' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reabrir' }).click();
  await expect(page.getByRole('region', { name: 'Fechar classificatória' })).toBeVisible();
  await page.goto(`${base}/pista`);
  await clearTimes(page);
});
