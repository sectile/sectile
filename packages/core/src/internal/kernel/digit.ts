/** The value of an ASCII, fullwidth, Arabic-Indic (U+0660) or Extended Arabic-Indic (U+06F0) digit, which keyboards of any locale type, or -1. */
export function digitValue(unit: number): number {
  return unit >= 48 && unit <= 57 ? unit - 48
    : unit >= 0xff10 && unit <= 0xff19 ? unit - 0xff10
    : unit >= 0x660 && unit <= 0x669 ? unit - 0x660
    : unit >= 0x6f0 && unit <= 0x6f9 ? unit - 0x6f0 : -1
}
