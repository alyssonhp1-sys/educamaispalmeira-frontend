import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { baseDaApiPermitida, origemRenderValida, VARIAVEL_ORIGEM_RENDER } from "../src/publicacao.js";

const ARQUIVOS_ENV = [".env", ".env.local", ".env.production", ".env.production.local"];

function valorNoArquivo(nome) {
  for (const arquivo of ARQUIVOS_ENV) {
    const caminho = path.join(process.cwd(), arquivo);
    if (!existsSync(caminho)) continue;
    const texto = readFileSync(caminho, "utf8");
    for (const linha of texto.split(/\r?\n/)) {
      const limpa = linha.trim();
      if (!limpa || limpa.startsWith("#")) continue;
      const eq = limpa.indexOf("=");
      if (eq < 0 || limpa.slice(0, eq).trim() !== nome) continue;
      return limpa.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    }
  }
  return "";
}

function valorEfetivo(nome) {
  const direto = String(process.env[nome] ?? "").trim();
  if (direto) return direto;
  return valorNoArquivo(nome);
}

if (!baseDaApiPermitida(valorEfetivo("VITE_API_BASE_URL"))) {
  console.error(
    "VITE_API_BASE_URL deve permanecer vazio. O navegador precisa usar caminhos relativos para o cookie de sessão acompanhar o domínio da Vercel.",
  );
  process.exit(1);
}

if (process.env.VERCEL !== "1") {
  process.exit(0);
}

const origem = process.env[VARIAVEL_ORIGEM_RENDER];
if (!origemRenderValida(origem)) {
  console.error(
    `${VARIAVEL_ORIGEM_RENDER} precisa ser a origem HTTPS real do Render, sem caminho e sem barra final. O build na Vercel não continua sem esse valor.`,
  );
  process.exit(1);
}
