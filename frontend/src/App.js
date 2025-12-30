import "@/index.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Produits from "./pages/Produits";
import NouvelleCommande from "./pages/NouvelleCommande";
import Commandes from "./pages/Commandes";
import CommandeDetail from "./pages/CommandeDetail";
import Clients from "./pages/Clients";

function App() {
  return (
    <>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/produits" element={<Produits />} />
            <Route path="/commandes/nouvelle" element={<NouvelleCommande />} />
            <Route path="/commandes" element={<Commandes />} />
            <Route path="/commandes/:id" element={<CommandeDetail />} />
            <Route path="/clients" element={<Clients />} />
          </Routes>
        </Layout>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </>
  );
}

export default App;
