import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AddPage } from "./pages/AddPage";
import { VerifyPage } from "./pages/VerifyPage";
import { initStorage } from "./storage";

export default function App() {
  useEffect(() => {
    initStorage();
  }, []);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<AddPage />} />
        <Route path="verify" element={<VerifyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
