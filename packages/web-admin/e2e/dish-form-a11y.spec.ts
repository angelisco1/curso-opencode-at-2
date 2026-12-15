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

function parseRgb(color: string): [number, number, number] {
  const match = color.match(/rgba?\(([^)]+)\)/)
  if (!match) {
    throw new Error(`Color no soportado: ${color}`)
  }
  const [r, g, b] = match[1].split(',').map(part => parseFloat(part.trim()))
  return [r, g, b]
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const [rs, gs, bs] = [r, g, b].map(value => {
    const s = value / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs
}

function contrastRatio(colorA: string, colorB: string): number {
  const luminanceA = relativeLuminance(parseRgb(colorA))
  const luminanceB = relativeLuminance(parseRgb(colorB))
  const lighter = Math.max(luminanceA, luminanceB)
  const darker = Math.min(luminanceA, luminanceB)
  return (lighter + 0.05) / (darker + 0.05)
}

async function expectFocusIndicator(page: Page): Promise<void> {
  const info = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) {
      throw new Error('No hay ningún control enfocado')
    }
    const style = getComputedStyle(el)
    let background = 'rgba(0, 0, 0, 0)'
    let node = el.parentElement
    while (node) {
      const bg = getComputedStyle(node).backgroundColor
      if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
        background = bg
        break
      }
      node = node.parentElement
    }
    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth),
      outlineColor: style.outlineColor,
      background,
      tag: el.tagName,
      elementId: el.id
    }
  })

  expect(info.outlineStyle, `outline-style de ${info.tag}#${info.elementId}`).not.toBe('none')
  expect(info.outlineWidth, `outline-width de ${info.tag}#${info.elementId}`).toBeGreaterThanOrEqual(2)
  expect(
    contrastRatio(info.outlineColor, info.background),
    `contraste del outline de ${info.tag}#${info.elementId} (${info.outlineColor} sobre ${info.background})`
  ).toBeGreaterThanOrEqual(3)
}

async function expectMinimumTargetSize(locator: ReturnType<Page['locator']>): Promise<void> {
  const box = await locator.boundingBox()
  expect(box, 'El control debe tener caja visible').not.toBeNull()
  expect(box!.width, 'Ancho mínimo del objetivo').toBeGreaterThanOrEqual(24)
  expect(box!.height, 'Alto mínimo del objetivo').toBeGreaterThanOrEqual(24)
}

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

  test('foco visible con outline de 2 px y contraste, y objetivos de al menos 24x24', async ({ page }) => {
    await openEditDishForm(page, 'Pizza Margarita')

    const removeButtons = page.locator('.chip-remove')
    await expect(removeButtons.first()).toBeVisible()
    const removeCount = await removeButtons.count()

    const focusOrder = [
      page.getByRole('link', { name: 'Volver a la lista de platos' }),
      page.getByLabel('Nombre del plato'),
      page.getByLabel('Precio (€)'),
      page.getByLabel('Categoría'),
      page.getByLabel('Disponible'),
      page.getByLabel('Descripción (opcional)'),
      page.getByLabel('Ingrediente', { exact: true }),
      page.getByLabel('Cantidad'),
      page.getByRole('button', { name: 'Añadir ingrediente' }),
      ...Array.from({ length: removeCount }, (_, index) => removeButtons.nth(index)),
      page.getByRole('link', { name: 'Cancelar' }),
      page.getByRole('button', { name: 'Guardar' })
    ]

    await pressTab(page)
    await expect(page.getByRole('link', { name: 'Saltar al contenido principal' })).toBeFocused()
    await expectFocusIndicator(page)
    await pressEnter(page)
    await expect(page.getByRole('main')).toBeFocused()

    for (const control of focusOrder) {
      await pressTab(page)
      await expect(control).toBeFocused()
      await expectFocusIndicator(page)
    }

    const controls = [
      page.getByRole('link', { name: 'Volver a la lista de platos' }),
      page.getByLabel('Nombre del plato'),
      page.getByLabel('Precio (€)'),
      page.getByLabel('Categoría'),
      page.getByLabel('Disponible'),
      page.getByLabel('Descripción (opcional)'),
      page.getByLabel('Ingrediente', { exact: true }),
      page.getByLabel('Cantidad'),
      page.getByRole('button', { name: 'Añadir ingrediente' }),
      ...Array.from({ length: removeCount }, (_, index) => removeButtons.nth(index)),
      page.getByRole('link', { name: 'Cancelar' }),
      page.getByRole('button', { name: 'Guardar' })
    ]

    for (const control of controls) {
      await expectMinimumTargetSize(control.first())
    }
  })
})
