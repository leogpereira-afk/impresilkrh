import { expect, it } from "vitest";
import { servidorRh } from "@/test/servidorRh";

it("uma tentativa automática não substitui um arquivo que já chegou de outro computador", async () => {
  const servidor = servidorRh({ perfil: "ADMIN_RH" });
  const atual = "data:application/pdf;base64,YQ==";
  const atrasado = "data:application/pdf;base64,Yg==";
  const primeiro = await servidor.call({ action: "putPhotoSeAusente", id: "doc:ficticio", dataUrl: atual });
  const segundo = await servidor.call({ action: "putPhotoSeAusente", id: "doc:ficticio", dataUrl: atrasado });
  const arquivo = await servidor.call({ action: "getPhoto", id: "doc:ficticio" });
  expect(primeiro.body).toEqual({ ok: true, criado: true });
  expect(segundo.body).toEqual({ ok: true, criado: false });
  expect(arquivo.body.dataUrl).toBe(atual);
  expect(servidor.arquivos.map(item => item.args[2].upsert)).toEqual([false, false]);
});

it("a tentativa automática mantém a mesma autorização dos anexos", async () => {
  const servidor = servidorRh({ perfil: "COLABORADOR" });
  const resultado = await servidor.call({ action: "putPhotoSeAusente", id: "doc:alheio", dataUrl: "data:application/pdf;base64,YQ==" });
  expect(resultado.status).toBe(403);
  expect(servidor.arquivos).toHaveLength(0);
});

it("duas tentativas simultâneas preservam o primeiro arquivo confirmado", async () => {
  const servidor = servidorRh({ perfil: "ADMIN_RH" });
  const opcoes = ["data:application/pdf;base64,YQ==", "data:application/pdf;base64,Yg=="];
  const respostas = await Promise.all(opcoes.map(dataUrl => servidor.call({ action: "putPhotoSeAusente", id: "doc:mesmo", dataUrl })));
  expect(respostas.map(resposta => resposta.body.criado).sort()).toEqual([false, true]);
  const vencedor = respostas.findIndex(resposta => resposta.body.criado);
  const arquivo = await servidor.call({ action: "getPhoto", id: "doc:mesmo" });
  expect(arquivo.body.dataUrl).toBe(opcoes[vencedor]);
});
