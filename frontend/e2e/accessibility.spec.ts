import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

/** WCAG 2.1 levels A and AA, the usual legal and contractual target. */
async function expectNoViolations(page: Page) {
  // Measure the final state: during a fade-in the contrast is still rising.
  // Infinite ones (spinners) never finish, and cancelled ones reject: neither changes what is measured.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((animation) => animation.finished),
    ),
  )
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  // Readable failure: rule, impact and the offending elements.
  const report = violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`)
  expect(report).toEqual([])
}

test.describe('accessibility (axe, WCAG 2.1 AA)', () => {
  test('product list', async ({ page }) => {
    await page.goto('/produtos')
    await expect(page.getByRole('row').nth(1)).toBeVisible()
    await expectNoViolations(page)
  })

  test('create page', async ({ page }) => {
    await page.goto('/produtos/novo')
    await expect(page.getByRole('heading', { name: 'Novo produto' })).toBeVisible()
    await page.getByRole('button', { name: 'Salvar' }).click() // validation messages included
    await expect(page.getByText('Informe o nome do produto.')).toBeVisible()
    await expectNoViolations(page)
  })

  test('edit and delete modals', async ({ page }) => {
    await page.goto('/produtos')
    const firstRow = page.getByRole('row').nth(1)
    await firstRow.getByRole('cell').first().click()
    await expect(page.getByRole('dialog', { name: 'Editar produto' })).toBeVisible()
    await expectNoViolations(page)

    await page.keyboard.press('Escape')
    await firstRow.getByRole('button', { name: /^Excluir / }).click()
    await expect(page.getByRole('dialog', { name: 'Excluir produto' })).toBeVisible()
    await expectNoViolations(page)
  })
})

test.describe('accessibility of the login page', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('login', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expectNoViolations(page)
  })
})
