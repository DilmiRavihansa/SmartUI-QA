import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Provider, useApp } from './lib/store'
import Shell from './components/Shell'
import Overview from './pages/Overview'
import SeverityAnalysis from './pages/SeverityAnalysis'
import Review, { ReviewEmpty } from './pages/Review'
import { ScanActivity, ScanList, ScanResults } from './pages/Scans'
import NewScan from './pages/NewScan'
import { ProjectDetail, ProjectList } from './pages/Projects'
import { ReportList, ReportView } from './pages/Reports'
import { Dataset, Experiments, Settings } from './pages/Research'

function ReviewEntry() {
  const { findings, statusOf } = useApp()
  const f = findings.find((item) => statusOf(item.id) === 'unreviewed') ?? findings[0]
  return f ? <Navigate to={`/scans/${f.scanId}/review/${f.id}`} replace /> : <ReviewEmpty />
}

export default function App() {
  return (
    <BrowserRouter>
      <Provider>
        <Shell>
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/overview" element={<Overview />} />
            <Route path="/projects" element={<ProjectList />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/scans" element={<ScanList />} />
            <Route path="/scans/new" element={<NewScan />} />
            <Route path="/scans/:id" element={<ScanActivity />} />
            <Route path="/scans/:id/results" element={<ScanResults />} />
            <Route path="/scans/:id/review/:findingId" element={<Review />} />
            <Route path="/review" element={<ReviewEntry />} />
            <Route path="/severity" element={<SeverityAnalysis />} />
            <Route path="/reports" element={<ReportList />} />
            <Route path="/reports/:id" element={<ReportView />} />
            <Route path="/dataset" element={<Dataset />} />
            <Route path="/experiments" element={<Experiments />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </Shell>
      </Provider>
    </BrowserRouter>
  )
}
