import { expect, test } from '@playwright/test'

/** Main flow from the specification, with a unique name so it does not depend on existing data. */
test('creates, edits and deletes a product', async ({ page }) => {
  const name = `Produto E2E ${Date.now()}`

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible()

  // Create page
  await page.getByRole('button', { name: 'Novo produto' }).first().click()
  await expect(page).toHaveURL(/\/produtos\/novo$/)
  await expect(page.getByRole('heading', { name: 'Novo produto' })).toBeVisible()
  await page.getByLabel('Nome').fill(name)
  await page.getByLabel('Valor').pressSequentially('4990') // becomes 49,90
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Produto cadastrado')).toBeVisible()
  await expect(page).toHaveURL(/\/produtos(\?|$)/)

  // The list reloads by itself and the search finds the new product
  await page.getByRole('searchbox', { name: 'Buscar produto por nome' }).fill(name)
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('49,90')

  // Clicking the row opens the edit modal already filled in
  await row.getByText(name).click()
  const modal = page.getByRole('dialog')
  await expect(modal.getByLabel('Nome')).toHaveValue(name)
  await modal.getByLabel('Nome').fill(`${name} editado`)
  await modal.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Produto atualizado')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(`${name} editado`) })).toBeVisible()

  await page.getByRole('button', { name: `Excluir ${name} editado` }).click()
  await expect(page.getByText('Realmente deseja excluir este produto?')).toBeVisible()
  await page.getByRole('button', { name: 'Sim', exact: true }).click()
  await expect(page.getByText('Produto excluído')).toBeVisible()
  await expect(page.getByText('Nenhum produto encontrado')).toBeVisible()
})

test('does not create a product with a zero price', async ({ page }) => {
  await page.goto('/produtos')

  await page.getByRole('button', { name: 'Novo produto' }).first().click()
  await page.getByLabel('Nome').fill('Produto sem valor')
  await page.getByLabel('Valor').pressSequentially('0')
  await page.getByRole('button', { name: 'Salvar' }).click()

  await expect(page.getByText('O valor deve ser maior que zero.')).toBeVisible()
  await expect(page).toHaveURL(/\/produtos\/novo$/) // still on the page: nothing was sent
})

test.describe('session', () => {
  test.use({ storageState: { cookies: [], origins: [] } }) // starts signed out

  test('keeps the session in an httpOnly cookie across reloads until sign out', async ({ page, context }) => {
    await page.goto('/login')
    await page.getByLabel('Usuário').fill('admin')
    await page.getByLabel('Senha', { exact: true }).fill('Admin@123')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible()

    const cookie = (await context.cookies()).find((c) => c.name === 'b2e_session')
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.sameSite).toBe('Strict')
    expect(await page.evaluate(() => document.cookie)).not.toContain('b2e_session')
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/eyJ/) // no JWT in storage

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible()

    await page.getByRole('button', { name: 'Sair' }).click()
    await expect(page).toHaveURL(/\/login/)
    await page.goto('/produtos')
    await expect(page).toHaveURL(/\/login/)
  })
})
