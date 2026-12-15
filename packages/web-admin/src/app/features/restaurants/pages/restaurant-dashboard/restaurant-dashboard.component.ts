import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { RestaurantStore } from '../../store/restaurant.store'

@Component({
  selector: 'app-restaurant-dashboard',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './restaurant-dashboard.component.html',
  styleUrl: './restaurant-dashboard.component.css'
})
export class RestaurantDashboardComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)
  private readonly restaurantStore = inject(RestaurantStore)

  restaurantId = ''
  restaurantName = signal('')

  ngOnInit(): void {
    this.route.parent?.params
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        this.restaurantId = params['restaurantId'] ?? ''
        this.syncRestaurantName()
        if (this.restaurantId && !this.restaurantStore.getById(this.restaurantId)) {
          this.restaurantStore.loadOne(this.restaurantId).then(() => this.syncRestaurantName())
        }
      })
  }

  private syncRestaurantName(): void {
    this.restaurantName.set(this.restaurantStore.getById(this.restaurantId)?.name ?? 'Restaurante')
  }
}
