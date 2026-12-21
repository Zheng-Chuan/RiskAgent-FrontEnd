export interface Measure {
  target: number
  status: 'pass' | 'below_target' | 'unverified'
  count?: number
  total?: number
  gap?: number
}
export interface Catalog {
  snapshot_id: string
  agentic: number
  graph: number
  distinct_content: number
  same_bytes_both: number
  path_conflicts: string[]
}
export type Report = Record<string, Measure>
