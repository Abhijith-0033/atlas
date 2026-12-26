import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Fails on serious or critical accessibility problems on the main screens (local-only mode, no backend needed).
for (const page of ['dashboard', 'tasks', 'notes', 'habits', 'calendar', 'settings']) {
  test(`no serious accessibility violations on ${page}`, async ({ page: p }) => {
    await p.goto(`/#${page}`)
    await p.waitForLoadState('networkidle')
    const { violations } = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(
      violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      JSON.stringify(violations.map((v) => v.id)),
    ).toEqual([])
  })
}
