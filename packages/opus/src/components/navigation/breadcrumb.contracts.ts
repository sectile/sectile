import type { Component } from 'vue'
import type { LinkDestination } from '../shared/link-component'

export interface BreadcrumbItem {
  readonly label: string
  readonly href?: string
  readonly to?: LinkDestination
  readonly icon?: Component
}
