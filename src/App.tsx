import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Routes, Route } from 'react-router'
import { Workbench } from '@/components/layout/workbench'
import { EvalPage } from '@/pages/eval-page'
import { DataPage } from '@/pages/data-page'
import { ResearchPage } from '@/pages/research-page'

const WorkspacePage = lazy(() =>
  import('@/pages/workspace-page').then((m) => ({ default: m.WorkspacePage })),
)

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status">正在打开工作台…</p>}>
        <Routes>
          <Route element={<Workbench />}>
            <Route index element={<WorkspacePage />} />
            <Route path="workspace" element={<WorkspacePage />} />
            <Route path="ask" element={<ResearchPage key="agent" graph={false} />} />
            <Route path="knowledge" element={<ResearchPage key="graph" graph />} />
            <Route path="data" element={<DataPage />} />
            <Route path="eval" element={<EvalPage />} />
            <Route path="*" element={<Navigate to="/eval" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
