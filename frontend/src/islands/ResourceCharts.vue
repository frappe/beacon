<script setup lang="ts">
import { Alert, useCall } from 'frappe-ui'
import { NumberCard } from 'frappe-ui/charts'
import { computed, reactive, watch } from 'vue'
import { type BeaconChart, type ChartData, type ChartListing, chartSummary, methodUrl } from './api'
import ChartPanel from './ChartPanel.vue'

interface Props {
  name: string
  start: string
  end: string
  keyOnly?: boolean
  // The charts that the alert rule names. With keyOnly they show as trends before the key numbers.
  chartKeys?: string[]
}

interface ListingParams {
  start: string
  end: string
}

const props = withDefaults(defineProps<Props>(), {
  keyOnly: false,
  chartKeys: () => [],
})
const emit = defineEmits<{ count: [count: number] }>()

const results = reactive<Record<string, ChartData | null>>({})

const listing = useCall<ChartListing, ListingParams>({
  url: computed(() => methodUrl('Beacon Resource', props.name, 'get_charts')),
  params: () => ({ start: props.start, end: props.end }),
  refetch: true,
})

const charts = computed(() => listing.data?.charts || [])

const named = computed(() =>
  props.chartKeys
    .map((key) => charts.value.find((chart) => chart.name === key))
    .filter((chart): chart is BeaconChart => Boolean(chart)),
)

const shown = computed(() =>
  charts.value.filter(
    (chart) => !props.keyOnly || (chart.is_key_chart && !props.chartKeys.includes(chart.name)),
  ),
)

// The Overview hides an empty resource section once the listing tells it no chart applies.
watch(
  () => (listing.data ? named.value.length + shown.value.length : null),
  (count) => count !== null && emit('count', count),
  { immediate: true },
)

const sections = computed(() => {
  const bySection: Record<string, BeaconChart[]> = {}

  for (const chart of shown.value) {
    const section = chart.section || 'Other'

    bySection[section] = [...(bySection[section] ?? []), chart]
  }

  return Object.entries(bySection)
})
</script>

<template>
  <div class="flex flex-col text-ink-gray-8 empty:hidden" :class="keyOnly ? 'gap-4' : 'gap-6'">
    <Alert
      v-if="listing.error"
      theme="red"
      title="The charts did not load."
      :description="listing.error.message"
      :primary-action="{ label: 'Try again', onClick: () => void listing.reload() }"
    />

    <p v-else-if="listing.data && !shown.length && !keyOnly" class="text-sm text-ink-gray-5">
      No chart applies to this resource type.
    </p>

    <template v-else-if="keyOnly">
      <div v-if="named.length" class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <ChartPanel
          v-for="chart in named"
          :key="chart.name"
          :resource="name"
          :chart="chart"
          :start="start"
          :end="end"
          :alerts="listing.data?.alerts"
        />
      </div>

      <div
        v-if="shown.length"
        class="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]"
      >
        <ChartPanel
          v-for="chart in shown"
          :key="chart.name"
          summary
          :resource="name"
          :chart="chart"
          :start="start"
          :end="end"
        />
      </div>
    </template>

    <template v-else-if="shown.length">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <NumberCard
          v-for="chart in charts.filter((chart) => chart.is_key_chart)"
          :key="chart.name"
          v-bind="chartSummary(chart, results[chart.name])"
        />
      </div>

      <section v-for="[ section, items ] in sections" :key="section" class="flex flex-col gap-3">
        <h2 class="text-lg-semibold">{{ section }}</h2>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ChartPanel
            v-for="chart in items"
            :key="chart.name"
            :resource="name"
            :chart="chart"
            :start="start"
            :end="end"
            :alerts="listing.data?.alerts"
            @data="results[chart.name] = $event"
          />
        </div>
      </section>
    </template>
  </div>
</template>
