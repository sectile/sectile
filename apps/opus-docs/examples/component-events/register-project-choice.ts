import type { App } from "vue"
import ProjectChoice from "./ProjectChoice.vue"

declare module "vue" {
  interface GlobalComponents {
    ProjectChoice: typeof ProjectChoice
  }
}

export function registerProjectChoice(app: App) {
  app.component("ProjectChoice", ProjectChoice)
}
