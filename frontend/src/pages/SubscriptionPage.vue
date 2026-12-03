<script setup lang="ts">
import { Button } from 'frappe-ui'
import { ref } from 'vue'
import { useRoute } from 'vue-router'

import { post } from '@/api.ts'

const props = defineProps<{ token: string }>()

const action = useRoute().query.action === 'unsubscribe' ? 'unsubscribe' : 'confirm'
const stopping = action === 'unsubscribe'
const incidentUrl = ref('')
const error = ref('')
const saving = ref(false)

const save = async () => {
  saving.value = true

  try {
    incidentUrl.value = await post<string>('change_subscription', { token: props.token, action })
  } catch (failure) {
    error.value = (failure as Error).message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="flex flex-col items-center gap-2 py-16 text-center">
    <span
      class="mb-2 size-5 text-ink-gray-4"
      :class="stopping ? 'lucide-bell-off' : 'lucide-bell'"
      aria-hidden="true"
    />

    <template v-if="error">
      <h1 class="text-base-medium text-ink-gray-8">Link not valid</h1>
      <p class="text-sm text-ink-gray-6">
        {{ error === 'Not found' ? 'This link is not valid.' : error }}
      </p>
    </template>

    <template v-else-if="incidentUrl">
      <h1 class="text-base-medium text-ink-gray-8">
        {{ stopping ? 'Updates stopped' : 'You’re subscribed' }}
      </h1>

      <p class="text-sm text-ink-gray-6">
        {{ stopping ? 'You will not get more updates for this incident.' : 'You will get an email for each update.' }}
      </p>

      <Button
        class="mt-2"
        label="Open the incident"
        icon-right="lucide-arrow-right"
        :href="incidentUrl"
      />
    </template>

    <template v-else>
      <h1 class="text-base-medium text-ink-gray-8">
        {{ stopping ? 'Stop updates for this incident?' : 'Get updates for this incident?' }}
      </h1>

      <!-- A link scanner opens the page but does not click, so nothing changes until a person does. -->
      <Button
        class="mt-2"
        variant="solid"
        :label="stopping ? 'Stop updates' : 'Confirm updates'"
        :loading="saving"
        @click="save"
      />
    </template>
  </section>
</template>
