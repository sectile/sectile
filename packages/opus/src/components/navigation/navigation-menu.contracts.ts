import type { Component } from 'vue'
import type { LinkDestination, LinkPrefetchProps } from '../shared/link-component'

export interface NavigationMenuEntry extends LinkPrefetchProps {
  id: string
  label: string
  href?: string
  to?: LinkDestination
  external?: boolean
  description?: string
  icon?: Component
  disabled?: boolean
  children?: readonly NavigationMenuEntry[]
}
