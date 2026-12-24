export interface ColorPickerMessages {
  /** Saturation and brightness area. */
  readonly area: string
  readonly hue: string
  readonly alpha: string
  /** Text input of the color value. */
  readonly value: string
  /** Placeholder of the color value input, showing the current color in its format. */
  readonly example: (value: string) => string
  /** Shown when the text typed into the color value input is not a color. */
  readonly invalid: string
}

export const colorPickerMessages: ColorPickerMessages = {
  area: 'Color area',
  hue: 'Hue',
  alpha: 'Opacity',
  value: 'Color value',
  example: value => `e.g. ${value}`,
  invalid: 'Enter a valid color.',
}

export const colorPickerMessagesKo: ColorPickerMessages = {
  area: '색 영역',
  hue: '색조',
  alpha: '불투명도',
  value: '색상 값',
  example: value => `예: ${value}`,
  invalid: '올바른 색상 값을 입력하세요.',
}
