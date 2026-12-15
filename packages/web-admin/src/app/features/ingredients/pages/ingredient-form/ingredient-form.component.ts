import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { combineLatest, firstValueFrom, of } from 'rxjs'
import { IngredientStore } from '../../store/ingredient.store'
import { IngredientService } from '../../services/ingredient.service'
import type { CreateIngredientDto, IngredientUnit } from '../../models/ingredient.model'

@Component({
  selector: 'app-ingredient-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './ingredient-form.component.html',
  styleUrl: './ingredient-form.component.css'
})
export class IngredientFormComponent implements OnInit {
  private readonly store = inject(IngredientStore)
  private readonly service = inject(IngredientService)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  private readonly router = inject(Router)

  isEditing = false
  ingredientId: string | null = null
  restaurantId: string = ''
  loading = signal(false)
  error = signal<string | null>(null)

  units: IngredientUnit[] = ['kg', 'g', 'l', 'ml', 'unidad']

  form: CreateIngredientDto = {
    name: '',
    unit: 'kg',
    currentStock: 0
  }

  get pageTitle(): string {
    return this.isEditing ? 'Editar ingrediente' : 'Nuevo ingrediente'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/ingredients`
  }

  ngOnInit(): void {
    combineLatest([
      this.route.parent?.params ?? of<Params>({}),
      this.route.params
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([parentParams, params]) => {
        this.restaurantId = parentParams['restaurantId'] ?? ''
        this.ingredientId = params['id'] ?? null
        this.isEditing = Boolean(this.ingredientId && this.restaurantId)
        this.form = { name: '', unit: 'kg', currentStock: 0 }
        this.error.set(null)
        this.loading.set(false)

        if (this.isEditing) {
          this.loadIngredient(this.restaurantId, this.ingredientId!)
        }
      })
  }

  private async loadIngredient(restaurantId: string, id: string): Promise<void> {
    this.loading.set(true)
    try {
      const ingredients = await firstValueFrom(this.service.getAll(restaurantId))
      if (this.restaurantId !== restaurantId || this.ingredientId !== id) return
      const found = ingredients.find(i => i.id === id)
      if (found) {
        this.form = {
          name: found.name,
          unit: found.unit,
          currentStock: found.currentStock
        }
      }
    } catch {
      if (this.restaurantId === restaurantId && this.ingredientId === id) {
        this.error.set('No se pudo cargar el ingrediente.')
      }
    } finally {
      if (this.restaurantId === restaurantId && this.ingredientId === id) {
        this.loading.set(false)
      }
    }
  }

  async onSubmit(): Promise<void> {
    this.error.set(null)
    this.loading.set(true)
    try {
      if (this.isEditing && this.ingredientId) {
        await this.store.update(this.restaurantId, this.ingredientId, this.form)
      } else {
        await this.store.create(this.restaurantId, this.form)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'ingredients'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar el ingrediente.')
    } finally {
      this.loading.set(false)
    }
  }
}
