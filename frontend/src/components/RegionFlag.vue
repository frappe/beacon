<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ title: string; small?: boolean }>()

const COUNTRIES: Record<string, string> = {
  mumbai: 'in',
  bahrain: 'bh',
  frankfurt: 'de',
  virginia: 'us',
  singapore: 'sg',
}

const US_STRIPES = Array.from({ length: 7 }, (_, index) => index * (40 / 13))

const US_STARS = Array.from({ length: 20 }, (_, index) => ({
  x: 1.6 + (index % 5) * 2.6,
  y: 1.4 + Math.floor(index / 5) * 2.4,
}))

const SG_STARS = [0, 72, 144, 216, 288].map((angle) => ({
  x: 9.6 + Math.sin((angle * Math.PI) / 180) * 1.5,
  y: 5 - Math.cos((angle * Math.PI) / 180) * 1.5,
}))

const country = computed(() => {
  const city = Object.keys(COUNTRIES).find((name) => props.title.toLowerCase().includes(name))

  return city && COUNTRIES[city]
})
</script>

<template>
  <svg
    v-if="country"
    class="shrink-0 ring-1 ring-outline-gray-2"
    :class="small ? 'h-3 w-4 rounded-[2px]' : 'h-3.5 w-5 rounded-[3px]'"
    viewBox="0 0 30 20"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <template v-if="country === 'in'">
      <rect width="30" height="20" fill="#ffffff" />
      <rect width="30" height="6.67" fill="#ff9933" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <circle cx="15" cy="10" r="2.4" fill="none" stroke="#000080" stroke-width="0.6" />
      <circle cx="15" cy="10" r="0.6" fill="#000080" />
    </template>

    <template v-else-if="country === 'bh'">
      <rect width="30" height="20" fill="#ce1126" />
      <polygon
        points="0,0 8,0 11,2 8,4 11,6 8,8 11,10 8,12 11,14 8,16 11,18 8,20 0,20"
        fill="#ffffff"
      />
    </template>

    <template v-else-if="country === 'de'">
      <rect width="30" height="6.67" fill="#000000" />
      <rect y="6.67" width="30" height="6.67" fill="#dd0000" />
      <rect y="13.33" width="30" height="6.67" fill="#ffce00" />
    </template>

    <template v-else-if="country === 'us'">
      <rect width="30" height="20" fill="#ffffff" />
      <rect v-for="top in US_STRIPES" :key="top" :y="top" width="30" height="1.54" fill="#b22234" />
      <rect width="13" height="10.77" fill="#3c3b6e" />
      <circle
        v-for="star in US_STARS"
        :key="`${star.x}-${star.y}`"
        :cx="star.x"
        :cy="star.y"
        r="0.45"
        fill="#ffffff"
      />
    </template>

    <template v-else-if="country === 'sg'">
      <rect width="30" height="20" fill="#ffffff" />
      <rect width="30" height="10" fill="#ef3340" />
      <circle cx="6" cy="5" r="3.3" fill="#ffffff" />
      <circle cx="7.3" cy="5" r="3" fill="#ef3340" />
      <circle
        v-for="star in SG_STARS"
        :key="star.x"
        :cx="star.x"
        :cy="star.y"
        r="0.5"
        fill="#ffffff"
      />
    </template>
  </svg>
</template>
