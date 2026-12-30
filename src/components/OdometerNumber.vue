<template>
  <span class="odometer">
    <span class="odometer-visual" aria-hidden="true">
      <TransitionGroup name="odometer-token" tag="span" class="odometer-tokens">
        <OdometerToken
          v-for="token in tokens"
          :key="token.key"
          :token="token"
          :direction="direction"
        />
      </TransitionGroup>
    </span>
    <span class="sr-only" aria-live="polite">{{ formatted }}</span>
  </span>
</template>

<script setup lang="ts">
import type { OdometerTokenData } from '~/types/odometer'

const props = withDefaults(defineProps<{
  value?: number | null
  decimals?: number
}>(), {
  value: 0,
  decimals: 0,
})

const formatter = computed(() => new Intl.NumberFormat('en-US', {
  minimumFractionDigits: props.decimals,
  maximumFractionDigits: props.decimals,
}))

const numericValue = computed(() => {
  const n = Number(props.value ?? 0)
  return Number.isFinite(n) ? n : 0
})

const formatted = computed(() => formatter.value.format(numericValue.value))

const direction = ref<'up' | 'down'>('up')
watch(numericValue, (next, previous) => {
  if (next > previous) direction.value = 'up'
  else if (next < previous) direction.value = 'down'
})

const tokens = computed<OdometerTokenData[]>(() => {
  const value = numericValue.value
  const parts = formatter.value.formatToParts(value)
  const totalDigits = parts.reduce(
    (n, part) => n + (part.type === 'integer' || part.type === 'fraction' ? part.value.length : 0),
    0,
  )

  const result: OdometerTokenData[] = []
  let digitsSeen = 0
  for (const part of parts) {
    if (part.type === 'integer' || part.type === 'fraction') {
      for (const ch of part.value) {
        digitsSeen++
        const place = totalDigits - digitsSeen
        result.push({
          type: 'digit',
          key: `digit-${place}`,
          text: ch,
          digit: Number(ch),
          place,
        })
      }
    } else if (part.type === 'group') {
      const remaining = totalDigits - digitsSeen
      result.push({
        type: 'separator',
        key: `group-${remaining}`,
        text: part.value,
        place: remaining,
        kind: 'group',
      })
    } else if (part.type === 'decimal') {
      result.push({
        type: 'separator',
        key: 'decimal',
        text: part.value,
        place: props.decimals,
        kind: 'decimal',
      })
    } else if (part.type === 'minusSign') {
      result.push({
        type: 'separator',
        key: 'minus',
        text: part.value,
        place: totalDigits,
        kind: 'minus',
      })
    }
  }
  return result
})
</script>

<style scoped>
.odometer {
  display: inline-flex;
  align-items: baseline;
  font-variant-numeric: proportional-nums lining-nums;
}

.odometer-visual {
  display: inline-flex;
  align-items: baseline;
}

.odometer-tokens {
  display: inline-flex;
  align-items: baseline;
}
</style>
