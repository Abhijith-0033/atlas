import { expect, test } from '@playwright/test'

test('command palette opens with Ctrl+K, creates a task and navigates', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Control+K')
  const box = page.getByRole('combobox', { name: 'Search or run a command' })
  await expect(box).toBeFocused()
  await box.fill('task: Renew passport')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible()
  await expect(page.getByText('Renew passport')).toBeVisible()
})

test('g then h goes home, and ? shows the shortcut list', async ({ page }) => {
  await page.goto('/#tasks')
  await page.keyboard.press('g')
  await page.keyboard.press('h')
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
  await page.keyboard.press('?')
  await expect(page.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeVisible()
})
