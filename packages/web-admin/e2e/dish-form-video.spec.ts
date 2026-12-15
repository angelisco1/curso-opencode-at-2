import { expect, test, type Page } from '@playwright/test'
import {
  authenticate,
  clearAndType,
  openNewDishForm,
  pressEnter,
  pressSpace,
  pressTab,
  selectOptionByKeyboard,
  typeText
} from './helpers'

const VIDEO_PATH = 'docs/evidencias/dish-form-accesible.webm'

async function pause(page: Page, ms = 350): Promise<void> {
  await page.waitForTimeout(ms)
}

async function slowTab(page: Page, times = 1, ms = 300): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press('Tab')
    await pause(page, ms)
  }
}

test('flujo completo del formulario de platos solo con teclado (evidencia en vídeo)', async ({
  page
}) => {
  const video = page.video()

  await authenticate(page)
  await openNewDishForm(page)

  const timestamp = Date.now()
  const dishName = `Plato Accesible ${timestamp}`
  const description = `Plato de prueba creado únicamente con teclado ${timestamp}`
  const ingredientSelect = page.getByLabel('Ingrediente', { exact: true })
  const quantity = page.getByLabel('Cantidad')
  const addButton = page.getByRole('button', { name: 'Añadir ingrediente' })
  const saveButton = page.locator('button[type="submit"]')

  await expect(ingredientSelect.locator('option', { hasText: 'Tomate' }).first()).toBeAttached()
  await pause(page, 500)

  // Saltar la navegación lateral y tabular por todos los campos del formulario.
  await pressTab(page)
  await pause(page, 500)
  await pressEnter(page)
  await expect(page.getByRole('main')).toBeFocused()
  await pause(page, 300)

  await slowTab(page) // Volver a la lista de platos
  await slowTab(page) // Nombre del plato
  await typeText(page, dishName)
  await pause(page, 400)

  await slowTab(page) // Precio
  await slowTab(page) // Categoría
  await slowTab(page) // Disponible
  await slowTab(page) // Descripción
  await slowTab(page) // Ingrediente
  await slowTab(page) // Cantidad
  await slowTab(page) // Añadir ingrediente
  await slowTab(page) // Cancelar
  await slowTab(page) // Guardar

  // Enviar solo con el nombre relleno para mostrar los errores de validación.
  await expect(saveButton).toBeFocused()
  await pressEnter(page)
  const summary = page.getByRole('alert')
  await expect(summary).toBeVisible()
  await expect(summary).toBeFocused()
  await pause(page, 1400)

  await slowTab(page) // Enlace al error de precio
  await slowTab(page) // Nombre
  await slowTab(page) // Precio
  await slowTab(page) // Categoría
  await slowTab(page) // Disponible
  await slowTab(page) // Descripción
  await slowTab(page) // Ingrediente

  // Añadir dos ingredientes con teclado y eliminar uno.
  await expect(ingredientSelect).toBeFocused()
  await selectOptionByKeyboard(page, ingredientSelect, 'Tomate')
  await pause(page)
  await slowTab(page) // Cantidad
  await expect(quantity).toBeFocused()
  await slowTab(page) // Añadir
  await expect(addButton).toBeFocused()
  await pressEnter(page)
  await expect(page.getByRole('button', { name: /Eliminar Tomate/ })).toBeVisible()
  await expect(ingredientSelect).toBeFocused()
  await pause(page, 500)

  await selectOptionByKeyboard(page, ingredientSelect, 'Queso mozzarella')
  await pause(page)
  await slowTab(page) // Cantidad
  await slowTab(page) // Añadir
  await pressSpace(page)
  await expect(page.getByRole('button', { name: /Eliminar Queso mozzarella/ })).toBeVisible()
  await expect(ingredientSelect).toBeFocused()
  await pause(page, 600)

  await slowTab(page) // Cantidad
  await slowTab(page) // Añadir
  await slowTab(page) // Eliminar Tomate
  const removeTomate = page.getByRole('button', { name: /Eliminar Tomate/ })
  await expect(removeTomate).toBeFocused()
  await pause(page, 400)
  await pressEnter(page)
  await expect(removeTomate).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Eliminar Queso mozzarella/ })).toBeFocused()
  await pause(page, 600)

  // Rellenar los campos restantes: precio, categoría y descripción.
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press('Shift+Tab')
    await pause(page, 150)
  }
  const price = page.getByLabel('Precio (€)')
  await expect(price).toBeFocused()
  await clearAndType(page, '13.5')
  await pause(page, 400)

  await slowTab(page) // Categoría
  const category = page.getByLabel('Categoría')
  await expect(category).toBeFocused()
  await selectOptionByKeyboard(page, category, 'Postre')
  await pause(page, 400)

  await slowTab(page) // Disponible
  const available = page.getByLabel('Disponible')
  await expect(available).toBeFocused()
  await selectOptionByKeyboard(page, available, 'Sí')
  await pause(page, 300)

  await slowTab(page) // Descripción
  const descriptionField = page.getByLabel('Descripción (opcional)')
  await expect(descriptionField).toBeFocused()
  await typeText(page, description)
  await pause(page, 500)

  // Guardar el plato con teclado y mostrar el resultado en la lista.
  await slowTab(page) // Ingrediente
  await slowTab(page) // Cantidad
  await slowTab(page) // Añadir ingrediente
  await slowTab(page) // Eliminar Queso mozzarella
  await slowTab(page) // Cancelar
  await slowTab(page) // Guardar
  await expect(saveButton).toBeFocused()
  await pause(page, 300)
  await pressEnter(page)

  await expect(page).toHaveURL(/\/restaurants\/rest-1\/dishes$/)
  await expect(page.getByText(dishName)).toBeVisible()
  await expect(page.getByText(description)).toBeVisible()
  await page.getByText(dishName).scrollIntoViewIfNeeded()
  await pause(page, 1500)

  await page.close()
  await video?.saveAs(VIDEO_PATH)
})
