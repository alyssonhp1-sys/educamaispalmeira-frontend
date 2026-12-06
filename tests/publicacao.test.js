import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CABECALHOS_ROTA_SEM_CACHE,
  PREFIXOS_ENCAMINHADOS,
  REWRITE_SPA,
  ROTAS_REACT,
  baseDaApiPermitida,
  caminhoEncaminhado,
  origemRenderValida,
  rewriteSpaAtende,
} from "../src/publicacao.js";

function ler(relativo) {
  return readFileSync(path.join(process.cwd(), relativo), "utf8");
}

describe("Encaminhamento Vercel e proxy local", () => {
  const vercel = JSON.parse(ler("vercel.json"));
  const vite = ler("vite.config.js");

  it("encaminha API, documentos e relatórios antes do fallback da SPA", () => {
    const rotas = vercel.routes.map((rota) => rota.src);
    expect(rotas).toEqual([
      "/api/(.*)",
      "/documentos/(.*)",
      "/relatorio/(.*)",
    ]);
    vercel.routes.forEach((rota, indice) => {
      expect(rota.dest).toBe(`\${RENDER_API_ORIGIN}${PREFIXOS_ENCAMINHADOS[indice].slice(0, -1)}/$1`);
      expect(rota.env).toEqual(["RENDER_API_ORIGIN"]);
      expect(rota.dest).not.toMatch(/onrender\.com|example\.com|localhost|127\.0\.0\.1/i);
    });
    vercel.routes.forEach((rota) => {
      expect(rota.methods).toBeUndefined();
      expect(rota.status).toBeUndefined();
      expect(rota.continue).not.toBe(true);
      expect(rota.headers).toEqual(CABECALHOS_ROTA_SEM_CACHE);
    });
    expect(vercel.headers).toBeUndefined();
    expect(vercel.rewrites).toEqual([
      { source: REWRITE_SPA, destination: "/index.html" },
    ]);
    expect(JSON.stringify(vercel)).not.toMatch(/senha|token|secret|password|onrender\.com|localhost/i);
  });

  it("não trata rota do React como chamada de backend", () => {
    for (const rota of ROTAS_REACT) {
      expect(caminhoEncaminhado(rota.split(":")[0])).toBe(false);
    }
    expect(caminhoEncaminhado("/api/me")).toBe(true);
    expect(caminhoEncaminhado("/api/alunos/3/documentos/boletim.pdf")).toBe(true);
    expect(caminhoEncaminhado("/api/faltas-docentes/relatorio.csv")).toBe(true);
    expect(caminhoEncaminhado("/api/planejamentos/2/arquivo")).toBe(true);
    expect(caminhoEncaminhado("/documentos/boletim/3")).toBe(true);
    expect(caminhoEncaminhado("/relatorio/turma/1/disciplina/2")).toBe(true);
    expect(caminhoEncaminhado("/static/img/logo.png")).toBe(false);
    expect(caminhoEncaminhado("/static/img/logo2.png")).toBe(false);
  });

  it("entrega a SPA nas rotas do React e não no backend nem nas imagens", () => {
    for (const rota of ROTAS_REACT) {
      const caminho = rota.includes(":") ? rota.replace(":id", "15") : rota;
      expect(rewriteSpaAtende(caminho)).toBe(true);
      expect(caminhoEncaminhado(caminho)).toBe(false);
    }
    expect(rewriteSpaAtende("/api")).toBe(false);
    expect(rewriteSpaAtende("/api/me")).toBe(false);
    expect(rewriteSpaAtende("/api/alunos/4/documentos/historico.pdf")).toBe(false);
    expect(rewriteSpaAtende("/documentos/boletim/3")).toBe(false);
    expect(rewriteSpaAtende("/relatorio/turma/1/disciplina/2")).toBe(false);
    expect(rewriteSpaAtende("/static/img/logo.png")).toBe(false);
    expect(rewriteSpaAtende("/static/img/logo2.png")).toBe(false);
    expect(existsSync(path.join(process.cwd(), "public", "static", "img", "logo.png"))).toBe(true);
    expect(existsSync(path.join(process.cwd(), "public", "static", "img", "logo2.png"))).toBe(true);
    expect(existsSync(path.join(process.cwd(), "public", "static", "uploads"))).toBe(false);
    expect(existsSync(path.join(process.cwd(), "public", "uploads"))).toBe(false);
  });

  it("mantém o proxy local do Vite nos quatro prefixos", () => {
    for (const prefixo of ["/api", "/documentos", "/relatorio", "/static"]) {
      expect(vite).toContain(`"${prefixo}"`);
    }
    expect(vite).toContain("http://127.0.0.1:5000");
    expect(vite).toContain("/static/img/");
    expect(vite).toContain("bypass");
    expect(vite).not.toContain("RENDER_API_ORIGIN");
  });

  it("recusa base absoluta e só aceita origem HTTPS sem caminho", () => {
    expect(baseDaApiPermitida("")).toBe(true);
    expect(baseDaApiPermitida("   ")).toBe(true);
    expect(baseDaApiPermitida(undefined)).toBe(true);
    expect(baseDaApiPermitida("https://nome-do-servico.onrender.com")).toBe(false);
    expect(baseDaApiPermitida("http://127.0.0.1:5000")).toBe(false);
    const script = ler("scripts/validar-origem-render.mjs");
    expect(script).toContain("baseDaApiPermitida");
    expect(script).toContain('process.env.VERCEL !== "1"');
    expect(script).not.toMatch(/onrender\.com/);
    expect(origemRenderValida("https://educamaispalmeira-backend.onrender.com")).toBe(true);
    expect(origemRenderValida("https://educamaispalmeira-backend.onrender.com/")).toBe(true);
    expect(origemRenderValida("http://educamaispalmeira-backend.onrender.com")).toBe(false);
    expect(origemRenderValida("https://educamaispalmeira-backend.onrender.com/api")).toBe(false);
    expect(origemRenderValida("")).toBe(false);
    expect(origemRenderValida("https://usuario:senha@educamaispalmeira-backend.onrender.com")).toBe(false);
  });
});
