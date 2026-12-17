import {
    DndContext,
    closestCenter
} from '@dnd-kit/core';
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
    arrayMove
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { IconButton } from '@mui/material';
import DragIndicatorIcon from '@mui/icons-material/DragIndicator';

/* ---------------------------------
   Internal sortable wrapper
--------------------------------- */
const SortableRow = ({ id, children }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition
    };

    return (
        <div ref={setNodeRef} style={style}>
            {children({ attributes, listeners })}
        </div>
    );
};

/* ---------------------------------
   Normalize helper
--------------------------------- */
const normalizeItems = (items) =>
    items
        .slice()
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
        .map((item, i) => ({
            ...item,
            index: i,
            _tempId: item._tempId ?? crypto.randomUUID()
        }));

/* ---------------------------------
   Reusable Sortable List
--------------------------------- */
const SortableList = ({
    items = [],
    setItems,
    renderItem
}) => {
    const normalizedItems = normalizeItems(items);

    const handleDragEnd = ({ active, over }) => {
        if (!over || active.id === over.id) return;

        const oldIndex = normalizedItems.findIndex(i => i._tempId === active.id);
        const newIndex = normalizedItems.findIndex(i => i._tempId === over.id);

        const reordered = arrayMove(normalizedItems, oldIndex, newIndex)
            .map((item, index) => ({ ...item, index }));

        setItems(reordered);
    };

    return (
        <DndContext
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
        >
            <SortableContext
                items={normalizedItems.map(i => i._tempId)}
                strategy={verticalListSortingStrategy}
            >
                {normalizedItems.map(item => (
                    <SortableRow key={item._tempId} id={item._tempId}>
                        {({ attributes, listeners }) =>
                            renderItem(item, {
                                dragHandle: (
                                    <IconButton
                                        {...attributes}
                                        {...listeners}
                                        sx={{ cursor: 'grab' }}
                                    >
                                        <DragIndicatorIcon />
                                    </IconButton>
                                )
                            })
                        }
                    </SortableRow>
                ))}
            </SortableContext>
        </DndContext>
    );
};

export default SortableList;
