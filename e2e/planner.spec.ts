import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const addShelfUnit = (page: Page) => page.getByRole('button', { name: 'Open shelf unit' }).click()

const bottomPanelRow = (page: Page) =>
  page
    .getByRole('region', { name: 'Panel sizes' })
    .getByRole('row')
    .filter({ has: page.getByRole('button', { name: 'Bottom', exact: true }) })

test('the app opens with an empty wall in 3D and no errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Cabinet Planner' })).toBeVisible()
  await expect(page.getByRole('main', { name: '3D view' }).locator('canvas')).toBeVisible()
  await expect(page.getByText('Free wall length: 4000 mm')).toBeVisible()
  expect(errors).toEqual([])
})

test('adding a cabinet lists its panels', async ({ page }) => {
  await page.goto('/')
  await addShelfUnit(page)

  await expect(page.getByRole('group', { name: 'Shelves 800' })).toBeVisible()
  await page.getByRole('button', { name: 'Show panels' }).click()
  // 800 mm less two 18 mm sides.
  await expect(bottomPanelRow(page)).toContainText('764 × 400')
})

test('changing the width of a cabinet changes its panels', async ({ page }) => {
  await page.goto('/')
  await addShelfUnit(page)
  await page.getByRole('button', { name: 'Show panels' }).click()

  await page.getByRole('group', { name: 'Shelves 800' }).getByLabel('Width').fill('900')

  await expect(bottomPanelRow(page)).toContainText('864 × 400')
})

test('a changed project is still there after a reload', async ({ page }) => {
  await page.goto('/')
  await addShelfUnit(page)
  await page.getByRole('group', { name: 'Shelves 800' }).getByLabel('Width').fill('900')
  await expect(page.getByText('Free wall length: 3100 mm')).toBeVisible()

  await page.reload()

  await expect(page.getByText('Free wall length: 3100 mm')).toBeVisible()
  await page.getByRole('button', { name: 'Show panels' }).click()
  await expect(bottomPanelRow(page)).toContainText('864 × 400')
})

test('the cut list downloads as a CSV file', async ({ page }) => {
  await page.goto('/')
  await addShelfUnit(page)

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download CSV' }).click()
  const download = await downloading

  expect(download.suggestedFilename()).toBe('cut-list.csv')
  const csv = await readFile(await download.path(), 'utf8')
  expect(csv).toMatch(/^Shelves 800;Bottom;.*;764;400;/m)
})