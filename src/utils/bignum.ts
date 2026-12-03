import Decimal from '../vendor/break_eternity/break_eternity.js'

export { Decimal }

function groupInteger(text: string): string {
  const [int, frac] = text.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac === undefined ? grouped : `${grouped}.${frac}`
}

function formatScientific(value: Decimal, decimals: number): string {
  if (value.layer <= 1) {
    return `${Number(value.m).toFixed(decimals)}e${value.e}`
  }
  // layer >= 2 时指数本身已是超大数，交给 break_eternity 自带的多层显示。
  return value.toStringWithDecimalPlaces(decimals)
}

export function formatDecimal(value: Decimal, decimals: number): string {
  if (!value.isFinite()) return value.toString()
  const abs = value.abs()
  if (abs.eq(0)) return (0).toFixed(decimals)
  if (abs.lt(1e-3) || abs.gte(1e6) || value.layer > 0) {
    return formatScientific(value, decimals)
  }
  return groupInteger(value.toFixed(decimals))
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  if (s < 60) return `${s}秒`
  const days = Math.floor(s / 86_400)
  const hours = Math.floor((s % 86_400) / 3_600)
  const minutes = Math.floor((s % 3_600) / 60)
  const seconds = s % 60
  if (days > 0) return hours > 0 ? `${days}天${hours}小时` : `${days}天`
  if (hours > 0) return minutes > 0 ? `${hours}小时${minutes}分` : `${hours}小时`
  return seconds > 0 ? `${minutes}分${seconds}秒` : `${minutes}分`
}
