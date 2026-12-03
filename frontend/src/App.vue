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
  <div class="mx-auto box-content max-w-[850px] px-6 pb-16 pt-6">
    <header class="mb-6 flex h-7 items-center justify-between">
      <RouterLink to="/" class="flex items-center gap-2 text-base-semibold text-ink-gray-9">
        <img :src="logo" alt="" class="size-6" />
        {{ data?.title ?? 'Status' }}
      </RouterLink>

      <span class="flex items-center gap-2">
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

    <main>
      <RouterView />
    </main>
  </div>
</template>
