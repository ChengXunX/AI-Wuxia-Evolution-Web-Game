import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import { vTooltip } from './directives/tooltip'

const pinia = createPinia()

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      component: () => import('./components/GameLayout.vue'),
    },
    {
      path: '/config',
      component: () => import('./components/ConfigWizard.vue'),
    },
  ],
})

// 路由守卫：检测是否首次访问
router.beforeEach((to, _from, next) => {
  const isConfigured = localStorage.getItem('wuxia_configured') === 'true'

  // 如果未配置AI且不是在配置页面，强制跳转到配置页面
  if (!isConfigured && to.path !== '/config') {
    next('/config')
  } else {
    next()
  }
})

const app = createApp(App)
app.use(pinia)
app.use(router)
app.directive('tooltip', vTooltip)
app.mount('#app')
