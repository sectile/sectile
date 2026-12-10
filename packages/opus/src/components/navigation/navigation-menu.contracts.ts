import type { Component } from "vue"
import type { RouteLocationRaw } from "vue-router"
import type { LinkPrefetchProps } from "../shared/link-component"

export interface NavigationMenuEntry extends LinkPrefetchProps {
  id: string
  label: string
  href?: string
  to?: RouteLocationRaw
  external?: boolean
  description?: string
  icon?: Component
  disabled?: boolean
  children?: readonly NavigationMenuEntry[]
}
