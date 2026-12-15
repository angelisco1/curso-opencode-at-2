import { expect, test, type Page } from '@playwright/test'
import {
  authenticate,
  clearAndType,
  openEditDishForm,
  openNewDishForm,
  pressEnter,
  pressSpace,
  pressTab,
  selectOptionByKeyboard,
  tabTo,
  typeText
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

  test('orden de tabulación y operación de ingredientes solo con teclado', async ({ page }) => {
    await openNewDishForm(page)

    await pressTab(page)
    await expect(page.getByRole('link', { name: 'Saltar al contenido principal' })).toBeFocused()
    await pressEnter(page)
    await expect(page.getByRole('main')).toBeFocused()

    const name = page.getByLabel('Nombre del plato')
    const price = page.getByLabel('Precio (€)')
    const category = page.getByLabel('Categoría')
    const available = page.getByLabel('Disponible')
    const description = page.getByLabel('Descripción (opcional)')
    const ingredientSelect = page.getByLabel('Ingrediente', { exact: true })
    const quantity = page.getByLabel('Cantidad')
    const addButton = page.getByRole('button', { name: 'Añadir ingrediente' })
    const cancel = page.getByRole('link', { name: 'Cancelar' })
    const save = page.getByRole('button', { name: 'Guardar' })

    await pressTab(page)
    await expect(page.getByRole('link', { name: 'Volver a la lista de platos' })).toBeFocused()
    await pressTab(page)
    await expect(name).toBeFocused()
    await pressTab(page)
    await expect(price).toBeFocused()
    await pressTab(page)
    await expect(category).toBeFocused()
    await pressTab(page)
    await expect(available).toBeFocused()
    await pressTab(page)
    await expect(description).toBeFocused()
    await pressTab(page)
    await expect(ingredientSelect).toBeFocused()

    await selectOptionByKeyboard(page, ingredientSelect, 'Tomate')
    await pressTab(page)
    await expect(quantity).toBeFocused()
    await pressTab(page)
    await expect(addButton).toBeFocused()
    await pressEnter(page)

    await expect(page.getByRole('button', { name: /Eliminar Tomate/ })).toBeVisible()
    await expect(ingredientSelect).toBeFocused()

    await selectOptionByKeyboard(page, ingredientSelect, 'Queso mozzarella')
    await pressTab(page)
    await expect(quantity).toBeFocused()
    await pressTab(page)
    await expect(addButton).toBeFocused()
    await pressSpace(page)

    const removeTomate = page.getByRole('button', { name: /Eliminar Tomate/ })
    const removeQueso = page.getByRole('button', { name: /Eliminar Queso mozzarella/ })
    await expect(removeQueso).toBeVisible()
    await expect(ingredientSelect).toBeFocused()

    await pressTab(page)
    await expect(quantity).toBeFocused()
    await pressTab(page)
    await expect(addButton).toBeFocused()
    await pressTab(page)
    await expect(removeTomate).toBeFocused()
    await pressTab(page)
    await expect(removeQueso).toBeFocused()
    await pressTab(page)
    await expect(cancel).toBeFocused()
    await pressTab(page)
    await expect(save).toBeFocused()

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(removeTomate).toBeFocused()
    await pressEnter(page)

    await expect(removeTomate).toHaveCount(0)
    await expect(removeQueso).toBeFocused()
  })

  test('Enter envía el formulario usando solo teclado', async ({ page }) => {
    await openNewDishForm(page)
    const dishName = `Plato Enter ${Date.now()}`

    await pressTab(page)
    await pressEnter(page)
    await expect(page.getByRole('main')).toBeFocused()
    await pressTab(page)
    await pressTab(page)

    const name = page.getByLabel('Nombre del plato')
    const price = page.getByLabel('Precio (€)')
    await expect(name).toBeFocused()
    await typeText(page, dishName)
    await pressTab(page)
    await expect(price).toBeFocused()
    await clearAndType(page, '11.5')
    await page.keyboard.press('Shift+Tab')
    await expect(name).toBeFocused()
    await pressEnter(page)

    await expect(page).toHaveURL(/\/restaurants\/rest-1\/dishes$/)
    await expect(page.getByText(dishName)).toBeVisible()
  })
})
