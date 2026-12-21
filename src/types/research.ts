export type QueryMode = 'ask' | 'graph' | 'wiki' | 'compare' | 'adaptive'
export interface Answer {
  label: string
  text: string
  runId: string
  blocked: boolean
  reason: string
  citations: { id: string; source: string; location: string; excerpt: string }[]
}
