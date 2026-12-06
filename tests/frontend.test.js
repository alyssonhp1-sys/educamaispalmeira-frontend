import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  request,
  obterCsrfToken,
  limparCsrfToken,
  jsonBody,
  urlDaApi,
  registrarRespostaHttp
} from "../src/api.js";

function resposta(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: vi.fn().mockResolvedValue(body)
  };
}

describe("Educa+ Palmeira - Testes reais do Frontend", () => {

  beforeEach(() => {
    limparCsrfToken();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("01 - consulta dados da API com sucesso", async () => {
    fetch.mockResolvedValue(resposta(200, {
      data: { totalAlunos: 117 },
      error: null
    }));

    const dados = await request("/api/dashboard");

    expect(dados.totalAlunos).toBe(117);
  });

  it("02 - envia cookies nas requisições", async () => {
    fetch.mockResolvedValue(resposta(200, {
      data: [],
      error: null
    }));

    await request("/api/alunos");

    expect(fetch).toHaveBeenCalledWith(
      "/api/alunos",
      expect.objectContaining({
        credentials: "include"
      })
    );
  });

  it("03 - trata sessão expirada com HTTP 401", async () => {
    fetch.mockResolvedValue(resposta(401, {
      data: null,
      error: "Não autenticado"
    }));

    await expect(request("/api/dashboard"))
      .rejects.toMatchObject({ status: 401 });
  });

  it("04 - trata acesso proibido HTTP 403", async () => {
    fetch.mockResolvedValue(resposta(403, {
      data: null,
      error: "Acesso negado"
    }));

    await expect(request("/api/escolas"))
      .rejects.toThrow("Acesso negado");
  });

  it("05 - trata registro inexistente HTTP 404", async () => {
    fetch.mockResolvedValue(resposta(404, {
      data: null,
      error: "Registro não encontrado"
    }));

    await expect(request("/api/alunos/999"))
      .rejects.toThrow("Registro não encontrado");
  });

  it("06 - trata falha interna HTTP 500", async () => {
    fetch.mockResolvedValue(resposta(500, {
      data: null,
      error: "Internal Server Error"
    }));

    await expect(request("/api/dashboard"))
      .rejects.toThrow("Não foi possível concluir");
  });

  it("07 - envia Content-Type JSON em POST", async () => {
    fetch
      .mockResolvedValueOnce(resposta(200, {
        data: { csrfToken: "token-teste" }
      }))
      .mockResolvedValueOnce(resposta(201, {
        data: { id: 1 },
        error: null
      }));

    await request("/api/escolas", {
      method: "POST",
      body: JSON.stringify({ nome: "Escola Teste" })
    });

    expect(fetch).toHaveBeenLastCalledWith(
      "/api/escolas",
      expect.objectContaining({
        headers: expect.objectContaining({
          "Content-Type": "application/json"
        })
      })
    );
  });

  it("08 - obtém token CSRF da API", async () => {
    fetch.mockResolvedValue(resposta(200, {
      data: { csrfToken: "abc123" }
    }));

    const token = await obterCsrfToken();

    expect(token).toBe("abc123");
  });

  it("09 - reutiliza token CSRF armazenado", async () => {
    fetch.mockResolvedValue(resposta(200, {
      data: { csrfToken: "abc123" }
    }));

    await obterCsrfToken();
    await obterCsrfToken();

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("10 - envia token CSRF em POST", async () => {
    fetch
      .mockResolvedValueOnce(resposta(200, {
        data: { csrfToken: "seguro123" }
      }))
      .mockResolvedValueOnce(resposta(201, {
        data: { id: 1 },
        error: null
      }));

    await request("/api/alunos", {
      method: "POST",
      body: JSON.stringify({ nome: "Aluno Teste" })
    });

    expect(fetch).toHaveBeenLastCalledWith(
      "/api/alunos",
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-CSRF-Token": "seguro123"
        })
      })
    );
  });

  it("11 - serializa dados corretamente", () => {
    const resultado = jsonBody({
      nome: "Escola Demo",
      ativo: true
    });

    expect(JSON.parse(resultado)).toEqual({
      nome: "Escola Demo",
      ativo: true
    });
  });

  it("12b - sem base configurada, a URL da API continua relativa", () => {
    expect(urlDaApi("/api/me")).toBe("/api/me");
  });

  it("12 - reconhece respostas JSON sem envelope data", async () => {
    fetch.mockResolvedValue(resposta(200, {
      mensagem: "Operação realizada"
    }));

    const resultado = await request("/api/teste");

    expect(resultado.mensagem).toBe("Operação realizada");
  });

  it("13 - mantém caminhos de documento, relatório e anexo relativos", () => {
    expect(urlDaApi("/api/alunos/4/documentos/historico.pdf")).toBe("/api/alunos/4/documentos/historico.pdf");
    expect(urlDaApi("/api/faltas-docentes/relatorio.csv?status=ATIVA")).toBe(
      "/api/faltas-docentes/relatorio.csv?status=ATIVA"
    );
    expect(urlDaApi("/api/planejamentos/8/arquivo")).toBe("/api/planejamentos/8/arquivo");
    expect(urlDaApi("/static/img/logo.png")).toBe("/static/img/logo.png");
  });

  it("14 - login envia cookie e CSRF e não trata 401 como navegação", async () => {
    const ouvinte = vi.fn();
    window.addEventListener("educamais:sessao-expirada", ouvinte);
    fetch
      .mockResolvedValueOnce(resposta(200, { data: { csrfToken: "csrf-login" } }))
      .mockResolvedValueOnce(resposta(200, {
        data: { id: 1, papel: "gestor_escolar", primeiroAcesso: false },
        error: null
      }));

    const usuario = await request("/api/auth/login", {
      method: "POST",
      body: jsonBody({ login: "escola", senha: "senha-de-teste" })
    });

    expect(usuario.papel).toBe("gestor_escolar");
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      "/api/csrf-token",
      expect.objectContaining({ credentials: "include" })
    );
    expect(fetch).toHaveBeenLastCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        credentials: "include",
        method: "POST",
        headers: expect.objectContaining({ "X-CSRF-Token": "csrf-login" })
      })
    );
    expect(ouvinte).not.toHaveBeenCalled();
    window.removeEventListener("educamais:sessao-expirada", ouvinte);
  });

  it("15 - 401 fora do login avisa sessão expirada e 403 não avisa", async () => {
    const ouvinte = vi.fn();
    window.addEventListener("educamais:sessao-expirada", ouvinte);
    fetch.mockResolvedValue(resposta(401, { data: null, error: "Não autenticado" }));

    await expect(request("/api/dashboard")).rejects.toMatchObject({ status: 401 });
    expect(ouvinte).toHaveBeenCalledTimes(1);

    fetch.mockResolvedValue(resposta(401, { data: null, error: "Não autenticado" }));
    await expect(request("/api/me")).rejects.toMatchObject({ status: 401 });
    expect(ouvinte).toHaveBeenCalledTimes(1);

    fetch.mockResolvedValue(resposta(403, { data: null, error: "Acesso negado" }));
    await expect(request("/api/escolas", { method: "POST", body: "{}" })).rejects.toThrow("Acesso negado");
    expect(ouvinte).toHaveBeenCalledTimes(1);
    window.removeEventListener("educamais:sessao-expirada", ouvinte);
  });

  it("16 - PUT, PATCH e DELETE levam CSRF e FormData não força JSON", async () => {
    fetch
      .mockResolvedValueOnce(resposta(200, { data: { csrfToken: "m1" } }))
      .mockResolvedValueOnce(resposta(200, { data: { ok: true }, error: null }))
      .mockResolvedValueOnce(resposta(200, { data: { ok: true }, error: null }))
      .mockResolvedValueOnce(resposta(200, { data: { ok: true }, error: null }))
      .mockResolvedValueOnce(resposta(200, { data: { ok: true }, error: null }));

    await request("/api/alunos/1", { method: "PUT", body: jsonBody({ nome: "A" }) });
    await request("/api/alunos/1", { method: "PATCH", body: jsonBody({ nome: "B" }) });
    await request("/api/excluir/aluno/1", { method: "DELETE" });
    const formulario = new FormData();
    formulario.append("conteudo", "plano");
    await request("/api/planejamento/enviar", { method: "POST", body: formulario });

    const envioArquivo = fetch.mock.calls.at(-1)[1];
    expect(envioArquivo.credentials).toBe("include");
    expect(envioArquivo.headers["Content-Type"]).toBeUndefined();
    expect(envioArquivo.headers["X-CSRF-Token"]).toBe("m1");
    expect(fetch.mock.calls[2][1].method).toBe("PATCH");
    expect(fetch.mock.calls[3][1].method).toBe("DELETE");
  });

  it("17 - propaga falha de rede e preserva a mensagem de arquivo grande", async () => {
    fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(request("/api/me")).rejects.toThrow("Failed to fetch");

    fetch
      .mockResolvedValueOnce(resposta(200, { data: { csrfToken: "upload" } }))
      .mockResolvedValueOnce(resposta(413, { data: null, error: "" }));
    await expect(request("/api/planejamento/enviar", { method: "POST", body: new FormData() }))
      .rejects.toThrow("O arquivo excede o tamanho máximo permitido.");
  });

  it("19 - renova o CSRF uma vez quando a API recusa o token", async () => {
    fetch
      .mockResolvedValueOnce(resposta(200, { data: { csrfToken: "velho" } }))
      .mockResolvedValueOnce(resposta(400, { data: null, error: "Token CSRF ausente ou inválido." }))
      .mockResolvedValueOnce(resposta(200, { data: { csrfToken: "novo" } }))
      .mockResolvedValueOnce(resposta(200, { data: { ok: true }, error: null }));

    const dados = await request("/api/alunos/1", {
      method: "PUT",
      body: jsonBody({ nome: "A" }),
    });

    expect(dados.ok).toBe(true);
    expect(fetch).toHaveBeenNthCalledWith(
      4,
      "/api/alunos/1",
      expect.objectContaining({
        credentials: "include",
        headers: expect.objectContaining({ "X-CSRF-Token": "novo" }),
      }),
    );
  });

  it("20 - GET autenticado envia o cookie e não busca CSRF", async () => {
    fetch.mockResolvedValue(resposta(200, {
      data: { id: 7, papel: "dirigente", primeiroAcesso: false },
      error: null,
    }));

    const usuario = await request("/api/me");

    expect(usuario.papel).toBe("dirigente");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(
      "/api/me",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("21 - logout leva cookie e CSRF", async () => {
    fetch
      .mockResolvedValueOnce(resposta(200, { data: { csrfToken: "sair" } }))
      .mockResolvedValueOnce(resposta(200, { data: { ok: true }, error: null }));

    await request("/api/auth/logout", { method: "POST" });

    expect(fetch).toHaveBeenLastCalledWith(
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        headers: expect.objectContaining({ "X-CSRF-Token": "sair" }),
      }),
    );
  });

  it("18 - CSV com 401 usa o mesmo aviso de sessão", () => {
    const ouvinte = vi.fn();
    window.addEventListener("educamais:sessao-expirada", ouvinte);
    registrarRespostaHttp("/api/faltas-docentes/relatorio.csv?status=ATIVA", 401);
    registrarRespostaHttp("/api/faltas-docentes/relatorio.csv?status=ATIVA", 403);
    expect(ouvinte).toHaveBeenCalledTimes(1);
    window.removeEventListener("educamais:sessao-expirada", ouvinte);
  });

});
