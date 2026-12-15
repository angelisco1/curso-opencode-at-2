import { expect, test, type Locator, type Page } from '@playwright/test'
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

async function expectTextContrast(
  locator: Locator,
  pseudoElement?: string,
  minimum = 4.5
): Promise<void> {
  const info = await locator.evaluate((el, pseudo) => {
    const parseColor = (color: string) => {
      const match = color.match(/rgba?\(([^)]+)\)/)
      if (!match) return { r: 0, g: 0, b: 0, a: 1 }
      const parts = match[1].split(',').map(part => parseFloat(part.trim()))
      return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 }
    }

    const style = pseudo ? getComputedStyle(el, pseudo) : getComputedStyle(el)
    const layers: Array<{ r: number; g: number; b: number; a: number }> = []
    let node: Element | null = pseudo ? el : el.parentElement
    while (node) {
      const background = parseColor(getComputedStyle(node).backgroundColor)
      if (background.a > 0) {
        layers.push(background)
        if (background.a >= 1) break
      }
      node = node.parentElement
    }
    if (layers.length === 0) {
      layers.push({ r: 12, g: 14, b: 20, a: 1 })
    }

    let composite = layers[layers.length - 1]
    for (let i = layers.length - 2; i >= 0; i--) {
      const top = layers[i]
      composite = {
        r: top.r * top.a + composite.r * (1 - top.a),
        g: top.g * top.a + composite.g * (1 - top.a),
        b: top.b * top.a + composite.b * (1 - top.a),
        a: 1
      }
    }

    return {
      color: style.color,
      background: `rgb(${Math.round(composite.r)}, ${Math.round(composite.g)}, ${Math.round(composite.b)})`
    }
  }, pseudoElement)

  expect(
    contrastRatio(info.color, info.background),
    `contraste de texto ${info.color} sobre ${info.background}`
  ).toBeGreaterThanOrEqual(minimum)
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

  test('validación en cliente accesible al enviar y añadir ingredientes', async ({ page }) => {
    await openNewDishForm(page)

    let postRequests = 0
    page.on('request', request => {
      if (
        request.method() === 'POST' &&
        request.url().includes('/api/v1/restaurants/rest-1/dishes')
      ) {
        postRequests++
      }
    })

    const save = page.getByRole('button', { name: 'Guardar' })
    await tabTo(page, save, 40)
    await expect(save).toBeFocused()
    await pressEnter(page)

    const summary = page.getByRole('alert')
    await expect(summary).toBeVisible()
    await expect(summary).toBeFocused()

    await expect(page.locator('#dish-name')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#dish-price')).toHaveAttribute('aria-invalid', 'true')

    const nameDescribedBy = await page.locator('#dish-name').getAttribute('aria-describedby')
    expect(nameDescribedBy).toBeTruthy()
    await expect(page.locator(`#${nameDescribedBy}`)).toHaveText(
      'El nombre del plato es obligatorio'
    )

    const priceDescribedBy = await page.locator('#dish-price').getAttribute('aria-describedby')
    expect(priceDescribedBy).toBeTruthy()
    await expect(page.locator(`#${priceDescribedBy}`)).toHaveText(
      'El precio debe ser mayor que 0'
    )

    const nameLink = summary.getByRole('link', { name: 'El nombre del plato es obligatorio' })
    const priceLink = summary.getByRole('link', { name: 'El precio debe ser mayor que 0' })
    await expect(nameLink).toHaveAttribute('href', '#dish-name')
    await expect(priceLink).toHaveAttribute('href', '#dish-price')

    await pressTab(page)
    await expect(nameLink).toBeFocused()
    await pressEnter(page)
    await expect(page.locator('#dish-name')).toBeFocused()

    expect(postRequests).toBe(0)

    const addButton = page.getByRole('button', { name: 'Añadir ingrediente' })
    const ingredientSelect = page.getByLabel('Ingrediente', { exact: true })
    const quantity = page.getByLabel('Cantidad')

    await tabTo(page, addButton, 15)
    await expect(addButton).toBeFocused()
    await pressEnter(page)
    await expect(page.locator('#ingredient-error')).toHaveText('Selecciona un ingrediente.')
    await expect(page.locator('.ingredient-chip')).toHaveCount(0)

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(ingredientSelect).toBeFocused()
    await selectOptionByKeyboard(page, ingredientSelect, 'Tomate')
    await pressTab(page)
    await expect(quantity).toBeFocused()
    await clearAndType(page, '0')
    await pressTab(page)
    await expect(addButton).toBeFocused()
    await pressEnter(page)

    await expect(page.locator('#ingredient-error')).toHaveText(
      'La cantidad debe ser mayor que 0.'
    )
    await expect(page.locator('#ingredient-qty')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('.ingredient-chip')).toHaveCount(0)

    await expectTextContrast(page.locator('label[for="dish-name"]'))
    await expectTextContrast(page.locator('label[for="dish-price"]'))
    await expectTextContrast(page.locator('#dish-name'), '::placeholder')
    await expectTextContrast(page.locator('#dish-name-error'))
    await expectTextContrast(page.locator('.error-summary'))
  })

  test('error de servidor accesible, traducido y con estado de carga', async ({ page }) => {
    await openNewDishForm(page)

    let postAttempts = 0
    let serverMessage = 'Dish name is required'
    let releaseFirstResponse!: () => void
    const firstResponseGate = new Promise<void>(resolve => {
      releaseFirstResponse = resolve
    })

    await page.route('**/api/v1/restaurants/rest-1/dishes', async route => {
      if (route.request().method() !== 'POST') {
        await route.continue()
        return
      }
      postAttempts++
      if (postAttempts === 1) {
        await firstResponseGate
      }
      await route.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'DishNameRequiredError', message: serverMessage })
      })
    })

    await pressTab(page)
    await pressEnter(page)
    await expect(page.getByRole('main')).toBeFocused()
    await pressTab(page)
    await pressTab(page)

    const name = page.getByLabel('Nombre del plato')
    const price = page.getByLabel('Precio (€)')
    await expect(name).toBeFocused()
    await typeText(page, `Plato Error ${Date.now()}`)
    await pressTab(page)
    await expect(price).toBeFocused()
    await clearAndType(page, '15')

    const save = page.locator('button[type="submit"]')
    await tabTo(page, save, 15)
    await expect(save).toBeFocused()
    await pressEnter(page)

    await expect(save).toBeDisabled()
    await expect(save).toHaveAttribute('aria-busy', 'true')
    releaseFirstResponse()

    const alert = page.getByRole('alert')
    await expect(alert).toBeVisible()
    await expect(alert).toHaveText('El nombre del plato es obligatorio')
    await expect(alert).toBeFocused()
    await expect(save).toBeEnabled()
    await expect(save).toHaveAttribute('aria-busy', 'false')

    serverMessage = 'Unexpected server failure'
    await tabTo(page, save, 30)
    await expect(save).toBeFocused()
    await pressEnter(page)
    await expect(alert).toHaveText('Error al guardar el plato.')
    await expect(save).toBeEnabled()
    await expect(save).toHaveAttribute('aria-busy', 'false')
  })

  test('modo edición accesible: modifica y guarda un plato solo con teclado', async ({ page }) => {
    await openEditDishForm(page, 'Pizza Margarita')
    await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()

    const name = page.getByLabel('Nombre del plato')
    const price = page.getByLabel('Precio (€)')
    const category = page.getByLabel('Categoría')
    const available = page.getByLabel('Disponible')
    const description = page.getByLabel('Descripción (opcional)')

    await expect(name).toHaveValue('Pizza Margarita')
    await expect(price).toHaveValue('12.5')
    await expect(category.locator('option:checked')).toHaveText('Principal')
    await expect(available.locator('option:checked')).toHaveText('Sí')
    await expect(description).toHaveValue(
      'Pizza clásica con tomate, mozzarella y albahaca'
    )

    await pressTab(page)
    await pressEnter(page)
    await expect(page.getByRole('main')).toBeFocused()

    const updatedDescription = `Descripción accesible ${Date.now()}`
    await tabTo(page, description, 10)
    await expect(description).toBeFocused()
    await clearAndType(page, updatedDescription)

    const save = page.locator('button[type="submit"]')
    await tabTo(page, save, 20)
    await expect(save).toBeFocused()
    await pressEnter(page)

    await expect(page).toHaveURL(/\/restaurants\/rest-1\/dishes$/)
    await expect(page.getByText(updatedDescription)).toBeVisible()
  })
})
