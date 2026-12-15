import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { combineLatest, firstValueFrom, of } from 'rxjs'
import { DishStore } from '../../store/dish.store'
import { DishService } from '../../services/dish.service'
import { IngredientStore } from '../../../ingredients/store/ingredient.store'
import type { CreateDishDto, DishCategory } from '../../models/dish.model'

@Component({
  selector: 'app-dish-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './dish-form.component.html',
  styleUrl: './dish-form.component.css'
})
export class DishFormComponent implements OnInit {
  private readonly store = inject(DishStore)
  private readonly service = inject(DishService)
  readonly ingredientStore = inject(IngredientStore)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  private readonly router = inject(Router)

  isEditing = false
  dishId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)

  categories: DishCategory[] = ['entrante', 'principal', 'postre', 'bebida']

  form: CreateDishDto = {
    name: '',
    description: null,
    price: 0,
    category: 'principal',
    available: true,
    ingredients: []
  }

  newIngredientId = ''
  newIngredientQty = 1

  get pageTitle(): string {
    return this.isEditing ? 'Editar plato' : 'Nuevo plato'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/dishes`
  }

  getCategoryLabel(category: string): string {
    const labels: Record<string, string> = {
      'entrante': 'Entrante',
      'principal': 'Principal',
      'postre': 'Postre',
      'bebida': 'Bebida'
    }
    return labels[category] ?? category
  }

  ngOnInit(): void {
    combineLatest([
      this.route.parent?.params ?? of<Params>({}),
      this.route.params
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([parentParams, params]) => {
        this.restaurantId = parentParams['restaurantId'] ?? ''
        this.dishId = params['id'] ?? null
        this.isEditing = Boolean(this.dishId && this.restaurantId)
        this.form = {
          name: '',
          description: null,
          price: 0,
          category: 'principal',
          available: true,
          ingredients: []
        }
        this.newIngredientId = ''
        this.newIngredientQty = 1
        this.error.set(null)
        this.loading.set(false)

        if (this.restaurantId) {
          this.ingredientStore.loadByRestaurant(this.restaurantId)
        }

        if (this.isEditing) {
          this.loadDish(this.restaurantId, this.dishId!)
        }
      })
  }

  private async loadDish(restaurantId: string, id: string): Promise<void> {
    this.loading.set(true)
    try {
      const dish = await firstValueFrom(this.service.getById(restaurantId, id))
      if (this.restaurantId !== restaurantId || this.dishId !== id) return
      this.form = {
        name: dish.name,
        description: dish.description,
        price: dish.price,
        category: dish.category,
        available: dish.available,
        ingredients: [...dish.ingredients]
      }
    } catch {
      if (this.restaurantId === restaurantId && this.dishId === id) {
        this.error.set('No se pudo cargar el plato.')
      }
    } finally {
      if (this.restaurantId === restaurantId && this.dishId === id) {
        this.loading.set(false)
      }
    }
  }

  addIngredient(): void {
    if (!this.newIngredientId || this.newIngredientQty <= 0) return
    const exists = this.form.ingredients.find(i => i.ingredientId === this.newIngredientId)
    if (exists) return

    this.form.ingredients = [
      ...this.form.ingredients,
      { ingredientId: this.newIngredientId, quantity: this.newIngredientQty }
    ]
    this.newIngredientId = ''
    this.newIngredientQty = 1
    this.focusAfterRender('#ingredient-select')
  }

  removeIngredient(ingredientId: string): void {
    this.form.ingredients = this.form.ingredients.filter(i => i.ingredientId !== ingredientId)
    setTimeout(() => {
      const removeButtons = document.querySelectorAll<HTMLElement>('.chip-remove')
      if (removeButtons.length > 0) {
        removeButtons[0].focus()
      } else {
        document.getElementById('ingredient-select')?.focus()
      }
    }, 0)
  }

  private focusAfterRender(selector: string): void {
    setTimeout(() => {
      document.querySelector<HTMLElement>(selector)?.focus()
    }, 0)
  }

  getIngredientName(ingredientId: string): string {
    const ingredient = this.ingredientStore.ingredients().find(i => i.id === ingredientId)
    return ingredient ? `${ingredient.name} (${ingredient.unit})` : ingredientId
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return
    this.error.set(null)
    this.loading.set(true)
    try {
      if (this.isEditing && this.dishId) {
        await this.store.update(this.restaurantId, this.dishId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'dishes'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el plato.')
    } finally {
      this.loading.set(false)
    }
  }
}
