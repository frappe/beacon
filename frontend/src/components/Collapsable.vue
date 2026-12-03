<script setup lang="ts">
import { ref, watch } from 'vue'

interface Props {
  headerCss?: string
  disabled?: boolean
  headless?: boolean
}

const props = defineProps<Props>()

const opened = defineModel<boolean>('opened', { default: false })
const clipped = ref(!opened.value)

watch(opened, () => {
  clipped.value = true
})

const toggle = () => {
  if (props.disabled) return

  opened.value = !opened.value
}
</script>

<template>
  <slot v-if="!headless" name="header" v-bind="{ opened, toggle }">
    <button
      type="button"
      class="flex items-center gap-2 text-left"
      :class="[disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer', headerCss]"
      :aria-expanded="opened"
      :disabled="disabled"
      @click="toggle"
    >
      <slot name="prefix" />
      <span
        class="lucide-chevron-up ml-auto size-4 shrink-0 transition-transform duration-300"
        :class="opened ? '' : 'rotate-180'"
      />
    </button>
  </slot>

  <div
    :inert="!opened"
    class="grid transition-[grid-template-rows] duration-300"
    :class="opened ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
    @transitionend.self="clipped = !opened"
  >
    <div :class="clipped && 'overflow-hidden'"><slot /></div>
  </div>
</template>
