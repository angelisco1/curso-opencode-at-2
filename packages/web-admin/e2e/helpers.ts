import { expect, type Locator, type Page } from '@playwright/test'

export const ADMIN_CREDENTIALS = {
  email: 'admin@resttek.com',
  password: 'admin@resttek.com'
}

export const API_URL = 'http://localhost:3000/api/v1'
export const RESTAURANT_ID = 'rest-1'

export interface Session {
  token: string
  employee: {
    id: string
    firstName: string
    lastName: string
    email: string
    role: string
    restaurantId: string | null
  }
}

const sessions = new WeakMap<Page, Session>()

/**
 * Inicia sesión por API como admin e inyecta el token y el usuario en
 * localStorage antes de que cargue cualquier página de la app.
 */
export async function authenticate(page: Page): Promise<Session> {
  const response = await page.request.post(`${API_URL}/auth/login`, {
    data: ADMIN_CREDENTIALS
  })

  if (!response.ok()) {
    throw new Error(`No se pudo autenticar contra la API (${response.status()})`)
  }

  const session = (await response.json()) as Session
  sessions.set(page, session)

  await page.addInitScript((s: Session) => {
    localStorage.setItem('auth_token', s.token)
    localStorage.setItem('auth_user', JSON.stringify(s.employee))
  }, session)

  return session
}

export async function openNewDishForm(page: Page): Promise<void> {
  await page.goto(`/restaurants/${RESTAURANT_ID}/dishes/new`)
  await expect(page.getByRole('heading', { level: 1, name: 'Nuevo plato' })).toBeVisible()
}

export async function openEditDishForm(page: Page, name: string): Promise<string> {
  const session = sessions.get(page)
  if (!session) {
    throw new Error('Llama a authenticate(page) antes de openEditDishForm')
  }

  const response = await page.request.get(`${API_URL}/restaurants/${RESTAURANT_ID}/dishes`, {
    headers: { Authorization: `Bearer ${session.token}` }
  })

  if (!response.ok()) {
    throw new Error(`No se pudieron consultar los platos (${response.status()})`)
  }

  const dishes = (await response.json()) as Array<{ id: string; name: string }>
  const dish = dishes.find(d => d.name === name)
  if (!dish) {
    throw new Error(`No se encontró el plato "${name}" en el seed`)
  }

  await page.goto(`/restaurants/${RESTAURANT_ID}/dishes/${dish.id}/edit`)
  await expect(page.getByRole('heading', { level: 1, name: 'Editar plato' })).toBeVisible()
  return dish.id
}

export async function pressTab(page: Page, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press('Tab')
  }
}

export async function typeText(page: Page, text: string): Promise<void> {
  await page.keyboard.type(text)
}

export async function clearAndType(page: Page, text: string): Promise<void> {
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.keyboard.type(text)
}

export async function pressEnter(page: Page): Promise<void> {
  await page.keyboard.press('Enter')
}

export async function pressSpace(page: Page): Promise<void> {
  await page.keyboard.press('Space')
}

/**
 * Selecciona una opción de un select nativo ya enfocado usando solo teclado.
 */
export async function selectOptionByKeyboard(
  page: Page,
  select: Locator,
  optionText: string
): Promise<void> {
  await expect(select).toBeFocused()

  const options = await select.locator('option').allTextContents()
  const index = options.findIndex(option => option.trim().includes(optionText))
  if (index < 0) {
    throw new Error(`No existe la opción "${optionText}" en el select`)
  }

  await page.keyboard.press('Home')
  for (let i = 0; i < index; i++) {
    await page.keyboard.press('ArrowDown')
  }
}

export async function tabTo(page: Page, target: Locator, maxTabs = 40): Promise<void> {
  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab')
    const isFocused = await target.evaluate(el => el === document.activeElement)
    if (isFocused) return
  }
  throw new Error('No se pudo alcanzar el elemento objetivo con Tab')
}
