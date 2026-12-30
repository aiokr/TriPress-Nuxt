/**
 * 代理 activities.tripper.press 的公开运动记录接口，按年份汇总跑步数据。
 * 上游接口不支持 CORS 且分页返回（cursor），因此在这里服务端拉取全部页面并缓存。
 */

interface ActivityItem {
  local_date?: string
  sport_type?: string
  distance_m?: number
}

interface ActivitiesPage {
  data?: {
    items?: ActivityItem[]
    nextCursor?: string | null
  }
}

export interface RunningYearStats {
  year: number
  count: number
  distance: number
}

const ACTIVITIES_API = 'https://activities.tripper.press/api/public/activities'
const SITE_TIME_ZONE = 'Asia/Shanghai'
const MAX_PAGES = 30

function getSiteCurrentYear(): number {
  return Number(new Intl.DateTimeFormat('en-US', {
    timeZone: SITE_TIME_ZONE,
    year: 'numeric',
  }).format(new Date()))
}

/** Garmin 的跑步类型包括 running、street_running、trail_running、treadmill_running 等 */
function isRunning(sportType?: string): boolean {
  return typeof sportType === 'string' && (sportType === 'running' || sportType.endsWith('_running'))
}

async function fetchAllActivities(): Promise<ActivityItem[]> {
  const items: ActivityItem[] = []
  let cursor: string | null = null

  for (let page = 0; page < MAX_PAGES; page++) {
    const result: ActivitiesPage = await $fetch<ActivitiesPage>(ACTIVITIES_API, {
      query: cursor ? { cursor } : undefined,
      headers: {
        accept: 'application/json',
        'user-agent': 'TripperPress/1.0 (+https://tripper.press)',
      },
      retry: 1,
      timeout: 10000,
    })
    const pageItems = result?.data?.items || []
    items.push(...pageItems)
    const nextCursor = result?.data?.nextCursor || null
    if (!nextCursor || nextCursor === cursor || pageItems.length === 0) break
    cursor = nextCursor
  }

  return items
}

const loadAllActivitiesCached = defineCachedFunction(fetchAllActivities, {
  name: 'activities-all',
  getKey: () => 'public',
  shouldBypassCache: () => process.env.NODE_ENV !== 'production',
  maxAge: 300,
  swr: true,
  staleMaxAge: 3600,
})

function summarizeYear(activities: ActivityItem[], year: number): RunningYearStats {
  const prefix = `${year}-`
  let count = 0
  let meters = 0
  for (const activity of activities) {
    if (!isRunning(activity.sport_type)) continue
    if (!activity.local_date?.startsWith(prefix)) continue
    count++
    meters += Number(activity.distance_m) || 0
  }
  return {
    year,
    count,
    distance: Number((meters / 1000).toFixed(2)),
  }
}

function parseYearQuery(raw: unknown): number {
  const value = Array.isArray(raw) ? raw[0] : raw
  const year = Number.parseInt(String(value ?? ''), 10)
  if (Number.isInteger(year) && year >= 2000 && year <= 2100) return year
  return getSiteCurrentYear()
}

export default defineEventHandler(async (event): Promise<RunningYearStats> => {
  const year = parseYearQuery(getQuery(event).year)
  try {
    const activities = await loadAllActivitiesCached()
    return summarizeYear(activities, year)
  } catch (error) {
    console.error('[activities] 无法从 activities.tripper.press 获取运动数据：', error)
    return { year, count: 0, distance: 0 }
  }
})
