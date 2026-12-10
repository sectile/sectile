import { registerProjectChoice } from "../../examples/component-events/register-project-choice"

export default defineNuxtPlugin(nuxtApp => {
  registerProjectChoice(nuxtApp.vueApp)
})
