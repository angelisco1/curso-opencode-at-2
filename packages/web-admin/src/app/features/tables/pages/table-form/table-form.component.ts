import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Params, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { combineLatest, firstValueFrom, of } from 'rxjs'
import { TableStore } from '../../store/table.store'
import { TableService } from '../../services/table.service'
import type {
  CreateTableDto,
  TableStatus,
  UpdateTableDto,
} from '../../models/table.model'

interface ValidationErrors {
  number?: string
  capacity?: string
  status?: string
}

@Component({
  selector: 'app-table-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './table-form.component.html',
  styleUrl: './table-form.component.css',
})
export class TableFormComponent implements OnInit {
  private readonly store = inject(TableStore)
  private readonly service = inject(TableService)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  private readonly router = inject(Router)

  isEditing = false
  tableId: string | null = null
  restaurantId = ''
  loading = signal(false)
  pageLoading = signal(false)
  error = signal<string | null>(null)
  validationErrors = signal<ValidationErrors>({})

  statuses: TableStatus[] = ['libre', 'ocupada', 'reservada']

  form: CreateTableDto = {
    number: 0,
    description: null,
    capacity: 0,
    status: 'libre',
  }

  get pageTitle(): string {
    return this.isEditing ? 'Editar mesa' : 'Nueva mesa'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/tables`
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      libre: 'Libre',
      ocupada: 'Ocupada',
      reservada: 'Reservada',
    }
    return labels[status] ?? status
  }

  ngOnInit(): void {
    combineLatest([
      this.route.parent?.params ?? of<Params>({}),
      this.route.params,
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([parentParams, params]) => {
        this.restaurantId = parentParams['restaurantId'] ?? ''
        this.tableId = params['id'] ?? null
        this.isEditing = Boolean(this.tableId && this.restaurantId)
        this.form = {
          number: 0,
          description: null,
          capacity: 0,
          status: 'libre',
        }
        this.error.set(null)
        this.validationErrors.set({})
        this.loading.set(false)
        this.pageLoading.set(false)

        if (this.isEditing) {
          this.loadTable(this.restaurantId, this.tableId!)
        }
      })
  }

  private async loadTable(restaurantId: string, id: string): Promise<void> {
    this.pageLoading.set(true)
    try {
      const table = await firstValueFrom(this.service.getById(restaurantId, id))
      if (this.restaurantId !== restaurantId || this.tableId !== id) return
      this.form = {
        number: table.number,
        description: table.description,
        capacity: table.capacity,
        status: table.status,
      }
    } catch {
      if (this.restaurantId === restaurantId && this.tableId === id) {
        this.error.set('No se pudo cargar la mesa.')
      }
    } finally {
      if (this.restaurantId === restaurantId && this.tableId === id) {
        this.pageLoading.set(false)
      }
    }
  }

  focusField(event: Event, fieldId: string): void {
    event.preventDefault()
    document.getElementById(fieldId)?.focus()
  }

  private focusAfterRender(selector: string): void {
    setTimeout(() => {
      document.querySelector<HTMLElement>(selector)?.focus()
    }, 0)
  }

  private translateServerError(message?: string): string {
    if (!message) {
      return 'Error al guardar la mesa.'
    }

    if (message.startsWith('Invalid table status')) {
      return 'El estado de la mesa no es válido'
    }

    const translations: Record<string, string> = {
      'Table number already exists in this restaurant':
        'Ya existe una mesa con ese número en este restaurante',
      'Table number must be a positive integer':
        'El número de mesa debe ser un entero positivo',
      'Table capacity must be a positive integer':
        'La capacidad debe ser un entero positivo',
      'Table status must be provided': 'El estado de la mesa es obligatorio',
      'Table not found': 'No se encontró la mesa',
      'Restaurant ID is required': 'El restaurante es obligatorio',
      'Restaurant not found': 'No se encontró el restaurante',
    }

    return translations[message] ?? 'Error al guardar la mesa.'
  }

  private validateForm(): ValidationErrors {
    const errors: ValidationErrors = {}

    const number = Number(this.form.number)
    if (!Number.isInteger(number) || number <= 0) {
      errors.number = 'El número de mesa debe ser un entero positivo'
    }

    const capacity = Number(this.form.capacity)
    if (!Number.isInteger(capacity) || capacity <= 0) {
      errors.capacity = 'La capacidad debe ser un entero positivo'
    }

    if (!this.form.status) {
      errors.status = 'El estado de la mesa es obligatorio'
    }

    return errors
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return

    const errors = this.validateForm()
    this.validationErrors.set(errors)
    this.error.set(null)

    if (errors.number || errors.capacity || errors.status) {
      this.focusAfterRender('#error-summary')
      return
    }

    const trimmedDescription = this.form.description?.trim() ?? ''
    const payload: UpdateTableDto = {
      number: Number(this.form.number),
      description: trimmedDescription === '' ? null : trimmedDescription,
      capacity: Number(this.form.capacity),
      status: this.form.status,
    }

    this.loading.set(true)
    try {
      if (this.isEditing && this.tableId) {
        await this.store.update(this.restaurantId, this.tableId, payload)
      } else {
        await this.store.create(this.restaurantId, payload)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'tables'])
    } catch (err: any) {
      this.error.set(this.translateServerError(err?.error?.message))
      this.focusAfterRender('#server-error')
    } finally {
      this.loading.set(false)
    }
  }
}
