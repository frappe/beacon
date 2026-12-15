<script setup lang="ts">
import { Button, Tooltip, useColorScheme } from 'frappe-ui'
import { watch } from 'vue'
import { useCall } from '@/api.ts'
import type { StatusData } from '@/types.ts'
import logo from '../../beacon/public/images/frappe-cloud.svg'

const { colorScheme, resolvedColorScheme, setColorScheme, toggleColorScheme } = useColorScheme()

if (colorScheme.value === 'system') setColorScheme('light')

const { data } = useCall<StatusData>('get_status')

watch(data, (value) => {
  document.title = value?.title ?? 'Status'
})
</script>

<template>
  <main class="mx-auto box-content max-w-[850px] px-4 pb-16 pt-4 sm:px-6 sm:pt-6">
    <header class="mb-6 flex h-7 items-center justify-between gap-3">
      <RouterLink to="/" class="flex min-w-0 items-center gap-2 text-lg-semibold text-ink-gray-9">
        <img :src="logo" alt="" class="size-6 shrink-0" />
        <span class="truncate">{{ data?.title ?? 'Status' }}</span>
      </RouterLink>

      <span class="flex shrink-0 items-center gap-2">
        <span id="header-actions" class="contents" />

        <Button label="History" icon-left="lucide-history" :route="{ path: '/history' }" />

        <Tooltip :text="resolvedColorScheme === 'dark' ? 'Light theme' : 'Dark theme'">
          <Button
            variant="ghost"
            :icon="resolvedColorScheme === 'dark' ? 'lucide-sun' : 'lucide-moon'"
            :aria-label="resolvedColorScheme === 'dark' ? 'Light theme' : 'Dark theme'"
            @click="toggleColorScheme"
          />
        </Tooltip>
      </span>
    </header>

    <RouterView />
  </main>
</template>
