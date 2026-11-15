<script setup lang="ts">
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  CanvasRenderer,
])

export interface SeriesData {
  name: string
  color: string
  data: number[]
}

const props = withDefaults(
  defineProps<{
    categories: string[]
    series: SeriesData[]
    height?: string
  }>(),
  {
    height: '240px',
  },
)

const chartRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

function renderChart(): void {
  if (!chartRef.value) return

  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value)
  }

  const seriesConfig = props.series.map((s) => ({
    name: s.name,
    type: 'line' as const,
    smooth: true,
    symbol: 'circle',
    symbolSize: 7,
    showSymbol: true,
    lineStyle: { width: 2.5, color: s.color },
    itemStyle: { color: '#ffffff', borderColor: s.color, borderWidth: 2 },
    areaStyle: {
      color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: `${s.color}35` },
        { offset: 1, color: `${s.color}05` },
      ]),
    },
    data: s.data,
  }))

  const option: echarts.EChartsCoreOption = {
    textStyle: {
      fontFamily: 'Kantumruy Pro, sans-serif',
    },
    grid: {
      top: 36,
      right: 16,
      bottom: 24,
      left: 36,
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#ffffff',
      borderColor: '#e2e8f0',
      borderWidth: 1,
      borderRadius: 8,
      padding: 10,
      extraCssText: 'box-shadow: 0 4px 12px rgba(15,23,42,0.08); font-family: "Kantumruy Pro", sans-serif;',
      textStyle: {
        color: '#0f172a',
        fontSize: 12,
      },
      axisPointer: {
        type: 'line',
        lineStyle: {
          color: '#cbd5e1',
          type: 'dashed',
        },
      },
    },
    legend: {
      top: 0,
      right: 0,
      icon: 'circle',
      textStyle: {
        fontSize: 12,
        color: '#64748b',
        fontFamily: 'Kantumruy Pro, sans-serif',
      },
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: props.categories,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#94a3b8',
        fontSize: 11,
      },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: {
        color: '#94a3b8',
        fontSize: 11,
      },
    },
    series: seriesConfig,
  }

  chartInstance.setOption(option, true)
}

onMounted(() => {
  renderChart()
  if (chartRef.value) {
    resizeObserver = new ResizeObserver(() => {
      chartInstance?.resize()
    })
    resizeObserver.observe(chartRef.value)
  }
})

watch(
  () => [props.categories, props.series],
  () => {
    renderChart()
  },
  { deep: true },
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chartInstance?.dispose()
  chartInstance = null
})
</script>

<template>
  <div ref="chartRef" class="chart-container" :style="{ height: props.height }"></div>
</template>

<style scoped>
.chart-container {
  width: 100%;
  min-height: 200px;
}
</style>
