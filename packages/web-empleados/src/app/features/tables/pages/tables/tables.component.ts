import { Component, inject, OnInit, OnDestroy, signal } from '@angular/core';
import { AuthStore } from '@resttek/web-shared';
import { Table, TableStatus } from '../../models/table.model';
import { TableStore } from '../../store/table.store';
import { Order } from '../../../orders/models/order.model';
import { OrderStore } from '../../../orders/store/order.store';

@Component({
  selector: 'app-tables',
  standalone: true,
  templateUrl: './tables.component.html',
  styleUrl: './tables.component.css'
})
export class TablesComponent implements OnInit, OnDestroy {
  private readonly authStore = inject(AuthStore);
  readonly tableStore = inject(TableStore);
  readonly orderStore = inject(OrderStore);

  private restaurantId: string | null = null;

  readonly statuses: TableStatus[] = ['libre', 'ocupada', 'reservada'];
  readonly savingIds = signal<Record<string, boolean>>({});

  ngOnInit(): void {
    const restaurantId = this.authStore.user()?.restaurantId;
    if (restaurantId) {
      this.restaurantId = restaurantId;
      this.tableStore.startPolling(restaurantId);
      this.orderStore.startPolling(restaurantId);
    }
  }

  ngOnDestroy(): void {
    this.tableStore.stopPolling();
    this.orderStore.stopPolling();
  }

  isSaving(id: string): boolean {
    return this.savingIds()[id] === true;
  }

  setSaving(id: string, saving: boolean): void {
    this.savingIds.update(state => ({ ...state, [id]: saving }));
  }

  async onStatusChange(table: Table, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const status = select.value as TableStatus;
    if (status === table.status || !this.restaurantId) {
      select.value = table.status;
      return;
    }

    this.setSaving(table.id, true);
    try {
      await this.tableStore.updateStatus(this.restaurantId, table.id, status);
      const updated = this.tableStore.tables().find(t => t.id === table.id);
      if (updated?.status !== status) {
        select.value = table.status;
      }
    } finally {
      this.setSaving(table.id, false);
    }
  }

  getStatusLabel(status: TableStatus): string {
    return status.charAt(0).toUpperCase() + status.slice(1);
  }

  getOrdersForTable(tableId: string): Order[] {
    return this.orderStore
      .orders()
      .filter(order => order.tableId === tableId);
  }

  getItemStatusClass(status: string): string {
    return `badge badge-${status}`;
  }
}
