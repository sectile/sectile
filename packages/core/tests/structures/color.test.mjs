import assert from 'node:assert/strict'
import test from 'node:test'
import {
  OKLCH_CHROMA_LIMIT,
  OKLCH_GAMUT_ITERATIONS,
  deviceCmykToSrgb,
  hslToHsv,
  hslToSrgb,
  hsvToHsl,
  hsvToSrgb,
  oklchToSrgb,
  reduceOklchChroma,
  rgba8ToSrgb,
  srgbContrastRatio,
  srgbRelativeLuminance,
  srgbToDeviceCmyk,
  srgbToHsl,
  srgbToHsv,
  srgbToOklch,
  srgbToRgba8,
  tryCreateRgba8,
} from '../../.verification-dist/structures/color.js'
import { MAX_COLOR_TEXT_CODE_UNITS, formatColorText, parseColorText } from '../../.verification-dist/editing/color-text.js'

test('normalized color models preserve RGBA8 across bounded deterministic samples', () => {
  let seed = 0x9e3779b9
  for (let index = 0; index < 2_048; index += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const value = { red: seed & 255, green: seed >>> 8 & 255, blue: seed >>> 16 & 255, alpha: seed >>> 24 & 255 }
    const srgb = rgba8ToSrgb(value)
    assert.deepEqual(srgbToRgba8(srgb), value)
    assertChannelsNear(srgbToRgba8(hsvToSrgb(srgbToHsv(srgb))), value, 1)
    assertChannelsNear(srgbToRgba8(hslToSrgb(srgbToHsl(srgb))), value, 1)
    assertChannelsNear(srgbToRgba8(deviceCmykToSrgb(srgbToDeviceCmyk(srgb))), value, 1)
    const oklch = oklchToSrgb(srgbToOklch(srgb))
    assert.equal(oklch.ok, true)
    assertChannelsNear(srgbToRgba8(oklch.value), value, 1)
  }
})

test('contrast ratios agree with the published values of WCAG 2', () => {
  const color = (hex) => rgba8ToSrgb(parseColorText(hex).value)
  const near = (first, second, expected) => {
    const ratio = srgbContrastRatio(color(first), color(second))
    assert.ok(Math.abs(ratio - expected) < 0.005, `${first} on ${second}: ${ratio}`)
    assert.equal(srgbContrastRatio(color(second), color(first)), ratio)
  }
  assert.equal(srgbRelativeLuminance(color('#000')), 0)
  assert.ok(Math.abs(srgbRelativeLuminance(color('#fff')) - 1) < 1e-12)
  near('#000', '#fff', 21)
  near('#fff', '#fff', 1)
  // The lightest gray that is text on white, the next one that is not, and the three primaries.
  near('#767676', '#fff', 4.54)
  near('#777', '#fff', 4.48)
  near('#f00', '#fff', 4)
  near('#0f0', '#fff', 1.37)
  near('#00f', '#fff', 8.59)
})

test('contrast stays from 1 through 21 and grows with the distance in luminance', () => {
  const levels = [0, 51, 102, 153, 204, 255]
  const colors = levels.flatMap(red => levels.flatMap(green => levels.map(blue => rgba8ToSrgb({ red, green, blue, alpha: 255 }))))
  const luminance = colors.map(srgbRelativeLuminance)
  // The definition, written from the text of the standard.
  const channel = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  colors.forEach((color, index) => {
    const expected = 0.2126 * channel(color.red) + 0.7152 * channel(color.green) + 0.0722 * channel(color.blue)
    assert.ok(Math.abs(luminance[index] - expected) < 1e-12)
  })
  const order = colors.map((_, index) => index).sort((first, second) => luminance[first] - luminance[second])
  for (const from of [order[0], order[order.length >> 1], order.at(-1)]) {
    let last = 0
    for (const index of [...order].sort((first, second) => Math.abs(luminance[first] - luminance[from]) - Math.abs(luminance[second] - luminance[from]))) {
      const ratio = srgbContrastRatio(colors[from], colors[index])
      assert.ok(ratio >= 1 && ratio <= 21 + 1e-9)
      if (luminance[index] >= luminance[from]) {
        assert.ok(ratio >= last - 1e-12)
        last = ratio
      }
    }
  }
})

test('OKLCH gamut policy is explicit and reduction work is fixed', () => {
  const outside = { lightness: 0.8, chroma: 0.5, hue: 120, alpha: 1 }
  assert.equal(oklchToSrgb(outside).error.code, 'color-out-of-gamut')
  assert.equal(oklchToSrgb(outside, 'clip').ok, true)
  assert.equal(oklchToSrgb(outside, 'reduce-chroma').ok, true)
  assert.equal(OKLCH_GAMUT_ITERATIONS, 12)
})

test('less chroma is the whole answer of a color that sRGB cannot show', () => {
  const visible = { lightness: 0.6, chroma: 0.05, hue: 200, alpha: 0.5 }
  assert.deepEqual(reduceOklchChroma(visible).value, visible)
  for (let hue = 0; hue <= 360; hue += 15) {
    for (const lightness of [0, 0.2, 0.5, 0.8, 1]) {
      const { value } = reduceOklchChroma({ lightness, chroma: 0.4, hue, alpha: 1 }), label = `${lightness} ${hue}`
      assert.deepEqual([value.lightness, value.hue, value.alpha], [lightness, hue, 1], label)
      assert.equal(reduceOklchChroma(value).value.chroma, value.chroma, label)
      assert.deepEqual(reduceOklchChroma({ ...value, chroma: 7 }).value, value, label)
      const color = oklchToSrgb({ lightness, chroma: 0.4, hue, alpha: 1 }, 'reduce-chroma').value
      assert.ok([color.red, color.green, color.blue].every((channel) => channel >= 0 && channel <= 1), label)
      if (lightness === 0 || lightness === 1) assert.deepEqual(srgbToRgba8(color), { red: 255 * lightness, green: 255 * lightness, blue: 255 * lightness, alpha: 255 }, label)
      else assert.ok(!oklchToSrgb({ ...value, chroma: value.chroma + 0.001 }).ok, label)
    }
  }
  assert.equal(OKLCH_CHROMA_LIMIT, 0.4)
  assert.equal(reduceOklchChroma({ ...visible, hue: Number.NaN }).ok, false)
})

test('HSL and HSV take each other over without a loss of the hue', () => {
  for (const [hsl, hsv] of [
    [{ hue: 210, saturation: 0.5, lightness: 0.4, alpha: 1 }, { hue: 210, saturation: 2 / 3, value: 0.6, alpha: 1 }],
    [{ hue: 77, saturation: 0, lightness: 0.5, alpha: 0.5 }, { hue: 77, saturation: 0, value: 0.5, alpha: 0.5 }],
    [{ hue: 360, saturation: 0, lightness: 1, alpha: 1 }, { hue: 360, saturation: 0, value: 1, alpha: 1 }],
    [{ hue: 12, saturation: 0, lightness: 0, alpha: 1 }, { hue: 12, saturation: 0, value: 0, alpha: 1 }],
  ]) {
    for (const [actual, expected] of [[hslToHsv(hsl), hsv], [hsvToHsl(hsv), hsl]]) {
      assert.equal(actual.hue, expected.hue)
      for (const name of Object.keys(expected)) assert.ok(Math.abs(actual[name] - expected[name]) < 1e-12, name)
    }
  }
})

test('narrow color text grammar gives every color back exactly', () => {
  for (const format of ['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch']) {
    for (let step = 0; step < 6_000; step += 1) {
      const value = { red: step * 7_919 % 256, green: step * 104_729 % 251, blue: step * 1_299_709 % 253, alpha: step % 256 }
      const text = formatColorText(value, format)
      assert.deepEqual(parseColorText(text.value).value, value, text.value)
    }
  }
  assert.equal(parseColorText('red').error.code, 'color-text-invalid')
  assert.equal(parseColorText('color(display-p3 1 0 0)').error.code, 'color-text-invalid')
  assert.equal(parseColorText('x'.repeat(MAX_COLOR_TEXT_CODE_UNITS + 1)).error.code, 'color-text-invalid')
})

test('a color text is limited to sRGB as a native color field limits it', () => {
  for (const [text, hex] of [
    ['oklch(80% 0.5 120)', '#a2d800'], ['oklch(62.8% 0.25768 29.23)', '#ff0000'], ['oklch(0.628 0.25768 29.23deg)', '#ff0000'],
    ['oklch(150% 0 0)', '#ffffff'], ['oklch(-10% 0.2 0)', '#070000'], ['oklch(100% 0.3 264)', '#93f1ff'], ['oklch(50% -1 90)', '#636363'],
    ['hsl(30 150% 30%)', '#994d00'], ['hsl(0 -5% 50%)', '#808080'], ['hsl(0 0% 180%)', '#ffffff'], ['hsl(-240 100% 50%)', '#00ff00'],
    ['rgb(300 -5 0)', '#ff0000'], ['rgb(120%, 0%, 50%)', '#ff0080'], ['RGB(1, 2, 3, 200%)', '#010203'], ['rgb(1 2 3 / -1)', '#01020300'],
    ['hsv(120 100% 100%)', '#00ff00'], ['device-cmyk(100% 0% 0% 0%)', '#00ffff'],
  ]) assert.equal(formatColorText(parseColorText(text).value).value, hex, text)
  for (const text of [
    'hsv(0 101% 50%)', 'device-cmyk(0% 0% 0% 101%)', 'oklch(50% 1e999 0)', `oklch(50% ${'9'.repeat(150)} 0)`, 'rgb(1.5 2 3)', 'rgb(1 2)', 'rgb(1 2 3 4)',
    'rgb(1, 2 3)', 'rgb(1 2 3 / )', 'hsl(0 50 50)', '#12345', '# 123', 'rgb 1 2 3', 'rgb(1 2 3', '',
  ]) assert.equal(parseColorText(text).error?.code, 'color-text-invalid', text)
})

test('a channel that lies between two bytes goes to the higher one', () => {
  // The same formula as in CSS Color 4, in whole numbers of a thirtieth of a hundredth of a hundredth.
  const unit = 30 * 100 * 100
  for (let hue = 0; hue < 360; hue += 1) for (const [saturation, lightness] of [[100, 50], [50, 50], [100, 30], [33, 45], [10, 95], [1, 1]]) {
    const channels = [0, 240, 120].map((turn) => {
      const place = (hue + turn) % 360, slope = Math.max(-30, Math.min(place - 90, 270 - place, 30))
      return lightness * 3000 - saturation * Math.min(lightness, 100 - lightness) * slope
    })
    const text = `hsl(${hue} ${saturation}% ${lightness}%)`, { red, green, blue } = parseColorText(text).value
    assert.deepEqual([red, green, blue], channels.map((channel) => Math.floor((channel * 255 * 2 + unit) / (unit * 2))), text)
  }
})

test('RGBA8 rejects fractional and out-of-range channels', () => {
  assert.equal(tryCreateRgba8(0.5, 0, 0).error.code, 'color-channel-out-of-range')
  assert.equal(tryCreateRgba8(0, 0, 256).error.code, 'color-channel-out-of-range')
})

function assertChannelsNear(actual, expected, tolerance) {
  for (const channel of ['red', 'green', 'blue', 'alpha']) assert.ok(Math.abs(actual[channel] - expected[channel]) <= tolerance, `${channel}: ${actual[channel]} vs ${expected[channel]}`)
}
