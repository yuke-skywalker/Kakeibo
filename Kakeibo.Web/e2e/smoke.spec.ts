import { test, expect } from '@playwright/test'

/**
 * End-to-end smoke test:
 *   1. Visit /register
 *   2. Create a brand new account (unique email per run)
 *   3. Land on the Dashboard
 *   4. Sign out and sign back in
 *
 * Runs against the docker compose stack at http://localhost:5173.
 * Keep it fast (< 15 s) so it's cheap to run on every PR.
 */
test('register, sign in, see the dashboard, sign out', async ({ page }) => {
  const email = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`
  const password = 'password123'

  await page.goto('/register')
  await expect(page.getByRole('heading', { name: /Create your Kakeibo account/i })).toBeVisible()

  await page.getByLabel('First name').fill('End')
  await page.getByLabel('Last name').fill('ToEnd')
  await page.getByLabel('Email').fill(email)
  await page.locator('input[type="password"]').first().fill(password)
  await page.getByRole('button', { name: /Create account/i }).click()

  // Lands on the Dashboard — look for the sidebar brand plus the page heading.
  await expect(page.getByRole('heading', { name: /Dashboard/i })).toBeVisible()
  await expect(page.getByText(/End ToEnd/i)).toBeVisible()

  // Sign out via the avatar menu.
  await page.getByRole('button', { name: /Account menu/i }).click()
  await page.getByRole('menuitem', { name: /Sign out/i }).click()

  await expect(page).toHaveURL(/\/login$/)

  // Sign back in with the same credentials.
  await page.getByLabel('Email').fill(email)
  await page.locator('input[type="password"]').first().fill(password)
  await page.getByRole('button', { name: /Sign in/i }).click()
  await expect(page.getByRole('heading', { name: /Dashboard/i })).toBeVisible()
})
