import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import UploadPage from "./pages/UploadPage";
import DataPage from "./pages/DataPage";
import DataDetailPage from "./pages/DataDetailPage";
import PipelinesPage from "./pages/PipelinesPage";
import PipelineBuilderPage from "./pages/PipelineBuilderPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/upload" replace />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/data/:id" element={<DataDetailPage />} />
          <Route path="/pipelines" element={<PipelinesPage />} />
          <Route path="/pipelines/new" element={<PipelineBuilderPage />} />
          <Route path="/pipelines/:id/edit" element={<PipelineBuilderPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
