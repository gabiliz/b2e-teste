import { expect, test as setup } from '@playwright/test'

export const ADMIN_STATE = 'e2e/.auth/admin.json'

/** Signs in once and saves the session cookie, so tests do not hit the login rate limit. */
setup('sign in as admin', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Usuário').fill('admin')
  await page.getByLabel('Senha', { exact: true }).fill('Admin@123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Produtos' })).toBeVisible()
  await page.context().storageState({ path: ADMIN_STATE })
})
