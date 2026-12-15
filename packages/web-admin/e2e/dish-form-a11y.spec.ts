import { expect, test, type Page } from '@playwright/test'
import {
  authenticate,
  openEditDishForm,
  openNewDishForm,
  pressEnter,
  tabTo
} from './helpers'

async function expectDishFormStructure(page: Page, title: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()

  await expect(page.getByLabel('Nombre del plato')).toBeVisible()
  await expect(page.getByLabel('Precio (€)')).toBeVisible()
  await expect(page.getByLabel('Categoría')).toBeVisible()
  await expect(page.getByLabel('Disponible')).toBeVisible()
  await expect(page.getByLabel('Descripción (opcional)')).toBeVisible()
  await expect(page.getByLabel('Ingrediente', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Cantidad')).toBeVisible()

  await expect(
    page.getByRole('heading', { level: 2, name: 'Ingredientes del plato' })
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Volver a la lista de platos' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Cancelar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeVisible()
}

test.describe('Formulario de platos accesible', () => {
  test.beforeEach(async ({ page }) => {
    await authenticate(page)
  })

  test('estructura semántica accesible en alta y edición', async ({ page }) => {
    await openNewDishForm(page)
    await expectDishFormStructure(page, 'Nuevo plato')

    const skipLink = page.getByRole('link', { name: 'Saltar al contenido principal' })
    await expect(skipLink).toBeAttached()
    await tabTo(page, skipLink)
    await pressEnter(page)
    await expect(page.getByRole('main')).toBeFocused()

    await openEditDishForm(page, 'Pizza Margarita')
    await expectDishFormStructure(page, 'Editar plato')
    await expect(page.getByLabel('Nombre del plato')).toHaveValue('Pizza Margarita')
  })
})
