import { writable } from 'svelte/store'
import type { Route } from './types'

const routeTitles: Record<string, string> = {
  home: 'Fieldnotes · 慢下来，读一点',
  stories: '故事库 · Fieldnotes',
  story: '故事 · Fieldnotes',
  system: '恢复系统 · Fieldnotes',
  'not-found': '页面未找到 · Fieldnotes',
}

export function parseRoute(pathname = window.location.pathname): Route {
  const normalized = pathname.replace(/\/+$/, '') || '/'

  if (normalized === '/') {
    return {
      name: 'home',
      path: '/',
      title: routeTitles.home,
      params: {},
    }
  }

  if (normalized === '/stories') {
    return {
      name: 'stories',
      path: '/stories',
      title: routeTitles.stories,
      params: {},
    }
  }

  const storyMatch = normalized.match(/^\/stories\/([^/]+)$/)
  if (storyMatch) {
    return {
      name: 'story',
      path: normalized,
      title: routeTitles.story,
      params: { id: decodeURIComponent(storyMatch[1]) },
    }
  }

  if (normalized === '/system') {
    return {
      name: 'system',
      path: '/system',
      title: routeTitles.system,
      params: {},
    }
  }

  return {
    name: 'not-found',
    path: normalized,
    title: routeTitles['not-found'],
    params: {},
  }
}

export const currentRoute = writable<Route>(parseRoute())
