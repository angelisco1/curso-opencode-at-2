import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { LucideAngularModule } from 'lucide-angular';
import { Restaurant } from '../../core/models/restaurant.model';
import { Table, TableStatus } from '../../core/models/table.model';
import { RestaurantService } from '../../core/services/restaurant.service';
import { TableService } from '../../core/services/table.service';
import { CartStore } from '../../core/store/cart.store';

@Component({
  selector: 'app-table-selection',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  template: `
    <div class="table-selection container">
      <a routerLink="/restaurants" class="back-link">← Volver a restaurantes</a>

      <header class="restaurant-header">
        <div class="restaurant-heading">
          <h1>{{ restaurant()?.name || 'Selecciona tu mesa' }}</h1>
          <p>
            @if (restaurant()?.address) {
              <span>{{ restaurant()?.address }}</span>
              <span class="separator">·</span>
            }
            Elige dónde vas a sentarte antes de pedir
          </p>
        </div>

        <ol class="steps" aria-label="Progreso del pedido">
          <li class="step completed">
            <span class="step-number"><lucide-icon name="check" [size]="13"></lucide-icon></span>
            <span>Restaurante</span>
          </li>
          <li class="step-divider" aria-hidden="true"></li>
          <li class="step active" aria-current="step">
            <span class="step-number">2</span>
            <strong>Mesa</strong>
          </li>
          <li class="step-divider" aria-hidden="true"></li>
          <li class="step">
            <span class="step-number">3</span>
            <span>Carta</span>
          </li>
        </ol>
      </header>

      <div class="mode-tabs" role="tablist" aria-label="Modo de selección de mesa">
        <button type="button" class="mode-tab active" role="tab" aria-selected="true">
          <lucide-icon name="armchair" [size]="16"></lucide-icon>
          Elegir una mesa libre
        </button>
        <button
          type="button"
          class="mode-tab"
          role="tab"
          aria-selected="false"
          disabled
          title="La gestión de reservas no está disponible"
        >
          Tengo una reserva
          <span class="unavailable">No disponible</span>
        </button>
      </div>

      <div class="selection-layout">
        <main class="main-panel">
          <section class="party-card card">
            <h2>¿Cuántas personas seréis?</h2>
            <p>Buscaremos mesas libres con capacidad suficiente para todos.</p>

            <form class="party-form" (ngSubmit)="searchTables()">
              <div class="form-group">
                <label for="partySize">Número de personas</label>
                <input
                  id="partySize"
                  name="partySize"
                  type="number"
                  class="form-control"
                  min="1"
                  step="1"
                  required
                  [(ngModel)]="partySize"
                  [disabled]="loadingTables() || occupying()"
                  placeholder="Ej. 2"
                />
              </div>
              <button
                type="submit"
                class="btn btn-primary search-button"
                [disabled]="loadingTables() || occupying()"
              >
                <lucide-icon name="users" [size]="17"></lucide-icon>
                @if (loadingTables()) {
                  Buscando...
                } @else {
                  Buscar mesas
                }
              </button>
            </form>
          </section>

          <div class="table-legend" aria-label="Leyenda de estados de las mesas">
            <span><i class="legend-sample free"></i>Libre</span>
            <span><i class="legend-sample reserved"></i>Reservada</span>
            <span><i class="legend-sample occupied"></i>Ocupada</span>
            <span><i class="legend-sample selected"></i>Tu mesa</span>
          </div>

          <section class="tables-card card">
            <header class="tables-header">
              <h2>Mesas del restaurante</h2>
              @if (hasSearched() && !loadingTables()) {
                <p>{{ tables().length }} mesas · {{ freeCount() }} libres</p>
              } @else {
                <p>Capacidad para {{ partySize || 1 }} personas</p>
              }
            </header>

            @if (loadingTables()) {
              <div class="spinner" aria-label="Cargando mesas disponibles"></div>
            } @else if (!hasSearched()) {
              <div class="tables-message">
                <lucide-icon name="armchair" [size]="30"></lucide-icon>
                <p>Indica el número de personas y busca las mesas disponibles.</p>
              </div>
            } @else if (tables().length === 0) {
              <div class="tables-message">
                <lucide-icon name="users" [size]="30"></lucide-icon>
                <p>No hay mesas para mostrar con los criterios indicados.</p>
              </div>
            } @else {
              <div class="tables-grid">
                @for (table of tables(); track table.id) {
                  <button
                    type="button"
                    class="table-option"
                    [class.is-selected]="selectedTable()?.id === table.id"
                    [class.is-reserved]="table.status === 'reservada'"
                    [class.is-occupied]="table.status === 'ocupada'"
                    [disabled]="table.status !== 'libre' || occupying()"
                    [attr.aria-pressed]="selectedTable()?.id === table.id"
                    [attr.aria-label]="
                      'Mesa ' + table.number + ', capacidad para ' + table.capacity + ' personas'
                    "
                    (click)="selectTable(table)"
                  >
                    <span class="chairs" aria-hidden="true">
                      @for (chair of chairsFor(table.capacity); track $index) {
                        <i class="chair"></i>
                      }
                    </span>
                    <span class="table-surface">
                      @if (selectedTable()?.id === table.id) {
                        <lucide-icon class="selected-check" name="check" [size]="15"></lucide-icon>
                      }
                      <strong class="table-name">M{{ table.number }}</strong>
                      <span class="table-capacity">
                        <lucide-icon name="users" [size]="13"></lucide-icon>
                        {{ table.capacity }}
                      </span>
                    </span>
                    <span class="chairs chairs-bottom" aria-hidden="true">
                      @for (chair of chairsFor(table.capacity); track $index) {
                        <i class="chair"></i>
                      }
                    </span>
                    <span class="table-status">
                      @if (selectedTable()?.id === table.id) {
                        Tu mesa
                      } @else {
                        {{ statusLabel(table.status) }}
                      }
                    </span>
                  </button>
                }
              </div>
            }
          </section>
        </main>

        <aside class="table-summary card">
          <h2>Tu mesa</h2>

          @if (selectedTable(); as table) {
            <div class="selected-table">
              <span class="selected-table-icon">
                <lucide-icon name="armchair" [size]="28"></lucide-icon>
              </span>
              <strong>Mesa M{{ table.number }}</strong>
              <span class="selected-capacity">
                <lucide-icon name="users" [size]="15"></lucide-icon>
                {{ table.capacity }} personas
              </span>
              @if (table.description) {
                <p>{{ table.description }}</p>
              }
              <span class="selected-badge">
                <lucide-icon name="check" [size]="13"></lucide-icon>
                Seleccionada
              </span>
            </div>
          } @else {
            <div class="summary-empty">
              <lucide-icon name="armchair" [size]="30"></lucide-icon>
              <p>Selecciona una mesa libre para ver aquí sus detalles.</p>
            </div>
          }

          <button
            type="button"
            class="btn btn-primary continue-button"
            [disabled]="!selectedTable() || occupying() || loadingTables()"
            (click)="continueToMenu()"
          >
            @if (occupying()) {
              Ocupando mesa...
            } @else {
              Continuar a la carta
            }
          </button>

          <div class="selection-feedback" aria-live="polite">
            @if (error()) {
              <p class="feedback-error" role="alert">{{ error() }}</p>
            } @else if (occupying()) {
              <p>Estamos confirmando que la mesa sigue disponible.</p>
            } @else if (loadingTables()) {
              <p>Buscando mesas disponibles...</p>
            } @else if (hasSearched() && tables().length === 0) {
              <p>Prueba con otro número de personas o vuelve a buscar más tarde.</p>
            }
          </div>
        </aside>
      </div>
    </div>
  `,
  styles: [
    `
      .table-selection {
        --table-amber: #f4b942;
        --table-occupied: #656b7c;
        max-width: 1232px;
        margin: 0 auto;
      }
      .back-link {
        display: inline-block;
        margin-bottom: 14px;
        color: var(--text-secondary);
        font-size: 13px;
      }
      .restaurant-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 24px;
        margin-bottom: 22px;
      }
      .restaurant-heading h1 {
        margin-bottom: 2px;
        color: var(--text-primary);
        font-size: 26px;
        font-weight: 700;
        letter-spacing: -0.02em;
      }
      .restaurant-heading p {
        color: var(--text-secondary);
        font-size: 14px;
      }
      .separator {
        margin: 0 5px;
        color: var(--text-muted);
      }
      .steps {
        display: flex;
        align-items: center;
        flex-shrink: 0;
        list-style: none;
        color: var(--text-secondary);
        font-size: 12px;
      }
      .step {
        display: flex;
        align-items: center;
        gap: 7px;
        white-space: nowrap;
      }
      .step-number {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border: 1px solid var(--border-color);
        border-radius: 50%;
        color: var(--text-secondary);
        font-size: 11px;
      }
      .step.completed .step-number {
        border-color: transparent;
        background: var(--green-glow);
        color: var(--green-light);
      }
      .step.active {
        color: var(--text-primary);
      }
      .step.active .step-number {
        border-color: var(--green-medium);
        background: var(--green-medium);
        color: var(--bg-primary);
        font-weight: 700;
      }
      .step.active strong {
        font-weight: 600;
      }
      .step-divider {
        width: 30px;
        height: 1px;
        margin: 0 10px;
        background: var(--border-color);
      }
      .mode-tabs {
        display: inline-flex;
        gap: 4px;
        margin-bottom: 20px;
        padding: 4px;
        border: 1px solid var(--border-color);
        border-radius: 10px;
        background: var(--bg-secondary);
      }
      .mode-tab {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 38px;
        padding: 8px 16px;
        border: 1px solid transparent;
        border-radius: 7px;
        background: transparent;
        color: var(--text-secondary);
        font-weight: 500;
      }
      .mode-tab.active {
        border-color: #3a4052;
        background: var(--bg-card);
        color: var(--text-primary);
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.22);
      }
      .mode-tab.active lucide-icon {
        color: var(--green-light);
      }
      .mode-tab:disabled {
        cursor: not-allowed;
        opacity: 0.55;
      }
      .unavailable {
        color: var(--text-muted);
        font-size: 10px;
        font-weight: 400;
      }
      .selection-layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 340px;
        gap: 24px;
        align-items: start;
      }
      .main-panel {
        min-width: 0;
      }
      .party-card {
        padding: 20px 22px;
      }
      .party-card h2,
      .tables-header h2,
      .table-summary h2 {
        color: var(--text-primary);
        font-size: 17px;
        font-weight: 600;
      }
      .party-card > p {
        margin: 2px 0 16px;
        color: var(--text-secondary);
        font-size: 13px;
      }
      .party-form {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 12px;
        align-items: end;
      }
      .party-form .form-control {
        min-height: 46px;
        background: #151821;
      }
      .search-button {
        justify-content: center;
        min-height: 46px;
        padding-right: 22px;
        padding-left: 22px;
      }
      .table-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 20px;
        margin: 16px 2px;
        color: var(--text-secondary);
        font-size: 12px;
      }
      .table-legend > span {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }
      .legend-sample {
        display: inline-block;
        width: 14px;
        height: 14px;
        border: 1px solid var(--green-light);
        border-radius: 2px;
        background: rgba(74, 222, 128, 0.06);
      }
      .legend-sample.reserved {
        border: 1px dashed var(--table-amber);
        background: rgba(244, 185, 66, 0.07);
      }
      .legend-sample.occupied {
        border-color: var(--table-occupied);
        background: rgba(101, 107, 124, 0.12);
      }
      .legend-sample.selected {
        border-color: var(--green-medium);
        background: var(--green-medium);
      }
      .tables-card {
        min-height: 280px;
        padding: 20px;
      }
      .tables-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 16px;
      }
      .tables-header p {
        color: var(--text-secondary);
        font-size: 12px;
        white-space: nowrap;
      }
      .tables-message {
        display: flex;
        min-height: 190px;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 24px;
        color: var(--text-muted);
        text-align: center;
      }
      .tables-message lucide-icon {
        color: var(--green-light);
        opacity: 0.75;
      }
      .tables-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 24px 14px;
        padding: 4px;
      }
      .table-option {
        --table-color: var(--green-light);
        display: flex;
        min-width: 0;
        flex-direction: column;
        padding: 2px 10px 8px;
        border-radius: 10px;
        background: transparent;
        color: var(--table-color);
        transition:
          transform var(--transition),
          filter var(--transition);
      }
      .table-option:not(:disabled):hover {
        transform: translateY(-2px);
        filter: brightness(1.08);
      }
      .chairs {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 6px;
        margin-bottom: 6px;
      }
      .chairs-bottom {
        margin-top: 6px;
        margin-bottom: 0;
      }
      .chair {
        display: block;
        width: 15px;
        height: 6px;
        border-radius: 5px;
        background: var(--table-color);
      }
      .table-surface {
        position: relative;
        display: flex;
        min-height: 62px;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border: 2px solid var(--table-color);
        border-radius: 9px;
        background: rgba(74, 222, 128, 0.08);
        color: var(--text-primary);
      }
      .table-name {
        font-size: 15px;
        font-weight: 700;
        line-height: 1.3;
      }
      .table-capacity {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-top: 3px;
        color: var(--text-secondary);
        font-size: 11px;
        line-height: 1.2;
      }
      .table-status {
        margin-top: 5px;
        color: var(--table-color);
        font-size: 11px;
        font-weight: 600;
        text-align: center;
      }
      .table-option.is-reserved {
        --table-color: var(--table-amber);
      }
      .table-option.is-reserved .table-surface {
        border-style: dashed;
        background: rgba(244, 185, 66, 0.07);
      }
      .table-option.is-occupied {
        --table-color: var(--table-occupied);
        cursor: not-allowed;
      }
      .table-option.is-occupied .table-surface {
        border-width: 1px;
        background: rgba(101, 107, 124, 0.1);
        color: var(--text-secondary);
      }
      .table-option.is-selected .table-surface {
        border-color: var(--green-light);
        background: var(--green-medium);
        color: #07150c;
        box-shadow: 0 0 22px rgba(74, 222, 128, 0.2);
      }
      .table-option.is-selected .table-capacity {
        color: #123d22;
      }
      .selected-check {
        position: absolute;
        top: 6px;
        right: 6px;
      }
      .table-summary {
        position: sticky;
        top: 84px;
        padding: 22px;
      }
      .table-summary h2 {
        margin-bottom: 18px;
        font-size: 18px;
      }
      .summary-empty {
        display: flex;
        min-height: 142px;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 14px;
        padding: 22px 16px;
        border: 1px dashed #343a4c;
        border-radius: 9px;
        color: var(--text-secondary);
        text-align: center;
      }
      .summary-empty lucide-icon {
        color: var(--green-light);
      }
      .summary-empty p {
        max-width: 230px;
        font-size: 13px;
      }
      .selected-table {
        display: flex;
        min-height: 190px;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 20px 14px;
        border: 1px solid var(--green-medium);
        border-radius: 9px;
        background: var(--green-glow);
        text-align: center;
      }
      .selected-table-icon {
        margin-bottom: 8px;
        color: var(--green-light);
      }
      .selected-table > strong {
        font-size: 20px;
      }
      .selected-capacity {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-top: 4px;
        color: var(--text-secondary);
        font-size: 13px;
      }
      .selected-table > p {
        margin-top: 8px;
        color: var(--text-secondary);
        font-size: 12px;
      }
      .selected-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-top: 12px;
        padding: 3px 9px;
        border-radius: 20px;
        background: var(--green-medium);
        color: var(--bg-primary);
        font-size: 11px;
        font-weight: 600;
      }
      .continue-button {
        width: 100%;
        justify-content: center;
        min-height: 44px;
        margin-top: 16px;
      }
      .btn:disabled {
        cursor: not-allowed;
        opacity: 0.45;
        box-shadow: none;
      }
      .selection-feedback {
        margin-top: 12px;
        color: var(--text-secondary);
        font-size: 12px;
        text-align: center;
      }
      .selection-feedback .feedback-error {
        padding: 10px 12px;
        border: 1px solid rgba(239, 68, 68, 0.3);
        border-radius: var(--radius-sm);
        background: var(--red-glow);
        color: var(--red-light);
        text-align: left;
      }
      @media (max-width: 1100px) {
        .tables-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
        .restaurant-header {
          align-items: flex-start;
          flex-direction: column;
        }
      }
      @media (max-width: 900px) {
        .selection-layout {
          grid-template-columns: 1fr;
        }
        .table-summary {
          position: static;
        }
        .tables-grid {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
      }
      @media (max-width: 640px) {
        .restaurant-heading h1 {
          font-size: 23px;
        }
        .steps {
          width: 100%;
          justify-content: space-between;
        }
        .step-divider {
          width: 16px;
          margin: 0 5px;
        }
        .mode-tabs {
          display: flex;
          width: 100%;
        }
        .mode-tab {
          flex: 1;
          padding: 8px 10px;
          font-size: 12px;
        }
        .unavailable {
          display: none;
        }
        .party-form {
          grid-template-columns: 1fr;
        }
        .search-button {
          width: 100%;
        }
        .table-legend {
          gap: 12px;
        }
        .tables-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px 10px;
        }
        .tables-header {
          align-items: flex-start;
          flex-direction: column;
          gap: 2px;
        }
      }
    `,
  ],
})
export class TableSelectionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly restaurantService = inject(RestaurantService);
  private readonly tableService = inject(TableService);
  private readonly cartStore = inject(CartStore);

  private restaurantId = '';

  readonly restaurant = signal<Restaurant | null>(null);
  readonly tables = signal<Table[]>([]);
  readonly selectedTable = signal<Table | null>(null);
  readonly loadingTables = signal(false);
  readonly occupying = signal(false);
  readonly hasSearched = signal(false);
  readonly error = signal<string | null>(null);
  readonly freeCount = computed(
    () => this.tables().filter((table) => table.status === 'libre').length,
  );

  partySize = 1;

  ngOnInit(): void {
    this.restaurantId = this.route.snapshot.paramMap.get('id') ?? '';
    if (!this.restaurantId) {
      void this.router.navigate(['/restaurants']);
      return;
    }

    this.restaurantService.getById(this.restaurantId).subscribe({
      next: (restaurant) => this.restaurant.set(restaurant),
      error: () => this.error.set('No se pudo cargar la información del restaurante.'),
    });
    this.searchTables();
  }

  searchTables(): void {
    if (!Number.isInteger(this.partySize) || this.partySize < 1) {
      this.error.set('Introduce un número de personas entero mayor que cero.');
      return;
    }

    this.loadingTables.set(true);
    this.hasSearched.set(true);
    this.error.set(null);
    this.selectedTable.set(null);
    this.tables.set([]);

    this.tableService.getAvailable(this.restaurantId, this.partySize).subscribe({
      next: (tables) => {
        this.tables.set(tables);
        this.loadingTables.set(false);
        if (tables.length === 0) {
          this.error.set(`No hay mesas libres con capacidad para ${this.partySize} personas.`);
        }
      },
      error: () => {
        this.error.set('No se pudieron cargar las mesas disponibles. Inténtalo de nuevo.');
        this.loadingTables.set(false);
      },
    });
  }

  selectTable(table: Table): void {
    if (table.status !== 'libre' || this.occupying()) return;
    this.selectedTable.set(table);
    this.error.set(null);
  }

  continueToMenu(): void {
    const table = this.selectedTable();
    if (!table || this.occupying()) return;

    this.occupying.set(true);
    this.error.set(null);

    this.tableService.occupy(this.restaurantId, table.id).subscribe({
      next: (occupiedTable) => {
        this.selectedTable.set(occupiedTable);
        this.cartStore.setTable(occupiedTable);
        this.occupying.set(false);
        void this.router.navigate(['/restaurants', this.restaurantId, 'menu'], {
          queryParams: { tableId: occupiedTable.id },
        });
      },
      error: (err: HttpErrorResponse) => {
        this.occupying.set(false);
        if (err.status === 409) {
          this.tables.update((tables) => tables.filter((item) => item.id !== table.id));
          this.selectedTable.set(null);
          this.error.set('Esta mesa ya no está disponible. Selecciona otra mesa libre.');
          return;
        }
        this.error.set('No se pudo ocupar la mesa. Inténtalo de nuevo.');
      },
    });
  }

  chairsFor(capacity: number): number[] {
    const chairCount = Math.min(4, Math.max(1, Math.ceil(capacity / 2)));
    return Array.from({ length: chairCount }, (_, index) => index);
  }

  statusLabel(status: TableStatus): string {
    const labels: Record<TableStatus, string> = {
      libre: 'Libre',
      ocupada: 'Ocupada',
      reservada: 'Reservada',
    };
    return labels[status];
  }
}
