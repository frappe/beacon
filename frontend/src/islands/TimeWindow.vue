<script setup lang="ts">
import { Button, DateTimePicker } from 'frappe-ui'
import RefreshIcon from '~icons/lucide/refresh-cw'
import { pickerTime } from './api'

interface Props {
  loading?: boolean
}

// UTC From and To pickers. Refresh keeps the length of the window and moves it to end now.
const from = defineModel<string>('from', { required: true })
const to = defineModel<string>('to', { required: true })

defineProps<Props>()

const refresh = () => {
  const length = new Date(`${to.value}Z`).getTime() - new Date(`${from.value}Z`).getTime()
  const end = new Date()

  from.value = pickerTime(new Date(end.getTime() - length))
  to.value = pickerTime(end)
}
</script>

<template>
  <DateTimePicker
    v-model="from"
    class="w-48 max-sm:min-w-36 max-sm:flex-1"
    placeholder="From"
    format="D MMM, HH:mm [UTC]"
  />

  <DateTimePicker
    v-model="to"
    class="w-48 max-sm:min-w-36 max-sm:flex-1"
    placeholder="To"
    format="D MMM, HH:mm [UTC]"
  />

  <Button
    :icon="RefreshIcon"
    tooltip="Refresh"
    aria-label="Refresh"
    :loading="loading"
    @click="refresh"
  />
</template>
