import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

import 'frappe-ui/style.css'
import '@/style.css'
import App from '@/App.vue'
import StatusPage from '@/pages/StatusPage.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: StatusPage },
    { path: '/history', component: () => import('@/pages/HistoryPage.vue') },
    {
      path: '/incidents/:publicId',
      component: () => import('@/pages/IncidentPage.vue'),
      props: true,
    },
    {
      path: '/subscription/:token',
      component: () => import('@/pages/SubscriptionPage.vue'),
      props: true,
    },
  ],
})

createApp(App).use(router).mount('#app')
