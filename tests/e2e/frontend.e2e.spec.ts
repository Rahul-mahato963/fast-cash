import { test, expect } from '@playwright/test'

test.describe('Frontend', () => {
  test('redirects signed-out visitors from the root to login', async ({ page }) => {
    await page.goto('/')

    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Login to Fast Cash' })).toBeVisible()
  })
})
