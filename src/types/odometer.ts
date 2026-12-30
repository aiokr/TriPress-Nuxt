export interface OdometerTokenData {
  type: 'digit' | 'separator'
  key: string
  text: string
  place: number
  digit?: number
  kind?: 'group' | 'decimal' | 'minus'
}
