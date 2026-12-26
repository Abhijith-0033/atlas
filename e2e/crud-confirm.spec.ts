import { expect, test } from '@playwright/test'

// Runs in local-only mode (no Supabase env), so it needs no backend.
test('task CRUD always asks before editing or deleting', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Tasks' }).click()

  await page.getByRole('button', { name: 'New task' }).click()
  await page.getByLabel('Title').fill('Pay electricity bill')
  await page.getByRole('button', { name: 'Add task' }).click()
  await expect(page.getByText('Pay electricity bill')).toBeVisible()

  // Edit: a warning appears and Cancel changes nothing.
  await page.getByRole('button', { name: 'Edit' }).first().click()
  await page.getByLabel('Title').fill('Pay water bill')
  await page.getByRole('button', { name: 'Review and save' }).click()
  const edit = page.getByRole('alertdialog')
  await expect(edit).toContainText('Save changes to this task?')
  await edit.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByText('Pay electricity bill')).toBeVisible()

  // Delete: warning, cancel keeps it, confirm moves it to Trash.
  await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
  await expect(page.getByRole('alertdialog')).toContainText('Delete this task?')
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByText('Pay electricity bill')).toBeVisible()
  await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Pay electricity bill')).toHaveCount(0)
  await page.getByRole('button', { name: 'Trash' }).click()
  await expect(page.getByText('Pay electricity bill')).toBeVisible()
})
