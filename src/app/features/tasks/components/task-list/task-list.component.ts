import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TasksService } from '@features/tasks';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { TabsModule } from 'primeng/tabs';

type TasksTab = 'active' | 'completed';

@Component({
    selector: 'app-task-list',
    standalone: true,
    imports: [RouterLink, ButtonModule, ProgressSpinnerModule, TabsModule, DatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './task-list.component.html',
    styleUrl: './task-list.component.scss',
})
export class TaskListComponent {
    protected readonly tasksService = inject(TasksService);

    protected readonly activeTab = signal<TasksTab>('active');

    protected readonly loading = this.tasksService.loading;

    protected readonly visibleTasks = computed(() => {
        const tab = this.activeTab();
        return this.tasksService.tasks().filter((t) => (tab === 'active' ? !t.completed : t.completed));
    });

    protected readonly emptyTitle = computed(() =>
        this.activeTab() === 'active' ? 'Нет активных заданий' : 'Нет выполненных заданий',
    );

    protected readonly emptyHint = computed(() =>
        this.activeTab() === 'active' ? 'Добавьте первое задание' : 'Выполненные задания появятся здесь',
    );

    protected onTabChange(value: string | number | undefined): void {
        if (value === 'active' || value === 'completed') {
            this.activeTab.set(value);
        }
    }

    onComplete(id: string, event: Event): void {
        event.preventDefault();
        event.stopPropagation();
        this.tasksService.completeTask(id).subscribe();
    }
}
