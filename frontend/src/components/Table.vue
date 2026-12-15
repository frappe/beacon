<script setup lang="ts" generic="Row extends Record<string, any>">
interface Column {
  key: string
  label: string
  class?: string
  cellClass?: string
}

withDefaults(defineProps<{ columns: Column[]; rows: Row[]; rowHeight?: number }>(), {
  rowHeight: 40,
})

defineSlots<{
  [key: string]: (props: { row: Row; column: Column; index: number }) => unknown
}>()
</script>

<template>
  <table class="min-w-full border-separate border-spacing-0 text-left">
    <thead>
      <tr>
        <th
          v-for="column in columns"
          :key="column.key"
          class="whitespace-nowrap bg-surface-gray-2 px-3 py-2 text-sm font-normal text-ink-gray-5 first:rounded-l-4 last:rounded-r-4 dark:bg-surface-gray-1"
          :class="column.class"
        >
          {{ column.label }}
        </th>
      </tr>
    </thead>

    <tbody>
      <tr v-for="(row, index) in rows" :key="row.id ?? index" class="group relative">
        <td
          v-for="column in columns"
          :key="column.key"
          class="whitespace-nowrap px-3 group-hover:bg-surface-gray-1 group-[:not(:last-child)]:border-b group-[:not(:last-child)]:border-outline-gray-1 group-hover:first:rounded-l-4 group-hover:last:rounded-r-4"
          :class="[column.class, column.cellClass]"
          :style="{ height: `${rowHeight}px` }"
        >
          <slot :name="column.key" :row="row" :column="column" :index="index">
            {{ row[column.key] }}
          </slot>
        </td>
      </tr>
    </tbody>
  </table>
</template>
