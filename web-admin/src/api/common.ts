import request from '@/utils/http'

export interface HealthCheckEntry {
  status?: string
}

export interface HealthReadyResponse {
  status?: string
  checks?: Record<string, HealthCheckEntry>
}

/**
 * 探测后端就绪状态（API、MySQL、Redis）
 */
export function fetchHealthReady() {
  return request.get<HealthReadyResponse>({
    url: '/common/health/ready',
    showErrorMessage: false
  })
}
