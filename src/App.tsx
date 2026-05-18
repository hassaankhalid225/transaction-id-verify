import { Navigate, Route, Routes } from "react-router-dom";
import { RecordsProvider } from "./context/RecordsContext";
import { Layout } from "./components/Layout";
import { AddPage } from "./pages/AddPage";
import { VerifyPage } from "./pages/VerifyPage";

export default function App() {
  return (
    <RecordsProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<AddPage />} />
          <Route path="verify" element={<VerifyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </RecordsProvider>
  );
}
