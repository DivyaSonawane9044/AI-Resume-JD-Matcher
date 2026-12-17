import type { ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { cn } from "../../lib/cn";

export type DragHandleProps = { attributes: DraggableAttributes; listeners: DraggableSyntheticListeners; setActivatorNodeRef: (el: HTMLElement | null) => void };

/**
 * Vertical drag-and-drop list (@dnd-kit). Works with a pointer and with the keyboard: focus a handle,
 * Space to pick up, arrow keys to move, Space to drop, Escape to cancel. Move up/down buttons are the
 * always-available fallback.
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  children,
  label,
}: {
  items: T[];
  onReorder: (activeId: string, overId: string) => void;
  children: (item: T, index: number, handle: DragHandleProps, dragging: boolean) => ReactNode;
  label: (item: T) => string;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = (e: DragEndEvent) => {
    if (e.over && e.active.id !== e.over.id) onReorder(String(e.active.id), String(e.over.id));
  };
  const name = (id: string | number) => {
    const item = items.find((i) => i.id === id);
    return item ? label(item) : "item";
  };
  const position = (id: string | number | undefined) => items.findIndex((i) => i.id === id) + 1;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: "To reorder, press Space or Enter to pick up, use the arrow keys to move, then Space or Enter to drop. Press Escape to cancel." },
        announcements: {
          onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
          onDragOver: ({ active, over }) => (over ? `${name(active.id)} is now at position ${position(over.id)} of ${items.length}.` : undefined),
          onDragEnd: ({ active, over }) => (over ? `Dropped ${name(active.id)} at position ${position(over.id)} of ${items.length}.` : `Dropped ${name(active.id)}.`),
          onDragCancel: ({ active }) => `Cancelled. ${name(active.id)} was not moved.`,
        },
      }}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        {items.map((item, i) => (
          <SortableRow key={item.id} id={item.id}>
            {(handle, dragging) => children(item, i, handle, dragging)}
          </SortableRow>
        ))}
      </SortableContext>
    </DndContext>
  );
}

function SortableRow({ id, children }: { id: string; children: (handle: DragHandleProps, dragging: boolean) => ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("relative", isDragging && "z-10")}>
      {children({ attributes, listeners, setActivatorNodeRef }, isDragging)}
    </div>
  );
}

export function DragHandle({ handle, label }: { handle: DragHandleProps; label: string }) {
  return (
    <button
      type="button"
      ref={handle.setActivatorNodeRef}
      {...handle.attributes}
      {...handle.listeners}
      aria-label={label}
      className="inline-flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-fg-subtle hover:bg-surface-2 hover:text-fg active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" aria-hidden />
    </button>
  );
}

export function MoveButtons({ name, index, count, onMove, offset = 0 }: { name: string; index: number; count: number; onMove: (delta: number) => void; offset?: number }) {
  const btn = "inline-flex h-8 w-8 items-center justify-center rounded-md text-fg-muted hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-35";
  return (
    <>
      <button type="button" className={btn} aria-label={`Move ${name} up`} disabled={index <= offset} onClick={() => onMove(-1)}>
        <ArrowUp className="h-4 w-4" aria-hidden />
      </button>
      <button type="button" className={btn} aria-label={`Move ${name} down`} disabled={index >= count - 1} onClick={() => onMove(1)}>
        <ArrowDown className="h-4 w-4" aria-hidden />
      </button>
    </>
  );
}
