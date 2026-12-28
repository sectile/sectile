/** How a chart gets from one projection to the next. What it shows on the way is a frame, which `./frame` describes. */
export { createChartMotionPlanner } from './internal/motion/motion-planner.js'
export type {
  ChartMotion,
  ChartMotionContext,
  ChartMotionKind,
  ChartMotionOptions,
  ChartMotionPlanner,
} from './internal/motion/motion-planner.js'
