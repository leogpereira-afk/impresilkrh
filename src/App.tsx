import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ToastProvider } from "@/components/ui/toast";
import { AppShell } from "@/components/layout/app-shell";
import { useSessao } from "@/lib/session";
import type { Perfil } from "@/data/types";
import { EmptyState } from "@/components/ui/misc";
import { Lock } from "lucide-react";
import { PERFIS_CONTRATOS_FREELANCER } from "@/lib/rbac";

import Login from "@/pages/Login";
import { carregarFicha } from "@/pages/carregarFicha";

// Code-splitting: cada módulo carrega sob demanda (abertura instantânea, bundle enxuto).
const Painel = lazy(() => import("@/pages/Painel"));
const Colaboradores = lazy(() => import("@/pages/Colaboradores"));
const ColaboradorFicha = lazy(carregarFicha);
const Organograma = lazy(() => import("@/pages/Organograma"));
const Carreira = lazy(() => import("@/pages/Carreira"));
const Cargos = lazy(() => import("@/pages/Cargos"));
const Desempenho = lazy(() => import("@/pages/Desempenho"));
const Ferias = lazy(() => import("@/pages/Ferias"));
const Vagas = lazy(() => import("@/pages/Vagas"));
const Freelancers = lazy(() => import("@/pages/Freelancers"));
const FolhaVariavel = lazy(() => import("@/pages/FolhaVariavel"));
const Integracao = lazy(() => import("@/pages/Integracao"));
const Nps = lazy(() => import("@/pages/Nps"));
const Endomarketing = lazy(() => import("@/pages/Endomarketing"));
const Comunicacao = lazy(() => import("@/pages/Comunicacao"));
const Pops = lazy(() => import("@/pages/Pops"));
// Mural de vagas internas: a tela existia pronta e NENHUMA rota chegava nela —
// o selo "No mural" e o toggle "todos os colaboradores veem a vaga no mural"
// prometiam algo que não existia no ar.
const MuralVagas = lazy(() => import("@/pages/MuralVagas"));
const Documentos = lazy(() => import("@/pages/Documentos"));
const SST = lazy(() => import("@/pages/SST"));
const MeuPerfil = lazy(() => import("@/pages/MeuPerfil"));
const Aceites = lazy(() => import("@/pages/Aceites"));
const Relatorios = lazy(() => import("@/pages/Relatorios"));
const PainelControle = lazy(() => import("@/pages/PainelControle"));
const LGPD = lazy(() => import("@/pages/LGPD"));
const Ponto = lazy(() => import("@/pages/Ponto"));
const Mensagens = lazy(() => import("@/pages/Mensagens"));
const Treinamento = lazy(() => import("@/pages/Treinamento"));
const Custos = lazy(() => import("@/pages/Custos"));
const Comportamental = lazy(() => import("@/pages/Comportamental"));
const Performance = lazy(() => import("@/pages/Performance"));
const Calendario = lazy(() => import("@/pages/Calendario"));

function Protegido({ children }: { children: React.ReactNode }) {
  const sessao = useSessao();
  if (!sessao) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Restrito({ perfis, children }: { perfis: Perfil[]; children: React.ReactNode }) {
  const sessao = useSessao();
  if (!sessao || !perfis.includes(sessao.perfil)) {
    return <EmptyState title="Acesso restrito" description="Você não tem permissão para acessar esta página." icon={<Lock className="h-8 w-8" />} />;
  }
  return <>{children}</>;
}

function Carregando() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-brand" />
    </div>
  );
}

const GESTAO: Perfil[] = ["ADMIN_RH", "GESTOR"];
const RH: Perfil[] = ["ADMIN_RH"];

export default function App() {
  return (
    <ToastProvider>
      <Suspense fallback={<Carregando />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Protegido><AppShell /></Protegido>}>
            <Route path="/painel" element={<Painel />} />
            <Route path="/calendario" element={<Calendario />} />
            <Route path="/colaboradores" element={<Restrito perfis={GESTAO}><Colaboradores /></Restrito>} />
            <Route path="/colaboradores/:id" element={<ColaboradorFicha />} />
            <Route path="/organograma" element={<Organograma />} />
            <Route path="/cargos" element={<Restrito perfis={RH}><Cargos /></Restrito>} />
            <Route path="/carreira" element={<Restrito perfis={RH}><Carreira /></Restrito>} />
            <Route path="/desempenho" element={<Restrito perfis={GESTAO}><Desempenho /></Restrito>} />
            <Route path="/feedback" element={<Restrito perfis={GESTAO}><Navigate to="/nps?aba=feedbacks" replace /></Restrito>} />
            <Route path="/comportamental" element={<Comportamental />} />
            {/* F25: a tela saiu do menu. O endereço antigo mostra o aviso de que o programa
                das equipes mora no PCP; as apurações antigas só aparecem, para consulta, ao RH. */}
            <Route path="/performance" element={<Performance />} />
            <Route path="/custos" element={<Restrito perfis={RH}><Custos /></Restrito>} />
            <Route path="/treinamento" element={<Restrito perfis={GESTAO}><Treinamento /></Restrito>} />
            <Route path="/ponto" element={<Restrito perfis={GESTAO}><Ponto /></Restrito>} />
            <Route path="/ferias" element={<Restrito perfis={GESTAO}><Ferias /></Restrito>} />
            <Route path="/integracao" element={<Restrito perfis={GESTAO}><Integracao /></Restrito>} />
            <Route path="/vagas" element={<Restrito perfis={RH}><Vagas /></Restrito>} />
            {/* A lista mora no rbac: Colaboradores mostra contrato de freelancer só a quem passa por esta porta. */}
            <Route path="/freelancers" element={<Restrito perfis={PERFIS_CONTRATOS_FREELANCER}><Freelancers /></Restrito>} />
            <Route path="/folha-variavel" element={<Restrito perfis={GESTAO}><FolhaVariavel /></Restrito>} />
            <Route path="/nps" element={<Nps />} />
            <Route path="/endomarketing" element={<Endomarketing />} />
            <Route path="/comunicacao" element={<Comunicacao />} />
          <Route path="/mensagens" element={<Restrito perfis={GESTAO}><Mensagens /></Restrito>} />
            <Route path="/pops" element={<Pops />} />
            <Route path="/mural-vagas" element={<MuralVagas />} />
            <Route path="/documentos" element={<Documentos />} />
            <Route path="/sst" element={<Restrito perfis={GESTAO}><SST /></Restrito>} />
            <Route path="/meu-perfil" element={<MeuPerfil />} />
            <Route path="/aceites" element={<Aceites />} />
            <Route path="/relatorios" element={<Restrito perfis={RH}><Relatorios /></Restrito>} />
            <Route path="/painel-controle" element={<Restrito perfis={RH}><PainelControle /></Restrito>} />
            <Route path="/lgpd" element={<Restrito perfis={RH}><LGPD /></Restrito>} />
          </Route>
          <Route path="*" element={<Navigate to="/painel" replace />} />
        </Routes>
      </Suspense>
    </ToastProvider>
  );
}
