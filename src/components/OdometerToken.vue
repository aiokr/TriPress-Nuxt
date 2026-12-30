<template>
  <span
    v-if="token.type === 'separator'"
    class="odometer-sep"
    :class="`odometer-sep--${token.kind}`"
  >
    <span class="odometer-sep-inner">{{ token.text }}</span>
  </span>
  <span
    v-else
    class="odometer-digit"
    :style="{
      width: digitWidth,
      '--odometer-pos': normalizedPos,
      '--odometer-place': token.place,
    }"
  >
    <span class="odometer-strip">
      <span v-for="n in 30" :key="n" class="odometer-cell">{{ (n - 1) % 10 }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import type { OdometerTokenData } from '~/types/odometer'

const props = withDefaults(defineProps<{
  token: OdometerTokenData
  direction: 'up' | 'down'
  duration?: number
  stagger?: number
}>(), {
  duration: 700,
  stagger: 45,
})

const offset = ref(props.token.digit ?? 0)
let rafId: number | null = null

const normalizedPos = computed(() => 10 + (((offset.value % 10) + 10) % 10))

// Odometer 使用比例数字：1 比其它数字窄，宽度切换时平滑过渡，避免 1 两侧留空
const digitWidth = computed(() => (props.token.digit === 1 ? '0.48em' : '0.63em'))

function backOut(t: number, c: number) {
  const u = t - 1
  return 1 + (c + 1) * u * u * u + c * u * u
}

function cancelAnimation() {
  if (rafId != null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

function snapToDigit(digit: number) {
  cancelAnimation()
  offset.value = digit
}

watch(() => props.token.digit, (newDigit) => {
  if (newDigit == null) return
  if (typeof window === 'undefined') {
    snapToDigit(newDigit)
    return
  }

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (reduceMotion || document.hidden) {
    snapToDigit(newDigit)
    return
  }

  // 动画中途有新值：从当前插值位置继续滚向最新数字，不跳回旧值
  const currentMod = ((offset.value % 10) + 10) % 10
  const delta = props.direction === 'up'
    ? (newDigit - currentMod + 10) % 10
    : -(((currentMod - newDigit) % 10 + 10) % 10)

  if (Math.abs(delta) < 1e-6) {
    snapToDigit(newDigit)
    return
  }

  cancelAnimation()
  const fromOffset = offset.value
  const toOffset = fromOffset + delta
  const delay = props.token.place * props.stagger
  const duration = props.duration
  const startTime = performance.now()

  const step = (now: number) => {
    const elapsed = now - startTime
    if (elapsed < delay) {
      rafId = requestAnimationFrame(step)
      return
    }
    const t = Math.min((elapsed - delay) / duration, 1)
    offset.value = fromOffset + (toOffset - fromOffset) * backOut(t, 0.66)
    if (t < 1) {
      rafId = requestAnimationFrame(step)
    } else {
      offset.value = newDigit
      rafId = null
    }
  }
  rafId = requestAnimationFrame(step)
})

onBeforeUnmount(cancelAnimation)
</script>

<style scoped>
.odometer-digit {
  --odometer-line: 1.12em;
  display: inline-block;
  position: relative;
  height: var(--odometer-line);
  line-height: var(--odometer-line);
  vertical-align: baseline;
  font-variant-numeric: proportional-nums lining-nums;
  clip-path: inset(0 -0.5em);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%);
  mask-image: linear-gradient(to bottom, transparent 0%, #000 18%, #000 82%, transparent 100%);
  transition: width 700ms cubic-bezier(0.4, 0, 0.2, 1);
  transition-delay: calc(var(--odometer-place, 0) * 45ms);
}

.odometer-strip {
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translate3d(0, calc(-1.12em * var(--odometer-pos, 0)), 0);
  will-change: transform;
}

.odometer-cell {
  display: block;
  height: 1.12em;
  line-height: 1.12em;
}

.odometer-sep {
  display: inline-block;
  height: 1.12em;
  line-height: 1.12em;
  overflow: hidden;
  text-align: center;
  vertical-align: baseline;
  transition: width 700ms cubic-bezier(0.4, 0, 0.2, 1), opacity 700ms cubic-bezier(0.4, 0, 0.2, 1);
}

.odometer-sep-inner {
  display: inline-block;
  width: 0.32em;
  text-align: center;
}

.odometer-token-enter-from,
.odometer-token-leave-to {
  width: 0 !important;
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .odometer-digit,
  .odometer-sep {
    transition-duration: 1ms;
    transition-delay: 0ms;
  }
}
</style>
