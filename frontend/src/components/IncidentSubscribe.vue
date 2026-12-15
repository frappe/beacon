<script setup lang="ts">
import { Button, Dialog, TextInput } from 'frappe-ui'
import { computed, ref } from 'vue'

import { feedUrl, post } from '@/api.ts'

const props = defineProps<{ publicId: string }>()

const feed = computed(() => new URL(feedUrl({ public_id: props.publicId }), location.origin).href)
const isOpen = ref(false)
const copied = ref(false)
const email = ref('')
const busy = ref(false)
const sent = ref(false)
const error = ref('')

const submit = async () => {
  busy.value = true
  error.value = ''

  try {
    await post('subscribe', { public_id: props.publicId, email: email.value })
    sent.value = true
  } catch (failure) {
    error.value = (failure as Error).message
  } finally {
    busy.value = false
  }
}

const copy = async () => {
  await navigator.clipboard.writeText(feed.value)
  copied.value = true
}
</script>

<template>
  <Button variant="solid" label="Subscribe" icon-left="lucide-bell" @click="isOpen = true" />

  <Dialog v-model:open="isOpen" title="Subscribe to updates" size="lg">
    <div class="flex flex-col gap-5">
      <div v-if="sent" class="flex items-center gap-2 text-base text-ink-gray-7">
        <span class="lucide-mail-check size-4 text-ink-green-6" aria-hidden="true" />
        Confirm the link we sent to {{ email }}
      </div>

      <form v-else class="flex flex-col gap-1.5" @submit.prevent="submit">
        <label for="subscribe-email" class="text-sm-medium text-ink-gray-7">Email</label>

        <div class="flex flex-col gap-3 sm:flex-row">
          <TextInput
            id="subscribe-email"
            v-model="email"
            class="sm:flex-1"
            type="email"
            required
            placeholder="you@example.com"
          />

          <Button type="submit" variant="solid" label="Subscribe" :loading="busy" />
        </div>

        <p v-if="error" class="text-sm text-ink-red-6">{{ error }}</p>
      </form>

      <div class="flex flex-col gap-1.5">
        <span class="text-sm-medium text-ink-gray-7">RSS feed</span>

        <div class="flex items-center gap-2 rounded-4 bg-surface-gray-2 py-1 pl-3 pr-1">
          <code class="min-w-0 flex-1 truncate font-mono text-sm text-ink-gray-8" v-text="feed" />

          <Button
            variant="ghost"
            :icon="copied ? 'lucide-check' : 'lucide-copy'"
            :tooltip="copied ? 'Copied' : 'Copy link'"
            :aria-label="copied ? 'Copied' : 'Copy link'"
            @click="copy"
          />
        </div>
      </div>
    </div>
  </Dialog>
</template>
