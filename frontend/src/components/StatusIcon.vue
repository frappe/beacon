<script setup lang="ts">
import { TONES } from '@/status.ts'
import type { Status } from '@/types.ts'
import CircleAlert from '~icons/lucide/circle-alert'
import CircleCheck from '~icons/lucide/circle-check'
import CircleDashed from '~icons/lucide/circle-dashed'
import CircleMinus from '~icons/lucide/circle-minus'
import CircleX from '~icons/lucide/circle-x'
import Wrench from '~icons/lucide/wrench'

defineProps<{ status: Status }>()

const ICONS = {
  Operational: CircleCheck,
  Maintenance: Wrench,
  Degraded: CircleMinus,
  'Partial Outage': CircleAlert,
  'Major Outage': CircleX,
  Unknown: CircleDashed,
}
</script>

<template>
  <component
    :is="ICONS[status]"
    class="size-4 shrink-0 stroke-[2.25]"
    :class="TONES[status].ink"
    :aria-label="TONES[status].label"
  />
</template>
