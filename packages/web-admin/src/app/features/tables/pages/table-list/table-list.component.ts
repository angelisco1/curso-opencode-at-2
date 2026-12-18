import { Component, DestroyRef, inject, OnInit } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { TableStore } from '../../store/table.store'

@Component({
  selector: 'app-table-list',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './table-list.component.html',
  styleUrl: './table-list.component.css',
})
export class TableListComponent implements OnInit {
  readonly store = inject(TableStore)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  restaurantId = ''

  ngOnInit(): void {
    this.route.parent?.params
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.restaurantId = params['restaurantId'] ?? ''
        if (this.restaurantId) {
          this.store.loadByRestaurant(this.restaurantId)
        }
      })
  }

  async onDelete(id: string): Promise<void> {
    if (!this.restaurantId) return
    if (confirm('¿Estás seguro de eliminar esta mesa?')) {
      try {
        await this.store.delete(this.restaurantId, id)
      } catch {
        alert('Error al eliminar la mesa.')
      }
    }
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      libre: 'Libre',
      ocupada: 'Ocupada',
      reservada: 'Reservada',
    }
    return labels[status] ?? status
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      libre: 'status-libre',
      ocupada: 'status-ocupada',
      reservada: 'status-reservada',
    }
    return classes[status] ?? 'badge-muted'
  }
}
