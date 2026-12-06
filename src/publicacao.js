/** Contrato local da publicação. Não contém o endereço do Render. */

export const VARIAVEL_ORIGEM_RENDER = "RENDER_API_ORIGIN";

export const PREFIXOS_ENCAMINHADOS = ["/api/", "/documentos/", "/relatorio/"];

export const PREFIXOS_FORA_DA_SPA = ["/api", "/documentos", "/relatorio", "/static"];

export const REWRITE_SPA =
  `/((?!${PREFIXOS_FORA_DA_SPA.map((item) => `${item.slice(1)}(?:/|$)`).join("|")}).*)`;

export const CABECALHOS_ROTA_SEM_CACHE = {
  "Cache-Control": "no-store",
  "CDN-Cache-Control": "no-store",
  "x-vercel-enable-rewrite-caching": "0",
};

export const ROTAS_REACT = [
  "/",
  "/login",
  "/definir-senha",
  "/turma/:id",
  "/monitorar/:id",
  "/auditoria",
  "/faltas-docentes",
];

export function origemRenderValida(valor) {
  const bruto = String(valor || "").trim().replace(/\/$/, "");
  if (!bruto || /\s/.test(bruto)) return false;
  let url;
  try {
    url = new URL(bruto);
  } catch (_e) {
    return false;
  }
  return (
    url.protocol === "https:"
    && url.username === ""
    && url.password === ""
    && url.pathname === "/"
    && url.search === ""
    && url.hash === ""
    && bruto === url.origin
  );
}

export function caminhoEncaminhado(pathname) {
  const caminho = String(pathname || "");
  return PREFIXOS_ENCAMINHADOS.some((prefixo) => caminho.startsWith(prefixo));
}

export function rewriteSpaAtende(pathname) {
  return new RegExp(`^${REWRITE_SPA}$`).test(String(pathname || ""));
}

export function baseDaApiPermitida(valor) {
  return String(valor ?? "").trim() === "";
}
